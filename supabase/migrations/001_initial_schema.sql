-- ============================================================================
-- RAG KNOWLEDGE ASSISTANT - DATABASE SCHEMA
-- Supabase (Free Tier) with pgvector extension
-- ============================================================================

-- Enable extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "vector";

-- ============================================================================
-- ENUMS
-- ============================================================================

CREATE TYPE content_type AS ENUM ('faq', 'policy', 'manual', 'document', 'other');
CREATE TYPE content_priority AS ENUM ('critical', 'high', 'medium', 'low');
CREATE TYPE document_status AS ENUM ('pending', 'processing', 'ready', 'failed', 'disabled');

-- ============================================================================
-- ORGANIZATIONS (Multi-tenant)
-- ============================================================================

CREATE TABLE organizations (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name VARCHAR(255) NOT NULL,
    slug VARCHAR(100) UNIQUE NOT NULL,
    description TEXT,
    settings JSONB DEFAULT '{}',
    max_documents INTEGER DEFAULT 5,
    max_questions_per_month INTEGER DEFAULT 50,
    tier VARCHAR(50) DEFAULT 'free',
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_org_slug ON organizations(slug);

-- ============================================================================
-- USERS (Linked to Supabase Auth)
-- ============================================================================

CREATE TABLE users (
    id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    organization_id UUID REFERENCES organizations(id) ON DELETE CASCADE,
    email VARCHAR(255) NOT NULL,
    name VARCHAR(255),
    role VARCHAR(50) DEFAULT 'member',
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_users_org ON users(organization_id);

-- ============================================================================
-- DOCUMENTS
-- ============================================================================

CREATE TABLE documents (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    uploaded_by UUID REFERENCES users(id),
    filename VARCHAR(500) NOT NULL,
    original_filename VARCHAR(500) NOT NULL,
    file_path VARCHAR(1000) NOT NULL,
    file_size INTEGER,
    file_type VARCHAR(50),
    title VARCHAR(500),
    description TEXT,
    content_type content_type DEFAULT 'document',
    priority content_priority DEFAULT 'medium',
    status document_status DEFAULT 'pending',
    error_message TEXT,
    total_chunks INTEGER DEFAULT 0,
    is_enabled BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    processed_at TIMESTAMPTZ
);

CREATE INDEX idx_doc_org ON documents(organization_id);
CREATE INDEX idx_doc_status ON documents(organization_id, status);

-- ============================================================================
-- DOCUMENT CHUNKS (with embeddings - Gemini uses 768 dimensions)
-- ============================================================================

CREATE TABLE document_chunks (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    document_id UUID NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    content TEXT NOT NULL,
    chunk_index INTEGER NOT NULL,
    page_number INTEGER,
    metadata JSONB DEFAULT '{}',
    token_count INTEGER,
    embedding vector(768),
    content_type content_type,
    priority content_priority,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_chunk_doc ON document_chunks(document_id);
CREATE INDEX idx_chunk_org ON document_chunks(organization_id);

-- ============================================================================
-- FAQs (Highest Priority)
-- ============================================================================

CREATE TABLE faqs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    created_by UUID REFERENCES users(id),
    question TEXT NOT NULL,
    answer TEXT NOT NULL,
    category VARCHAR(255),
    tags TEXT[],
    priority content_priority DEFAULT 'critical',
    question_embedding vector(768),
    is_enabled BOOLEAN DEFAULT TRUE,
    times_matched INTEGER DEFAULT 0,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_faq_org ON faqs(organization_id);

-- ============================================================================
-- CONVERSATIONS & MESSAGES
-- ============================================================================

CREATE TABLE conversations (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    user_id UUID REFERENCES users(id),
    session_id VARCHAR(255),
    title VARCHAR(500),
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE messages (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    conversation_id UUID NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    role VARCHAR(20) NOT NULL,
    content TEXT NOT NULL,
    sources JSONB,
    tokens_used INTEGER,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_msg_conv ON messages(conversation_id);

-- ============================================================================
-- USAGE TRACKING
-- ============================================================================

CREATE TABLE usage_tracking (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    month VARCHAR(7) NOT NULL,
    questions_count INTEGER DEFAULT 0,
    documents_count INTEGER DEFAULT 0,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(organization_id, month)
);

-- ============================================================================
-- VECTOR SEARCH FUNCTION
-- ============================================================================

CREATE OR REPLACE FUNCTION match_documents(
    query_embedding vector(768),
    match_org_id UUID,
    match_threshold FLOAT DEFAULT 0.7,
    match_count INT DEFAULT 5
)
RETURNS TABLE (
    id UUID,
    document_id UUID,
    content TEXT,
    page_number INTEGER,
    content_type content_type,
    priority content_priority,
    similarity FLOAT,
    metadata JSONB
)
LANGUAGE plpgsql
AS $$
BEGIN
    RETURN QUERY
    SELECT 
        dc.id,
        dc.document_id,
        dc.content,
        dc.page_number,
        dc.content_type,
        dc.priority,
        1 - (dc.embedding <=> query_embedding) AS similarity,
        dc.metadata
    FROM document_chunks dc
    JOIN documents d ON dc.document_id = d.id
    WHERE dc.organization_id = match_org_id
      AND d.is_enabled = TRUE
      AND d.status = 'ready'
      AND 1 - (dc.embedding <=> query_embedding) > match_threshold
    ORDER BY 
        CASE dc.priority 
            WHEN 'critical' THEN 1 
            WHEN 'high' THEN 2 
            WHEN 'medium' THEN 3 
            WHEN 'low' THEN 4 
        END,
        dc.embedding <=> query_embedding
    LIMIT match_count;
END;
$$;

-- ============================================================================
-- FAQ SEARCH FUNCTION
-- ============================================================================

CREATE OR REPLACE FUNCTION match_faqs(
    query_embedding vector(768),
    match_org_id UUID,
    match_threshold FLOAT DEFAULT 0.8,
    match_count INT DEFAULT 3
)
RETURNS TABLE (
    id UUID,
    question TEXT,
    answer TEXT,
    category VARCHAR,
    similarity FLOAT
)
LANGUAGE plpgsql
AS $$
BEGIN
    RETURN QUERY
    SELECT 
        f.id,
        f.question,
        f.answer,
        f.category,
        1 - (f.question_embedding <=> query_embedding) AS similarity
    FROM faqs f
    WHERE f.organization_id = match_org_id
      AND f.is_enabled = TRUE
      AND 1 - (f.question_embedding <=> query_embedding) > match_threshold
    ORDER BY f.question_embedding <=> query_embedding
    LIMIT match_count;
END;
$$;

-- ============================================================================
-- ROW LEVEL SECURITY
-- ============================================================================

ALTER TABLE organizations ENABLE ROW LEVEL SECURITY;
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE document_chunks ENABLE ROW LEVEL SECURITY;
ALTER TABLE faqs ENABLE ROW LEVEL SECURITY;
ALTER TABLE conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE messages ENABLE ROW LEVEL SECURITY;

-- Policies for multi-tenant access
CREATE POLICY "org_access" ON organizations FOR SELECT USING (
    id IN (SELECT organization_id FROM users WHERE id = auth.uid())
);

CREATE POLICY "users_access" ON users FOR ALL USING (
    organization_id IN (SELECT organization_id FROM users WHERE id = auth.uid())
);

CREATE POLICY "docs_access" ON documents FOR ALL USING (
    organization_id IN (SELECT organization_id FROM users WHERE id = auth.uid())
);

CREATE POLICY "chunks_access" ON document_chunks FOR ALL USING (
    organization_id IN (SELECT organization_id FROM users WHERE id = auth.uid())
);

CREATE POLICY "faqs_access" ON faqs FOR ALL USING (
    organization_id IN (SELECT organization_id FROM users WHERE id = auth.uid())
);

CREATE POLICY "conv_access" ON conversations FOR ALL USING (
    organization_id IN (SELECT organization_id FROM users WHERE id = auth.uid())
);

CREATE POLICY "msg_access" ON messages FOR ALL USING (
    organization_id IN (SELECT organization_id FROM users WHERE id = auth.uid())
);

-- Storage bucket for documents
INSERT INTO storage.buckets (id, name, public) VALUES ('documents', 'documents', false);

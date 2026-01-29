// =============================================================================
// RAG KNOWLEDGE ASSISTANT - TypeScript Types
// =============================================================================

export type ContentType = 'faq' | 'policy' | 'manual' | 'document' | 'other';
export type ContentPriority = 'critical' | 'high' | 'medium' | 'low';
export type DocumentStatus = 'pending' | 'processing' | 'ready' | 'failed' | 'disabled';
export type UserRole = 'admin' | 'member' | 'viewer';

// =============================================================================
// Database Types
// =============================================================================

export interface Organization {
  id: string;
  name: string;
  slug: string;
  description?: string;
  settings: Record<string, unknown>;
  max_documents: number;
  max_questions_per_month: number;
  tier: 'free' | 'pro' | 'enterprise';
  created_at: string;
  updated_at: string;
}

export interface User {
  id: string;
  organization_id: string;
  email: string;
  name?: string;
  role: UserRole;
  created_at: string;
  updated_at: string;
}

export interface Document {
  id: string;
  organization_id: string;
  uploaded_by?: string;
  filename: string;
  original_filename: string;
  file_path: string;
  file_size?: number;
  file_type?: string;
  title?: string;
  description?: string;
  content_type: ContentType;
  priority: ContentPriority;
  status: DocumentStatus;
  error_message?: string;
  total_chunks: number;
  is_enabled: boolean;
  created_at: string;
  updated_at: string;
  processed_at?: string;
}

export interface DocumentChunk {
  id: string;
  document_id: string;
  organization_id: string;
  content: string;
  chunk_index: number;
  page_number?: number;
  metadata: Record<string, unknown>;
  token_count?: number;
  embedding?: number[];
  content_type?: ContentType;
  priority?: ContentPriority;
  created_at: string;
}

export interface FAQ {
  id: string;
  organization_id: string;
  created_by?: string;
  question: string;
  answer: string;
  category?: string;
  tags?: string[];
  priority: ContentPriority;
  question_embedding?: number[];
  is_enabled: boolean;
  times_matched: number;
  created_at: string;
  updated_at: string;
}

export interface Conversation {
  id: string;
  organization_id: string;
  user_id?: string;
  session_id?: string;
  title?: string;
  created_at: string;
  updated_at: string;
}

export interface Message {
  id: string;
  conversation_id: string;
  organization_id: string;
  role: 'user' | 'assistant';
  content: string;
  sources?: Source[];
  tokens_used?: number;
  created_at: string;
}

// =============================================================================
// RAG Types
// =============================================================================

export interface Source {
  document_id: string;
  chunk_id: string;
  title: string;
  page_number?: number;
  content_preview: string;
  similarity: number;
  content_type: ContentType;
  priority: ContentPriority;
}

export interface FAQMatch {
  id: string;
  question: string;
  answer: string;
  category?: string;
  similarity: number;
}

export interface SearchResult {
  faqs: FAQMatch[];
  chunks: ChunkMatch[];
}

export interface ChunkMatch {
  id: string;
  document_id: string;
  content: string;
  page_number?: number;
  content_type: ContentType;
  priority: ContentPriority;
  similarity: number;
  metadata: Record<string, unknown>;
}

export interface ChatRequest {
  message: string;
  conversation_id?: string;
  organization_id: string;
}

export interface ChatResponse {
  message: string;
  sources: Source[];
  conversation_id: string;
  tokens_used: number;
  faq_match?: FAQMatch;
}

// =============================================================================
// API Types
// =============================================================================

export interface ApiResponse<T> {
  success: boolean;
  data?: T;
  error?: string;
}

export interface UploadDocumentRequest {
  file: File;
  title?: string;
  description?: string;
  content_type?: ContentType;
  priority?: ContentPriority;
}

export interface CreateFAQRequest {
  question: string;
  answer: string;
  category?: string;
  tags?: string[];
  priority?: ContentPriority;
}

// =============================================================================
// UI Types
// =============================================================================

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  sources?: Source[];
  faq_match?: FAQMatch;
  timestamp: Date;
  isLoading?: boolean;
}

export interface DocumentWithStats extends Document {
  chunk_count?: number;
}

export interface UsageStats {
  documents_count: number;
  questions_count: number;
  max_documents: number;
  max_questions: number;
  month: string;
}

# 🧠 RAG Knowledge Assistant

AI-powered knowledge base that answers questions **only** from your organization's documents. Built with Next.js, Supabase, and Google Gemini - all on free tiers!

![Knowledge Assistant](https://via.placeholder.com/800x400/3b82f6/ffffff?text=RAG+Knowledge+Assistant)

## ✨ Features

- **📄 Document Upload**: Support for PDF, DOCX, TXT, MD files
- **❓ FAQ Management**: High-priority Q&A pairs for common questions
- **💬 AI Chat**: Natural conversation with source citations
- **🎯 Grounded Answers**: AI answers **only** from your content
- **📊 Content Priority**: FAQs > Policies > Manuals > Documents
- **🏢 Multi-tenant**: Separate organizations with data isolation
- **🔒 Row-Level Security**: Secure data access via Supabase RLS

## 🛠️ Tech Stack (100% Free Tier)

| Component | Technology | Free Tier Limits |
|-----------|------------|------------------|
| **Frontend** | Next.js 14 + Tailwind | Unlimited |
| **Backend** | Next.js API Routes | Unlimited |
| **Database** | Supabase (PostgreSQL + pgvector) | 500MB |
| **File Storage** | Supabase Storage | 1GB |
| **Auth** | Supabase Auth | 50K MAU |
| **LLM** | Google Gemini 1.5 Flash | 15 RPM, 1M tokens/day |
| **Embeddings** | Gemini text-embedding-004 | Included |
| **Hosting** | Vercel | 100GB bandwidth |

## 🚀 Quick Start

### 1. Clone the Repository

```bash
git clone <your-repo-url>
cd rag-knowledge-assistant
npm install
```

### 2. Set Up Supabase

1. Create a free account at [supabase.com](https://supabase.com)
2. Create a new project
3. Go to **Project Settings > API** and copy:
   - Project URL
   - Anon Key
   - Service Role Key

4. Run the database migration:
   - Go to **SQL Editor** in Supabase
   - Copy contents of `supabase/migrations/001_initial_schema.sql`
   - Run the SQL

5. Enable Storage:
   - Go to **Storage**
   - The `documents` bucket should be created automatically
   - If not, create it manually (private bucket)

### 3. Get Google Gemini API Key

1. Go to [Google AI Studio](https://aistudio.google.com/apikey)
2. Create a new API key
3. Copy the key

### 4. Configure Environment

```bash
cp .env.example .env.local
```

Edit `.env.local`:

```env
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key
GOOGLE_GEMINI_API_KEY=your-gemini-api-key
```

### 5. Run Development Server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000)

## 📁 Project Structure

```
rag-knowledge-assistant/
├── app/
│   ├── api/
│   │   ├── chat/route.ts      # Chat endpoint
│   │   ├── documents/route.ts  # Document CRUD
│   │   └── faqs/route.ts       # FAQ CRUD
│   ├── globals.css
│   ├── layout.tsx
│   └── page.tsx               # Main dashboard
├── components/
│   ├── chat/
│   │   └── ChatInterface.tsx  # Chat UI
│   ├── documents/
│   │   └── DocumentManager.tsx # Upload & manage docs
│   ├── faqs/
│   │   └── FAQManager.tsx     # FAQ management
│   └── ui/
│       └── index.tsx          # Reusable UI components
├── lib/
│   ├── gemini.ts              # Gemini AI service
│   ├── parser.ts              # Document parsing
│   ├── rag.ts                 # RAG pipeline
│   ├── supabase.ts            # Database client
│   └── utils.ts               # Utilities
├── supabase/
│   └── migrations/
│       └── 001_initial_schema.sql
└── types/
    └── index.ts               # TypeScript types
```

## 🔧 How It Works

### RAG Pipeline

1. **Upload**: Document is uploaded to Supabase Storage
2. **Parse**: Extract text from PDF/DOCX/TXT
3. **Chunk**: Split into semantic chunks with overlap
4. **Embed**: Generate 768-dim vectors via Gemini
5. **Store**: Save chunks + embeddings in pgvector

### Chat Flow

1. **Query**: User asks a question
2. **Embed**: Generate query embedding
3. **Search**: Find similar FAQs and document chunks
4. **Rank**: Prioritize by content type (FAQ > Policy > etc.)
5. **Generate**: Gemini creates answer from context only
6. **Cite**: Include source references

### Content Priority

| Priority | Content Type | Use Case |
|----------|-------------|----------|
| 1 (Highest) | FAQ | Common questions with verified answers |
| 2 | Policy | Official organizational policies |
| 3 | Manual | Procedures and guidelines |
| 4 (Lowest) | Document | General documents |

## 🚢 Deploy to Vercel

1. Push code to GitHub
2. Import project in [Vercel](https://vercel.com)
3. Add environment variables
4. Deploy!

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new)

## 📊 Free Tier Limits

| Resource | Free Limit | Recommendation |
|----------|------------|----------------|
| Documents | 5 | Upgrade to Pro for unlimited |
| Questions/month | 50 | Track usage carefully |
| Supabase DB | 500MB | ~100K chunks |
| Gemini API | 1M tokens/day | Monitor in Google Console |

## 🔒 Security Best Practices

- ✅ Row-Level Security enabled on all tables
- ✅ Service role key only used server-side
- ✅ File uploads validated by type
- ✅ API routes validate organization access

## 🗺️ Roadmap

- [ ] User authentication flow
- [ ] Multi-user support per organization
- [ ] Analytics dashboard
- [ ] WhatsApp/Slack integration
- [ ] Custom branding
- [ ] Export chat history
- [ ] Bulk document upload

## 🤝 Contributing

Contributions welcome! Please read our contributing guidelines.

## 📄 License

MIT License - feel free to use for personal or commercial projects.

---

Built with ❤️ using Next.js, Supabase, and Google Gemini

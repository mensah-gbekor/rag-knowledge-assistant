// =============================================================================
// GROQ SERVICE - Embeddings & Chat (Using Llama 3)
// Free Tier: 30 req/min, 14,400 req/day
// =============================================================================

import Groq from 'groq-sdk';

const apiKey = process.env.GROQ_API_KEY;
if (!apiKey) {
  console.error('WARNING: GROQ_API_KEY is not set!');
}

const groq = new Groq({
  apiKey: apiKey || '',
});

// =============================================================================
// EMBEDDINGS - Using a simple approach since Groq doesn't have embedding API
// We'll use the chat model to generate semantic representations
// =============================================================================

// Simple embedding using character-level hashing (for demo purposes)
// In production, you'd use a separate embedding service or local model
export async function generateEmbedding(text: string): Promise<number[]> {
  // Use a deterministic hash-based embedding for consistency
  // This creates a 768-dimension vector based on text content
  const embedding = new Array(768).fill(0);
  
  // Normalize and process text
  const normalizedText = text.toLowerCase().trim();
  const words = normalizedText.split(/\s+/);
  
  // Create embedding based on word positions and character codes
  for (let i = 0; i < words.length; i++) {
    const word = words[i];
    for (let j = 0; j < word.length; j++) {
      const charCode = word.charCodeAt(j);
      const index = (charCode * (i + 1) * (j + 1)) % 768;
      embedding[index] += 1 / (1 + Math.log(i + 1));
    }
  }
  
  // Normalize the embedding vector
  const magnitude = Math.sqrt(embedding.reduce((sum, val) => sum + val * val, 0));
  if (magnitude > 0) {
    for (let i = 0; i < embedding.length; i++) {
      embedding[i] = embedding[i] / magnitude;
    }
  }
  
  return embedding;
}

export async function generateEmbeddings(texts: string[]): Promise<number[][]> {
  return Promise.all(texts.map(text => generateEmbedding(text)));
}

// =============================================================================
// CHAT COMPLETION WITH RAG
// =============================================================================

export interface RAGContext {
  faqs: Array<{
    question: string;
    answer: string;
    similarity: number;
  }>;
  chunks: Array<{
    content: string;
    document_title?: string;
    page_number?: number;
    similarity: number;
  }>;
}

export interface ChatCompletionOptions {
  query: string;
  context: RAGContext;
  conversationHistory?: Array<{ role: 'user' | 'assistant'; content: string }>;
  organizationName?: string;
}

const SYSTEM_PROMPT = `You are a helpful AI assistant for an organization's knowledge base. Your role is to answer questions ONLY based on the provided context.

CRITICAL RULES:
1. ONLY answer based on the information provided in the context below
2. If the answer is not in the context, say "I don't have information about that in our knowledge base"
3. NEVER make up information or assume facts not in the context
4. Always cite your sources by mentioning the document name and page number when available
5. Be concise but thorough
6. If an FAQ matches the question closely, use that answer as the primary source
7. Maintain a helpful, professional tone

RESPONSE FORMAT:
- Provide a clear, direct answer
- If citing sources, format as: "According to [Document Name], page [X]..."
- If multiple sources support the answer, mention all relevant ones

Remember: It's better to say "I don't know" than to provide incorrect information.`;

export async function generateRAGResponse(options: ChatCompletionOptions): Promise<{
  response: string;
  tokensUsed: number;
}> {
  const { query, context, conversationHistory = [], organizationName } = options;

  let contextString = '';

  if (context.faqs.length > 0) {
    contextString += '=== FREQUENTLY ASKED QUESTIONS ===\n\n';
    context.faqs.forEach((faq, index) => {
      contextString += `FAQ ${index + 1}:\n`;
      contextString += `Q: ${faq.question}\n`;
      contextString += `A: ${faq.answer}\n\n`;
    });
  }

  if (context.chunks.length > 0) {
    contextString += '=== DOCUMENT EXCERPTS ===\n\n';
    context.chunks.forEach((chunk, index) => {
      contextString += `Source ${index + 1}`;
      if (chunk.document_title) {
        contextString += ` - "${chunk.document_title}"`;
      }
      if (chunk.page_number) {
        contextString += ` (Page ${chunk.page_number})`;
      }
      contextString += `:\n${chunk.content}\n\n`;
    });
  }

  if (!contextString) {
    return {
      response: "I don't have any relevant information in the knowledge base to answer your question. Please try rephrasing your question or contact support for assistance.",
      tokensUsed: 0,
    };
  }

  const systemPromptWithOrg = organizationName
    ? `${SYSTEM_PROMPT}\n\nYou are the AI assistant for "${organizationName}".`
    : SYSTEM_PROMPT;

  const userMessage = `=== CONTEXT START ===
${contextString}
=== CONTEXT END ===

User Question: ${query}

Please provide a helpful answer based ONLY on the context above:`;

  try {
    const messages: any[] = [
      { role: 'system', content: systemPromptWithOrg },
    ];

    // Add conversation history
    conversationHistory.forEach(msg => {
      messages.push({
        role: msg.role,
        content: msg.content,
      });
    });

    // Add current query with context
    messages.push({ role: 'user', content: userMessage });

    const response = await groq.chat.completions.create({
      model: 'llama-3.3-70b-versatile', // Fast and capable open source model
      messages,
      temperature: 0.3,
      max_tokens: 1000,
    });

    const text = response.choices[0]?.message?.content || "I couldn't generate a response.";
    const tokensUsed = response.usage?.total_tokens || 0;

    return {
      response: text,
      tokensUsed,
    };
  } catch (error: any) {
    console.error('Error generating response:', error?.message || error);
    throw new Error(`Failed to generate response: ${error?.message || 'Unknown error'}`);
  }
}

export function estimateTokenCount(text: string): number {
  return Math.ceil(text.length / 4);
}

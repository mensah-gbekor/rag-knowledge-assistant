// =============================================================================
// RAG PIPELINE - Document Processing, Chunking, Search
// =============================================================================

import { createServiceClient } from "./supabase";
import {
  generateEmbedding,
  generateEmbeddings,
  generateRAGResponse,
  RAGContext,
} from "./gemini";
import type {
  Document,
  DocumentChunk,
  FAQ,
  ChunkMatch,
  FAQMatch,
  Source,
  ContentType,
  ContentPriority,
} from "@/types";

// =============================================================================
// DOCUMENT CHUNKING
// =============================================================================

export interface ChunkingOptions {
  chunkSize?: number;
  chunkOverlap?: number;
  minChunkSize?: number;
}

const DEFAULT_CHUNKING_OPTIONS: ChunkingOptions = {
  chunkSize: 1000,
  chunkOverlap: 200,
  minChunkSize: 100,
};

export function chunkText(
  text: string,
  options: ChunkingOptions = {}
): Array<{ content: string; startChar: number; endChar: number }> {
  const { chunkSize, chunkOverlap, minChunkSize } = {
    ...DEFAULT_CHUNKING_OPTIONS,
    ...options,
  };

  const chunks: Array<{ content: string; startChar: number; endChar: number }> = [];

  const cleanedText = text
    .replace(/\r\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();

  if (cleanedText.length <= chunkSize!) {
    return [{ content: cleanedText, startChar: 0, endChar: cleanedText.length }];
  }

  const paragraphs = cleanedText.split(/\n\n+/);
  let currentChunk = "";
  let startChar = 0;
  let currentStart = 0;

  for (const paragraph of paragraphs) {
    const trimmedParagraph = paragraph.trim();
    if (!trimmedParagraph) continue;

    if (currentChunk.length + trimmedParagraph.length + 2 > chunkSize!) {
      if (currentChunk.length >= minChunkSize!) {
        chunks.push({
          content: currentChunk.trim(),
          startChar: currentStart,
          endChar: startChar,
        });
        const overlapText = currentChunk.slice(-chunkOverlap!);
        currentChunk = overlapText + "\n\n" + trimmedParagraph;
        currentStart = startChar - chunkOverlap!;
      } else {
        currentChunk += "\n\n" + trimmedParagraph;
      }
    } else {
      if (currentChunk) {
        currentChunk += "\n\n" + trimmedParagraph;
      } else {
        currentChunk = trimmedParagraph;
        currentStart = startChar;
      }
    }
    startChar += trimmedParagraph.length + 2;
  }

  if (currentChunk.length >= minChunkSize!) {
    chunks.push({
      content: currentChunk.trim(),
      startChar: currentStart,
      endChar: startChar,
    });
  }

  return chunks;
}

// =============================================================================
// DOCUMENT PROCESSING
// =============================================================================

export async function processDocument(
  documentId: string,
  content: string,
  metadata: {
    contentType: ContentType;
    priority: ContentPriority;
    title?: string;
  }
): Promise<{ success: boolean; chunksCreated: number; error?: string }> {
  const supabase = createServiceClient();

  try {
    await supabase
      .from("documents")
      .update({ status: "processing" })
      .eq("id", documentId);

    const chunks = chunkText(content);

    if (chunks.length === 0) {
      throw new Error("No valid chunks created from document");
    }

    const chunkTexts = chunks.map((c) => c.content);
    const embeddings = await generateEmbeddings(chunkTexts);

    const chunkRecords = chunks.map((chunk, index) => ({
      document_id: documentId,
      content: chunk.content,
      chunk_index: index,
      metadata: {
        start_char: chunk.startChar,
        end_char: chunk.endChar,
        title: metadata.title,
      },
      token_count: Math.ceil(chunk.content.length / 4),
      embedding: JSON.stringify(embeddings[index]),
      content_type: metadata.contentType,
      priority: metadata.priority,
    }));

    const { error: insertError } = await supabase
      .from("document_chunks")
      .insert(chunkRecords);

    if (insertError) {
      throw new Error(`Failed to insert chunks: ${insertError.message}`);
    }

    await supabase
      .from("documents")
      .update({
        status: "ready",
        total_chunks: chunks.length,
        processed_at: new Date().toISOString(),
      })
      .eq("id", documentId);

    return { success: true, chunksCreated: chunks.length };
  } catch (error) {
    console.error("Error processing document:", error);

    await supabase
      .from("documents")
      .update({
        status: "failed",
        error_message: error instanceof Error ? error.message : "Unknown error",
      })
      .eq("id", documentId);

    return {
      success: false,
      chunksCreated: 0,
      error: error instanceof Error ? error.message : "Unknown error",
    };
  }
}

// =============================================================================
// SEARCH - Fetch all enabled chunks (no organization filter)
// =============================================================================

export async function searchKnowledgeBase(
  query: string,
  options: {
    maxChunks?: number;
  } = {}
): Promise<{ faqs: FAQMatch[]; chunks: ChunkMatch[] }> {
  const { maxChunks = 10 } = options;

  const supabase = createServiceClient();

  // Fetch all enabled document chunks
  const { data: chunkResults, error: chunkError } = await supabase
    .from("document_chunks")
    .select(`
      id,
      document_id,
      content,
      page_number,
      content_type,
      priority,
      metadata
    `)
    .limit(maxChunks);

  if (chunkError) {
    console.error("Chunk fetch error:", chunkError);
  }

  // Fetch all FAQs
  const { data: faqResults, error: faqError } = await supabase
    .from("faqs")
    .select(`
      id,
      question,
      answer,
      category
    `)
    .eq("is_enabled", true)
    .limit(5);

  if (faqError) {
    console.error("FAQ fetch error:", faqError);
  }

  const faqs: FAQMatch[] = (faqResults || []).map((faq: any) => ({
    id: faq.id,
    question: faq.question,
    answer: faq.answer,
    category: faq.category,
    similarity: 1.0,
  }));

  const chunks: ChunkMatch[] = (chunkResults || []).map((chunk: any) => ({
    id: chunk.id,
    document_id: chunk.document_id,
    content: chunk.content,
    page_number: chunk.page_number,
    content_type: chunk.content_type,
    priority: chunk.priority,
    similarity: 1.0,
    metadata: chunk.metadata || {},
  }));

  console.log(`Found ${chunks.length} chunks and ${faqs.length} FAQs`);

  return { faqs, chunks };
}

// =============================================================================
// RAG CHAT
// =============================================================================

export async function ragChat(
  query: string,
  options: {
    conversationId?: string;
    maxHistory?: number;
  } = {}
): Promise<{
  response: string;
  sources: Source[];
  faqMatch?: FAQMatch;
  tokensUsed: number;
  conversationId: string;
}> {
  const supabase = createServiceClient();
  const { conversationId, maxHistory = 5 } = options;

  // Get or create conversation
  let convId = conversationId;
  if (!convId) {
    const { data: newConv, error: convError } = await supabase
      .from("conversations")
      .insert({})
      .select()
      .single();

    if (convError) {
      throw new Error("Failed to create conversation");
    }
    convId = newConv.id;
  }

  // Get conversation history
  let conversationHistory: Array<{ role: "user" | "assistant"; content: string }> = [];
  if (conversationId) {
    const { data: messages } = await supabase
      .from("messages")
      .select("role, content")
      .eq("conversation_id", conversationId)
      .order("created_at", { ascending: true })
      .limit(maxHistory * 2);

    if (messages) {
      conversationHistory = messages.map((m) => ({
        role: m.role as "user" | "assistant",
        content: m.content,
      }));
    }
  }

  // Search knowledge base
  const searchResults = await searchKnowledgeBase(query);

  // Get document titles
  const documentIds = [...new Set(searchResults.chunks.map((c) => c.document_id))];
  let docTitleMap = new Map<string, string>();
  
  if (documentIds.length > 0) {
    const { data: documents } = await supabase
      .from("documents")
      .select("id, title, original_filename")
      .in("id", documentIds);

    docTitleMap = new Map(
      (documents || []).map((d) => [d.id, d.title || d.original_filename])
    );
  }

  // Build RAG context
  const context: RAGContext = {
    faqs: searchResults.faqs.map((f) => ({
      question: f.question,
      answer: f.answer,
      similarity: f.similarity,
    })),
    chunks: searchResults.chunks.map((c) => ({
      content: c.content,
      document_title: docTitleMap.get(c.document_id),
      page_number: c.page_number,
      similarity: c.similarity,
    })),
  };

  // Generate response
  const { response, tokensUsed } = await generateRAGResponse({
    query,
    context,
    conversationHistory,
    organizationName: 'Knowledge Assistant',
  });

  // Build sources
  const sources: Source[] = searchResults.chunks.map((chunk) => ({
    document_id: chunk.document_id,
    chunk_id: chunk.id,
    title: docTitleMap.get(chunk.document_id) || "Unknown Document",
    page_number: chunk.page_number,
    content_preview: chunk.content.slice(0, 200) + "...",
    similarity: chunk.similarity,
    content_type: chunk.content_type,
    priority: chunk.priority,
  }));

  // Save messages
  await supabase.from("messages").insert([
    {
      conversation_id: convId,
      role: "user",
      content: query,
    },
    {
      conversation_id: convId,
      role: "assistant",
      content: response,
      sources: sources,
      tokens_used: tokensUsed,
    },
  ]);

  return {
    response,
    sources,
    faqMatch: searchResults.faqs[0],
    tokensUsed,
    conversationId: convId!,
  };
}

// =============================================================================
// FAQ PROCESSING
// =============================================================================

export async function processFAQ(
  faqId: string,
  question: string
): Promise<{ success: boolean; error?: string }> {
  const supabase = createServiceClient();

  try {
    const embedding = await generateEmbedding(question);

    await supabase
      .from("faqs")
      .update({ question_embedding: JSON.stringify(embedding) })
      .eq("id", faqId);

    return { success: true };
  } catch (error) {
    console.error("Error processing FAQ:", error);
    return {
      success: false,
      error: error instanceof Error ? error.message : "Unknown error",
    };
  }
}

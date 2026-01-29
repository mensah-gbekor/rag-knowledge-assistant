// =============================================================================
// CHAT API - RAG-powered conversation endpoint
// =============================================================================

import { NextRequest, NextResponse } from 'next/server';
import { ragChat } from '@/lib/rag';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { message, conversation_id } = body;

    // Validate required fields
    if (!message) {
      return NextResponse.json(
        { error: 'Missing required field: message' },
        { status: 400 }
      );
    }

    // Process chat with RAG (no organization restriction)
    const result = await ragChat(message, {
      conversationId: conversation_id,
    });

    return NextResponse.json({
      success: true,
      data: {
        message: result.response,
        sources: result.sources,
        faq_match: result.faqMatch,
        conversation_id: result.conversationId,
        tokens_used: result.tokensUsed,
      },
    });
  } catch (error) {
    console.error('Chat API error:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Internal server error' },
      { status: 500 }
    );
  }
}

// Get conversation history
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const conversationId = searchParams.get('conversation_id');

    if (!conversationId) {
      return NextResponse.json(
        { error: 'Missing conversation_id' },
        { status: 400 }
      );
    }

    const { createServiceClient } = await import('@/lib/supabase');
    const supabase = createServiceClient();

    const { data: messages, error } = await supabase
      .from('messages')
      .select('*')
      .eq('conversation_id', conversationId)
      .order('created_at', { ascending: true });

    if (error) {
      throw new Error(error.message);
    }

    return NextResponse.json({
      success: true,
      data: messages,
    });
  } catch (error) {
    console.error('Get conversation error:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Internal server error' },
      { status: 500 }
    );
  }
}

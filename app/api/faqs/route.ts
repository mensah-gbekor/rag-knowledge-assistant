// =============================================================================
// FAQs API - Create, read, update, delete FAQs
// =============================================================================

import { NextRequest, NextResponse } from 'next/server';
import { createServiceClient } from '@/lib/supabase';
import { processFAQ } from '@/lib/rag';

// Create FAQ
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { question, answer, category, tags, priority } = body;

    if (!question || !answer) {
      return NextResponse.json(
        { error: 'Missing required fields: question, answer' },
        { status: 400 }
      );
    }

    const supabase = createServiceClient();

    // Create FAQ
    const { data: faq, error } = await supabase
      .from('faqs')
      .insert({
        question,
        answer,
        category,
        tags,
        priority: priority || 'critical',
        is_enabled: true,
      })
      .select()
      .single();

    if (error) {
      throw new Error(error.message);
    }

    // Generate and store embedding for the question
    processFAQ(faq.id, question).catch((err) => {
      console.error('FAQ embedding error:', err);
    });

    return NextResponse.json({
      success: true,
      data: faq,
    });
  } catch (error) {
    console.error('Create FAQ error:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Internal server error' },
      { status: 500 }
    );
  }
}

// List all FAQs
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const category = searchParams.get('category');

    const supabase = createServiceClient();

    let query = supabase
      .from('faqs')
      .select('*')
      .order('created_at', { ascending: false });

    if (category) {
      query = query.eq('category', category);
    }

    const { data: faqs, error } = await query;

    if (error) {
      throw new Error(error.message);
    }

    return NextResponse.json({
      success: true,
      data: faqs || [],
    });
  } catch (error) {
    console.error('List FAQs error:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Internal server error' },
      { status: 500 }
    );
  }
}

// Update FAQ
export async function PATCH(request: NextRequest) {
  try {
    const body = await request.json();
    const { id, question, ...updates } = body;

    if (!id) {
      return NextResponse.json(
        { error: 'Missing id' },
        { status: 400 }
      );
    }

    const supabase = createServiceClient();

    // Prepare updates
    const updateData: Record<string, any> = {
      ...updates,
      updated_at: new Date().toISOString(),
    };

    if (question) {
      updateData.question = question;
    }

    const { data: faq, error } = await supabase
      .from('faqs')
      .update(updateData)
      .eq('id', id)
      .select()
      .single();

    if (error) {
      throw new Error(error.message);
    }

    // Re-generate embedding if question changed
    if (question) {
      processFAQ(faq.id, question).catch((err) => {
        console.error('FAQ embedding update error:', err);
      });
    }

    return NextResponse.json({
      success: true,
      data: faq,
    });
  } catch (error) {
    console.error('Update FAQ error:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Internal server error' },
      { status: 500 }
    );
  }
}

// Delete FAQ
export async function DELETE(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');

    if (!id) {
      return NextResponse.json(
        { error: 'Missing id' },
        { status: 400 }
      );
    }

    const supabase = createServiceClient();

    const { error } = await supabase
      .from('faqs')
      .delete()
      .eq('id', id);

    if (error) {
      throw new Error(error.message);
    }

    return NextResponse.json({
      success: true,
      message: 'FAQ deleted',
    });
  } catch (error) {
    console.error('Delete FAQ error:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Internal server error' },
      { status: 500 }
    );
  }
}

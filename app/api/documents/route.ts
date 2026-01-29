// =============================================================================
// DOCUMENTS API - Upload, process, manage documents
// =============================================================================

import { NextRequest, NextResponse } from 'next/server';
import { createServiceClient } from '@/lib/supabase';
import { parseDocument, getFileType, isSupported } from '@/lib/parser';
import { processDocument } from '@/lib/rag';
import { v4 as uuidv4 } from 'uuid';

// Upload and process document
export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData();
    const file = formData.get('file') as File;
    const title = formData.get('title') as string | null;
    const description = formData.get('description') as string | null;
    const contentType = (formData.get('content_type') as string) || 'document';
    const priority = (formData.get('priority') as string) || 'medium';

    // Validate
    if (!file) {
      return NextResponse.json(
        { error: 'Missing file' },
        { status: 400 }
      );
    }

    // Check file type
    if (!isSupported(file.name)) {
      return NextResponse.json(
        { error: 'Unsupported file type. Supported: PDF, DOCX, TXT, MD' },
        { status: 400 }
      );
    }

    const supabase = createServiceClient();

    // Upload file to Supabase Storage
    const fileExtension = getFileType(file.name);
    const filename = `${uuidv4()}.${fileExtension}`;
    const filePath = `public/${filename}`;

    const buffer = Buffer.from(await file.arrayBuffer());

    const { error: uploadError } = await supabase.storage
      .from('documents')
      .upload(filePath, buffer, {
        contentType: file.type,
      });

    if (uploadError) {
      console.error('Storage upload error:', uploadError);
      // Continue without storage - we'll process the content directly
    }

    // Create document record
    const { data: document, error: dbError } = await supabase
      .from('documents')
      .insert({
        filename,
        original_filename: file.name,
        file_path: filePath,
        file_size: file.size,
        file_type: fileExtension,
        title: title || file.name.replace(/\.[^/.]+$/, ''),
        description,
        content_type: contentType,
        priority,
        status: 'pending',
      })
      .select()
      .single();

    if (dbError) {
      throw new Error(`Database error: ${dbError.message}`);
    }

    // Parse document content
    const parsed = await parseDocument(buffer, fileExtension);

    // Process document (chunk + embed) - runs async
    processDocument(document.id, parsed.text, {
      contentType: contentType as any,
      priority: priority as any,
      title: title || file.name,
    }).catch((err) => {
      console.error('Background processing error:', err);
    });

    return NextResponse.json({
      success: true,
      data: {
        id: document.id,
        filename: document.original_filename,
        status: 'processing',
        message: 'Document uploaded and processing started',
      },
    });
  } catch (error) {
    console.error('Document upload error:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Internal server error' },
      { status: 500 }
    );
  }
}

// List all documents
export async function GET(request: NextRequest) {
  try {
    const supabase = createServiceClient();

    const { data: documents, error } = await supabase
      .from('documents')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) {
      throw new Error(error.message);
    }

    return NextResponse.json({
      success: true,
      data: documents || [],
    });
  } catch (error) {
    console.error('List documents error:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Internal server error' },
      { status: 500 }
    );
  }
}

// Delete document
export async function DELETE(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const documentId = searchParams.get('id');

    if (!documentId) {
      return NextResponse.json(
        { error: 'Missing id' },
        { status: 400 }
      );
    }

    const supabase = createServiceClient();

    // Get document to find file path
    const { data: document } = await supabase
      .from('documents')
      .select('file_path')
      .eq('id', documentId)
      .single();

    if (document?.file_path) {
      // Delete from storage
      await supabase.storage.from('documents').remove([document.file_path]);
    }

    // Delete chunks first
    await supabase
      .from('document_chunks')
      .delete()
      .eq('document_id', documentId);

    // Delete document
    const { error } = await supabase
      .from('documents')
      .delete()
      .eq('id', documentId);

    if (error) {
      throw new Error(error.message);
    }

    return NextResponse.json({
      success: true,
      message: 'Document deleted',
    });
  } catch (error) {
    console.error('Delete document error:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Internal server error' },
      { status: 500 }
    );
  }
}

// Update document (toggle enabled, update metadata)
export async function PATCH(request: NextRequest) {
  try {
    const body = await request.json();
    const { id, ...updates } = body;

    if (!id) {
      return NextResponse.json(
        { error: 'Missing id' },
        { status: 400 }
      );
    }

    const supabase = createServiceClient();

    // Only allow certain fields to be updated
    const allowedFields = ['title', 'description', 'content_type', 'priority', 'is_enabled'];
    const filteredUpdates: Record<string, any> = {};
    
    for (const field of allowedFields) {
      if (updates[field] !== undefined) {
        filteredUpdates[field] = updates[field];
      }
    }

    filteredUpdates.updated_at = new Date().toISOString();

    const { data, error } = await supabase
      .from('documents')
      .update(filteredUpdates)
      .eq('id', id)
      .select()
      .single();

    if (error) {
      throw new Error(error.message);
    }

    return NextResponse.json({
      success: true,
      data,
    });
  } catch (error) {
    console.error('Update document error:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Internal server error' },
      { status: 500 }
    );
  }
}

// =============================================================================
// DOCUMENT PARSER - Extract text from PDF, DOCX, TXT
// =============================================================================

import pdf from 'pdf-parse';
import mammoth from 'mammoth';

export interface ParsedDocument {
  text: string;
  metadata: {
    pages?: number;
    title?: string;
    author?: string;
  };
}

// =============================================================================
// PDF PARSER
// =============================================================================

export async function parsePDF(buffer: Buffer): Promise<ParsedDocument> {
  try {
    const data = await pdf(buffer);
    return {
      text: data.text,
      metadata: {
        pages: data.numpages,
        title: data.info?.Title,
        author: data.info?.Author,
      },
    };
  } catch (error) {
    console.error('Error parsing PDF:', error);
    throw new Error('Failed to parse PDF document');
  }
}

// =============================================================================
// DOCX PARSER
// =============================================================================

export async function parseDOCX(buffer: Buffer): Promise<ParsedDocument> {
  try {
    const result = await mammoth.extractRawText({ buffer });
    return {
      text: result.value,
      metadata: {},
    };
  } catch (error) {
    console.error('Error parsing DOCX:', error);
    throw new Error('Failed to parse DOCX document');
  }
}

// =============================================================================
// TXT PARSER
// =============================================================================

export function parseTXT(buffer: Buffer): ParsedDocument {
  return {
    text: buffer.toString('utf-8'),
    metadata: {},
  };
}

// =============================================================================
// UNIFIED PARSER
// =============================================================================

export async function parseDocument(
  buffer: Buffer,
  fileType: string
): Promise<ParsedDocument> {
  const type = fileType.toLowerCase();

  switch (type) {
    case 'pdf':
    case 'application/pdf':
      return parsePDF(buffer);

    case 'docx':
    case 'application/vnd.openxmlformats-officedocument.wordprocessingml.document':
      return parseDOCX(buffer);

    case 'txt':
    case 'text/plain':
      return parseTXT(buffer);

    case 'md':
    case 'text/markdown':
      return parseTXT(buffer);

    default:
      // Try to parse as text
      try {
        return parseTXT(buffer);
      } catch {
        throw new Error(`Unsupported file type: ${fileType}`);
      }
  }
}

// =============================================================================
// FILE TYPE DETECTION
// =============================================================================

export function getFileType(filename: string): string {
  const extension = filename.split('.').pop()?.toLowerCase() || '';
  return extension;
}

export function isSupported(filename: string): boolean {
  const supportedTypes = ['pdf', 'docx', 'txt', 'md'];
  const extension = getFileType(filename);
  return supportedTypes.includes(extension);
}

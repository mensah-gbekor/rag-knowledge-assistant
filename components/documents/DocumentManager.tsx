'use client';

// =============================================================================
// DOCUMENT MANAGER - Upload, list, manage documents
// =============================================================================

import { useState, useRef, useCallback } from 'react';
import {
  Upload,
  FileText,
  Trash2,
  ToggleLeft,
  ToggleRight,
  AlertCircle,
  CheckCircle,
  Clock,
  XCircle,
  RefreshCw,
} from 'lucide-react';
import { Button, Card, Badge, Input, Textarea, Spinner } from '@/components/ui';
import { cn, formatFileSize, formatDate } from '@/lib/utils';
import type { Document, ContentType, ContentPriority } from '@/types';

interface DocumentManagerProps {
  documents: Document[];
  onRefresh: () => void;
  maxDocuments?: number;
}

export function DocumentManager({
  documents,
  onRefresh,
  maxDocuments = 100,
}: DocumentManagerProps) {
  const [isUploading, setIsUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [showUploadForm, setShowUploadForm] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Upload form state
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [contentType, setContentType] = useState<ContentType>('document');
  const [priority, setPriority] = useState<ContentPriority>('medium');

  // Handle file selection
  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setSelectedFile(file);
      setTitle(file.name.replace(/\.[^/.]+$/, ''));
      setShowUploadForm(true);
      setUploadError(null);
    }
  };

  // Handle upload
  const handleUpload = async () => {
    if (!selectedFile) return;

    setIsUploading(true);
    setUploadError(null);

    try {
      const formData = new FormData();
      formData.append('file', selectedFile);
      formData.append('title', title);
      formData.append('description', description);
      formData.append('content_type', contentType);
      formData.append('priority', priority);

      const response = await fetch('/api/documents', {
        method: 'POST',
        body: formData,
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Upload failed');
      }

      // Reset form
      setSelectedFile(null);
      setTitle('');
      setDescription('');
      setContentType('document');
      setPriority('medium');
      setShowUploadForm(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }

      // Refresh document list
      onRefresh();
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Upload failed');
    } finally {
      setIsUploading(false);
    }
  };

  // Handle delete
  const handleDelete = async (documentId: string) => {
    if (!confirm('Are you sure you want to delete this document?')) return;

    try {
      const response = await fetch(
        `/api/documents?id=${documentId}`,
        { method: 'DELETE' }
      );

      if (!response.ok) {
        throw new Error('Delete failed');
      }

      onRefresh();
    } catch (err) {
      alert('Failed to delete document');
    }
  };

  // Handle toggle enabled
  const handleToggleEnabled = async (doc: Document) => {
    try {
      const response = await fetch('/api/documents', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: doc.id,
          is_enabled: !doc.is_enabled,
        }),
      });

      if (!response.ok) {
        throw new Error('Update failed');
      }

      onRefresh();
    } catch (err) {
      alert('Failed to update document');
    }
  };

  const canUpload = documents.length < maxDocuments;

  return (
    <div className="space-y-6">
      {/* Upload Section */}
      <Card>
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="text-lg font-semibold text-gray-900">Documents</h2>
            <p className="text-sm text-gray-500">
              {documents.length} document(s) uploaded
            </p>
          </div>
          <Button
            variant="secondary"
            size="sm"
            onClick={onRefresh}
          >
            <RefreshCw className="w-4 h-4 mr-1" />
            Refresh
          </Button>
        </div>

        {/* Upload area */}
        {canUpload ? (
          <div
            className={cn(
              'border-2 border-dashed rounded-xl p-8 text-center transition-colors',
              'hover:border-blue-400 hover:bg-blue-50 cursor-pointer',
              showUploadForm ? 'border-blue-400 bg-blue-50' : 'border-gray-200'
            )}
            onClick={() => fileInputRef.current?.click()}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept=".pdf,.docx,.txt,.md"
              onChange={handleFileSelect}
              className="hidden"
            />
            <Upload className="w-10 h-10 text-gray-400 mx-auto mb-3" />
            <p className="text-gray-600 font-medium">
              Click to upload or drag and drop
            </p>
            <p className="text-sm text-gray-400 mt-1">
              PDF, DOCX, TXT, MD (max 10MB)
            </p>
          </div>
        ) : (
          <div className="border-2 border-dashed border-gray-200 rounded-xl p-8 text-center bg-gray-50">
            <AlertCircle className="w-10 h-10 text-gray-400 mx-auto mb-3" />
            <p className="text-gray-600 font-medium">Document limit reached</p>
          </div>
        )}

        {/* Upload Form */}
        {showUploadForm && selectedFile && (
          <div className="mt-4 p-4 bg-gray-50 rounded-xl space-y-4">
            <div className="flex items-center gap-3">
              <FileText className="w-8 h-8 text-blue-600" />
              <div>
                <p className="font-medium text-gray-900">{selectedFile.name}</p>
                <p className="text-sm text-gray-500">
                  {formatFileSize(selectedFile.size)}
                </p>
              </div>
            </div>

            <Input
              label="Title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Document title"
            />

            <Textarea
              label="Description (optional)"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Brief description of the document"
              rows={2}
            />

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Content Type
                </label>
                <select
                  value={contentType}
                  onChange={(e) => setContentType(e.target.value as ContentType)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="document">Document</option>
                  <option value="policy">Policy</option>
                  <option value="manual">Manual</option>
                  <option value="other">Other</option>
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Priority
                </label>
                <select
                  value={priority}
                  onChange={(e) => setPriority(e.target.value as ContentPriority)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="critical">Critical (Highest)</option>
                  <option value="high">High</option>
                  <option value="medium">Medium</option>
                  <option value="low">Low</option>
                </select>
              </div>
            </div>

            {uploadError && (
              <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">
                {uploadError}
              </div>
            )}

            <div className="flex gap-3">
              <Button
                onClick={handleUpload}
                isLoading={isUploading}
                className="flex-1"
              >
                Upload Document
              </Button>
              <Button
                variant="outline"
                onClick={() => {
                  setShowUploadForm(false);
                  setSelectedFile(null);
                }}
              >
                Cancel
              </Button>
            </div>
          </div>
        )}
      </Card>

      {/* Document List */}
      <div className="space-y-3">
        {documents.map((doc) => (
          <DocumentCard
            key={doc.id}
            document={doc}
            onDelete={() => handleDelete(doc.id)}
            onToggleEnabled={() => handleToggleEnabled(doc)}
          />
        ))}

        {documents.length === 0 && (
          <Card className="text-center py-8">
            <FileText className="w-12 h-12 text-gray-300 mx-auto mb-3" />
            <p className="text-gray-500">No documents uploaded yet</p>
            <p className="text-sm text-gray-400 mt-1">
              Upload your first document to get started
            </p>
          </Card>
        )}
      </div>
    </div>
  );
}

// =============================================================================
// DOCUMENT CARD
// =============================================================================

function DocumentCard({
  document: doc,
  onDelete,
  onToggleEnabled,
}: {
  document: Document;
  onDelete: () => void;
  onToggleEnabled: () => void;
}) {
  const statusConfig = {
    pending: { icon: Clock, color: 'warning', text: 'Pending' },
    processing: { icon: RefreshCw, color: 'info', text: 'Processing' },
    ready: { icon: CheckCircle, color: 'success', text: 'Ready' },
    failed: { icon: XCircle, color: 'error', text: 'Failed' },
    disabled: { icon: XCircle, color: 'default', text: 'Disabled' },
  };

  const status = statusConfig[doc.status];
  const StatusIcon = status.icon;

  return (
    <Card className="flex items-center justify-between">
      <div className="flex items-center gap-4">
        <div className="w-10 h-10 rounded-lg bg-blue-100 flex items-center justify-center">
          <FileText className="w-5 h-5 text-blue-600" />
        </div>
        <div>
          <h3 className="font-medium text-gray-900">{doc.title || doc.original_filename}</h3>
          <div className="flex items-center gap-3 text-sm text-gray-500">
            <span>{doc.file_type?.toUpperCase()}</span>
            <span>•</span>
            <span>{doc.file_size ? formatFileSize(doc.file_size) : 'Unknown size'}</span>
            <span>•</span>
            <span>{doc.total_chunks} chunks</span>
          </div>
        </div>
      </div>

      <div className="flex items-center gap-4">
        <Badge variant={status.color as any}>
          <StatusIcon className="w-3 h-3 mr-1" />
          {status.text}
        </Badge>

        <Badge variant="default">{doc.priority}</Badge>

        <button
          onClick={onToggleEnabled}
          className="text-gray-400 hover:text-gray-600 transition-colors"
          title={doc.is_enabled ? 'Disable' : 'Enable'}
        >
          {doc.is_enabled ? (
            <ToggleRight className="w-6 h-6 text-green-600" />
          ) : (
            <ToggleLeft className="w-6 h-6" />
          )}
        </button>

        <button
          onClick={onDelete}
          className="text-gray-400 hover:text-red-600 transition-colors"
          title="Delete"
        >
          <Trash2 className="w-5 h-5" />
        </button>
      </div>
    </Card>
  );
}

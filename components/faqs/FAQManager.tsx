'use client';

// =============================================================================
// FAQ MANAGER - Create, edit, delete FAQs
// =============================================================================

import { useState } from 'react';
import {
  Plus,
  Edit2,
  Trash2,
  HelpCircle,
  ToggleLeft,
  ToggleRight,
  Save,
  X,
} from 'lucide-react';
import { Button, Card, Input, Textarea, Badge } from '@/components/ui';
import { formatDate } from '@/lib/utils';
import type { FAQ, ContentPriority } from '@/types';

interface FAQManagerProps {
  faqs: FAQ[];
  onRefresh: () => void;
}

export function FAQManager({ faqs, onRefresh }: FAQManagerProps) {
  const [isCreating, setIsCreating] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formData, setFormData] = useState({
    question: '',
    answer: '',
    category: '',
    priority: 'critical' as ContentPriority,
  });
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Handle create
  const handleCreate = async () => {
    if (!formData.question.trim() || !formData.answer.trim()) {
      setError('Question and answer are required');
      return;
    }

    setIsLoading(true);
    setError(null);

    try {
      const response = await fetch('/api/faqs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData),
      });

      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error || 'Failed to create FAQ');
      }

      setFormData({ question: '', answer: '', category: '', priority: 'critical' });
      setIsCreating(false);
      onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create FAQ');
    } finally {
      setIsLoading(false);
    }
  };

  // Handle update
  const handleUpdate = async (faqId: string) => {
    if (!formData.question.trim() || !formData.answer.trim()) {
      setError('Question and answer are required');
      return;
    }

    setIsLoading(true);
    setError(null);

    try {
      const response = await fetch('/api/faqs', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: faqId,
          ...formData,
        }),
      });

      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error || 'Failed to update FAQ');
      }

      setEditingId(null);
      setFormData({ question: '', answer: '', category: '', priority: 'critical' });
      onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update FAQ');
    } finally {
      setIsLoading(false);
    }
  };

  // Handle delete
  const handleDelete = async (faqId: string) => {
    if (!confirm('Are you sure you want to delete this FAQ?')) return;

    try {
      const response = await fetch(
        `/api/faqs?id=${faqId}`,
        { method: 'DELETE' }
      );

      if (!response.ok) {
        throw new Error('Failed to delete FAQ');
      }

      onRefresh();
    } catch (err) {
      alert('Failed to delete FAQ');
    }
  };

  // Handle toggle enabled
  const handleToggleEnabled = async (faq: FAQ) => {
    try {
      const response = await fetch('/api/faqs', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: faq.id,
          is_enabled: !faq.is_enabled,
        }),
      });

      if (!response.ok) {
        throw new Error('Failed to update FAQ');
      }

      onRefresh();
    } catch (err) {
      alert('Failed to update FAQ');
    }
  };

  // Start editing
  const startEdit = (faq: FAQ) => {
    setEditingId(faq.id);
    setFormData({
      question: faq.question,
      answer: faq.answer,
      category: faq.category || '',
      priority: faq.priority,
    });
    setIsCreating(false);
  };

  // Cancel edit/create
  const handleCancel = () => {
    setIsCreating(false);
    setEditingId(null);
    setFormData({ question: '', answer: '', category: '', priority: 'critical' });
    setError(null);
  };

  // Group FAQs by category
  const categories = [...new Set(faqs.map((f) => f.category || 'Uncategorized'))];
  const groupedFaqs = categories.reduce((acc, cat) => {
    acc[cat] = faqs.filter((f) => (f.category || 'Uncategorized') === cat);
    return acc;
  }, {} as Record<string, FAQ[]>);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold text-gray-900">
            Frequently Asked Questions
          </h2>
          <p className="text-sm text-gray-500">
            FAQs have the highest priority in search results
          </p>
        </div>
        {!isCreating && !editingId && (
          <Button onClick={() => setIsCreating(true)}>
            <Plus className="w-4 h-4 mr-1" />
            Add FAQ
          </Button>
        )}
      </div>

      {/* Create/Edit Form */}
      {(isCreating || editingId) && (
        <Card>
          <h3 className="font-medium text-gray-900 mb-4">
            {isCreating ? 'Create New FAQ' : 'Edit FAQ'}
          </h3>

          <div className="space-y-4">
            <Textarea
              label="Question"
              value={formData.question}
              onChange={(e) =>
                setFormData({ ...formData, question: e.target.value })
              }
              placeholder="What is the question?"
              rows={2}
            />

            <Textarea
              label="Answer"
              value={formData.answer}
              onChange={(e) =>
                setFormData({ ...formData, answer: e.target.value })
              }
              placeholder="Provide a comprehensive answer..."
              rows={4}
            />

            <div className="grid grid-cols-2 gap-4">
              <Input
                label="Category (optional)"
                value={formData.category}
                onChange={(e) =>
                  setFormData({ ...formData, category: e.target.value })
                }
                placeholder="e.g., Benefits, Policies"
              />

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Priority
                </label>
                <select
                  value={formData.priority}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      priority: e.target.value as ContentPriority,
                    })
                  }
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="critical">Critical (Highest)</option>
                  <option value="high">High</option>
                  <option value="medium">Medium</option>
                  <option value="low">Low</option>
                </select>
              </div>
            </div>

            {error && (
              <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">
                {error}
              </div>
            )}

            <div className="flex gap-3">
              <Button
                onClick={() => (editingId ? handleUpdate(editingId) : handleCreate())}
                isLoading={isLoading}
              >
                <Save className="w-4 h-4 mr-1" />
                {isCreating ? 'Create FAQ' : 'Save Changes'}
              </Button>
              <Button variant="outline" onClick={handleCancel}>
                <X className="w-4 h-4 mr-1" />
                Cancel
              </Button>
            </div>
          </div>
        </Card>
      )}

      {/* FAQ List */}
      {Object.entries(groupedFaqs).map(([category, categoryFaqs]) => (
        <div key={category}>
          <h3 className="text-sm font-medium text-gray-500 mb-3">{category}</h3>
          <div className="space-y-3">
            {categoryFaqs.map((faq) => (
              <FAQCard
                key={faq.id}
                faq={faq}
                isEditing={editingId === faq.id}
                onEdit={() => startEdit(faq)}
                onDelete={() => handleDelete(faq.id)}
                onToggleEnabled={() => handleToggleEnabled(faq)}
              />
            ))}
          </div>
        </div>
      ))}

      {faqs.length === 0 && !isCreating && (
        <Card className="text-center py-8">
          <HelpCircle className="w-12 h-12 text-gray-300 mx-auto mb-3" />
          <p className="text-gray-500">No FAQs created yet</p>
          <p className="text-sm text-gray-400 mt-1">
            Add frequently asked questions to improve answer accuracy
          </p>
        </Card>
      )}
    </div>
  );
}

// =============================================================================
// FAQ CARD
// =============================================================================

function FAQCard({
  faq,
  isEditing,
  onEdit,
  onDelete,
  onToggleEnabled,
}: {
  faq: FAQ;
  isEditing: boolean;
  onEdit: () => void;
  onDelete: () => void;
  onToggleEnabled: () => void;
}) {
  return (
    <Card className={isEditing ? 'ring-2 ring-blue-500' : ''}>
      <div className="flex items-start justify-between">
        <div className="flex-1">
          <div className="flex items-start gap-3">
            <HelpCircle className="w-5 h-5 text-blue-600 mt-0.5 flex-shrink-0" />
            <div>
              <h4 className="font-medium text-gray-900">{faq.question}</h4>
              <p className="text-gray-600 mt-1 whitespace-pre-wrap">{faq.answer}</p>
              <div className="flex items-center gap-3 mt-2 text-sm text-gray-400">
                <span>Matched {faq.times_matched} times</span>
                <span>•</span>
                <span>Updated {formatDate(faq.updated_at)}</span>
              </div>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3 ml-4">
          <Badge variant={faq.is_enabled ? 'success' : 'default'}>
            {faq.priority}
          </Badge>

          <button
            onClick={onToggleEnabled}
            className="text-gray-400 hover:text-gray-600 transition-colors"
            title={faq.is_enabled ? 'Disable' : 'Enable'}
          >
            {faq.is_enabled ? (
              <ToggleRight className="w-6 h-6 text-green-600" />
            ) : (
              <ToggleLeft className="w-6 h-6" />
            )}
          </button>

          <button
            onClick={onEdit}
            className="text-gray-400 hover:text-blue-600 transition-colors"
            title="Edit"
          >
            <Edit2 className="w-5 h-5" />
          </button>

          <button
            onClick={onDelete}
            className="text-gray-400 hover:text-red-600 transition-colors"
            title="Delete"
          >
            <Trash2 className="w-5 h-5" />
          </button>
        </div>
      </div>
    </Card>
  );
}

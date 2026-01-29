'use client';

// =============================================================================
// CHAT INTERFACE - Main conversation component
// =============================================================================

import { useState, useRef, useEffect } from 'react';
import { Send, FileText, Sparkles, AlertCircle, ChevronDown, ChevronUp } from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import { Button, Spinner } from '@/components/ui';
import { cn } from '@/lib/utils';
import type { ChatMessage, Source, FAQMatch } from '@/types';

interface ChatInterfaceProps {
  organizationName?: string;
}

export function ChatInterface({ organizationName }: ChatInterfaceProps) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  // Auto-scroll to bottom
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  // Handle send message
  const handleSend = async () => {
    if (!input.trim() || isLoading) return;

    const userMessage: ChatMessage = {
      id: Date.now().toString(),
      role: 'user',
      content: input.trim(),
      timestamp: new Date(),
    };

    setMessages((prev) => [...prev, userMessage]);
    setInput('');
    setIsLoading(true);
    setError(null);

    // Add loading message
    const loadingId = (Date.now() + 1).toString();
    setMessages((prev) => [
      ...prev,
      {
        id: loadingId,
        role: 'assistant',
        content: '',
        timestamp: new Date(),
        isLoading: true,
      },
    ]);

    try {
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: userMessage.content,
          conversation_id: conversationId,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Failed to get response');
      }

      // Update conversation ID
      if (data.data.conversation_id) {
        setConversationId(data.data.conversation_id);
      }

      // Replace loading message with actual response
      setMessages((prev) =>
        prev.map((msg) =>
          msg.id === loadingId
            ? {
                ...msg,
                content: data.data.message,
                sources: data.data.sources,
                faq_match: data.data.faq_match,
                isLoading: false,
              }
            : msg
        )
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong');
      // Remove loading message
      setMessages((prev) => prev.filter((msg) => msg.id !== loadingId));
    } finally {
      setIsLoading(false);
    }
  };

  // Handle key press
  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  // Clear chat
  const handleClearChat = () => {
    setMessages([]);
    setConversationId(null);
    setError(null);
  };

  return (
    <div className="flex flex-col h-full bg-gray-50">
      {/* Header */}
      <div className="flex items-center justify-between px-6 py-4 bg-white border-b">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-full bg-gradient-to-br from-blue-500 to-purple-600 flex items-center justify-center">
            <Sparkles className="w-5 h-5 text-white" />
          </div>
          <div>
            <h1 className="font-semibold text-gray-900">
              {organizationName || 'Knowledge Assistant'}
            </h1>
            <p className="text-sm text-gray-500">Ask questions about your documents</p>
          </div>
        </div>
        {messages.length > 0 && (
          <Button variant="ghost" size="sm" onClick={handleClearChat}>
            Clear Chat
          </Button>
        )}
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto px-6 py-4">
        {messages.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full text-center">
            <div className="w-16 h-16 rounded-full bg-blue-100 flex items-center justify-center mb-4">
              <Sparkles className="w-8 h-8 text-blue-600" />
            </div>
            <h2 className="text-xl font-semibold text-gray-900 mb-2">
              Welcome to the Knowledge Assistant
            </h2>
            <p className="text-gray-500 max-w-md">
              Ask me anything about the uploaded documents and FAQs. I'll provide
              accurate answers with sources.
            </p>

          </div>
        ) : (
          <div className="space-y-6 max-w-3xl mx-auto">
            {messages.map((message) => (
              <MessageBubble key={message.id} message={message} />
            ))}
            <div ref={messagesEndRef} />
          </div>
        )}
      </div>

      {/* Error */}
      {error && (
        <div className="px-6 py-3 bg-red-50 border-t border-red-100">
          <div className="flex items-center gap-2 text-red-700">
            <AlertCircle className="w-4 h-4" />
            <span className="text-sm">{error}</span>
          </div>
        </div>
      )}

      {/* Input */}
      <div className="px-6 py-4 bg-white border-t">
        <div className="max-w-3xl mx-auto">
          <div className="flex gap-3">
            <div className="flex-1 relative">
              <textarea
                ref={inputRef}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="Ask a question..."
                rows={1}
                className={cn(
                  'w-full px-4 py-3 pr-12 rounded-xl border border-gray-200',
                  'focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent',
                  'resize-none overflow-hidden',
                  'placeholder:text-gray-400'
                )}
                style={{ minHeight: '48px', maxHeight: '120px' }}
              />
            </div>
            <Button
              onClick={handleSend}
              disabled={!input.trim() || isLoading}
              className="px-4"
            >
              {isLoading ? <Spinner size="sm" /> : <Send className="w-5 h-5" />}
            </Button>
          </div>
          <p className="text-xs text-gray-400 mt-2 text-center">
            Answers are based only on uploaded documents. Press Enter to send.
          </p>
        </div>
      </div>
    </div>
  );
}

// =============================================================================
// MESSAGE BUBBLE
// =============================================================================

function MessageBubble({ message }: { message: ChatMessage }) {
  const [showSources, setShowSources] = useState(false);
  const isUser = message.role === 'user';

  return (
    <div className={cn('flex', isUser ? 'justify-end' : 'justify-start')}>
      <div
        className={cn(
          'max-w-[85%] rounded-2xl px-4 py-3',
          isUser
            ? 'bg-blue-600 text-white rounded-br-md'
            : 'bg-white border border-gray-200 rounded-bl-md'
        )}
      >
        {message.isLoading ? (
          <div className="flex items-center gap-2 text-gray-500">
            <Spinner size="sm" />
            <span>Thinking...</span>
          </div>
        ) : (
          <>
            {/* FAQ Match Indicator */}
            {message.faq_match && (
              <div className="mb-2 px-2 py-1 bg-green-50 border border-green-200 rounded-lg text-sm text-green-700">
                ✓ Matched FAQ: {message.faq_match.question.slice(0, 50)}...
              </div>
            )}

            {/* Message Content */}
            <div className={cn('prose prose-sm max-w-none', isUser && 'prose-invert')}>
              <ReactMarkdown>{message.content}</ReactMarkdown>
            </div>

            {/* Sources */}
            {message.sources && message.sources.length > 0 && (
              <div className="mt-3 pt-3 border-t border-gray-100">
                <button
                  onClick={() => setShowSources(!showSources)}
                  className="flex items-center gap-1 text-xs text-gray-500 hover:text-gray-700"
                >
                  <FileText className="w-3 h-3" />
                  <span>{message.sources.length} source(s)</span>
                  {showSources ? (
                    <ChevronUp className="w-3 h-3" />
                  ) : (
                    <ChevronDown className="w-3 h-3" />
                  )}
                </button>

                {showSources && (
                  <div className="mt-2 space-y-2">
                    {message.sources.map((source, idx) => (
                      <SourceCard key={idx} source={source} />
                    ))}
                  </div>
                )}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}

// =============================================================================
// SOURCE CARD
// =============================================================================

function SourceCard({ source }: { source: Source }) {
  return (
    <div className="p-2 bg-gray-50 rounded-lg text-xs">
      <div className="flex items-center gap-2 text-gray-700 font-medium">
        <FileText className="w-3 h-3" />
        <span>{source.title}</span>
        {source.page_number && (
          <span className="text-gray-400">• Page {source.page_number}</span>
        )}
      </div>
      <p className="mt-1 text-gray-500 line-clamp-2">{source.content_preview}</p>
      <div className="mt-1 flex items-center gap-2">
        <span className="text-gray-400">
          Relevance: {(source.similarity * 100).toFixed(0)}%
        </span>
      </div>
    </div>
  );
}

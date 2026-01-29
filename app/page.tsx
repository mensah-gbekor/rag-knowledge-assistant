'use client';

// =============================================================================
// MAIN PAGE - Dashboard with Chat, Documents, and FAQs
// =============================================================================

import { useState, useEffect } from 'react';
import {
  MessageSquare,
  FileText,
  HelpCircle,
  BarChart3,
  Settings,
  Menu,
  X,
  Sparkles,
} from 'lucide-react';
import { ChatInterface } from '@/components/chat/ChatInterface';
import { DocumentManager } from '@/components/documents/DocumentManager';
import { FAQManager } from '@/components/faqs/FAQManager';
import { cn } from '@/lib/utils';
import type { Document, FAQ } from '@/types';

// Public app - no organization restrictions
const APP_NAME = 'Knowledge Assistant';

type Tab = 'chat' | 'documents' | 'faqs' | 'analytics' | 'settings';

export default function HomePage() {
  const [activeTab, setActiveTab] = useState<Tab>('chat');
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [documents, setDocuments] = useState<Document[]>([]);
  const [faqs, setFaqs] = useState<FAQ[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // Fetch documents (no org filter)
  const fetchDocuments = async () => {
    try {
      const response = await fetch('/api/documents');
      const data = await response.json();
      if (data.success) {
        setDocuments(data.data);
      }
    } catch (error) {
      console.error('Error fetching documents:', error);
    }
  };

  // Fetch FAQs (no org filter)
  const fetchFaqs = async () => {
    try {
      const response = await fetch('/api/faqs');
      const data = await response.json();
      if (data.success) {
        setFaqs(data.data);
      }
    } catch (error) {
      console.error('Error fetching FAQs:', error);
    }
  };

  // Initial fetch
  useEffect(() => {
    const loadData = async () => {
      setIsLoading(true);
      await Promise.all([fetchDocuments(), fetchFaqs()]);
      setIsLoading(false);
    };
    loadData();
  }, []);

  const tabs = [
    { id: 'chat', label: 'Chat', icon: MessageSquare },
    { id: 'documents', label: 'Documents', icon: FileText },
    { id: 'faqs', label: 'FAQs', icon: HelpCircle },
    { id: 'analytics', label: 'Analytics', icon: BarChart3 },
    { id: 'settings', label: 'Settings', icon: Settings },
  ] as const;

  return (
    <div className="flex h-screen bg-gray-100">
      {/* Sidebar */}
      <aside
        className={cn(
          'fixed inset-y-0 left-0 z-50 w-64 bg-white border-r border-gray-200 transform transition-transform duration-200 ease-in-out',
          'lg:relative lg:translate-x-0',
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        )}
      >
        {/* Logo */}
        <div className="flex items-center gap-3 px-6 py-5 border-b">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-blue-600 to-purple-600 flex items-center justify-center">
            <Sparkles className="w-6 h-6 text-white" />
          </div>
          <div>
            <h1 className="font-bold text-gray-900">Knowledge AI</h1>
            <p className="text-xs text-gray-500">RAG Assistant</p>
          </div>
        </div>

        {/* Navigation */}
        <nav className="p-4 space-y-1">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={cn(
                  'w-full flex items-center gap-3 px-4 py-3 rounded-lg text-left transition-colors',
                  activeTab === tab.id
                    ? 'bg-blue-50 text-blue-700'
                    : 'text-gray-600 hover:bg-gray-50'
                )}
              >
                <Icon className="w-5 h-5" />
                <span className="font-medium">{tab.label}</span>
                {tab.id === 'documents' && documents.length > 0 && (
                  <span className="ml-auto text-xs bg-gray-200 px-2 py-0.5 rounded-full">
                    {documents.length}
                  </span>
                )}
                {tab.id === 'faqs' && faqs.length > 0 && (
                  <span className="ml-auto text-xs bg-gray-200 px-2 py-0.5 rounded-full">
                    {faqs.length}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Stats */}
        <div className="absolute bottom-0 left-0 right-0 p-4 border-t">
          <div className="grid grid-cols-2 gap-3">
            <div className="bg-gray-50 rounded-lg p-3">
              <p className="text-2xl font-bold text-gray-900">
                {documents.length}
              </p>
              <p className="text-xs text-gray-500">Documents</p>
            </div>
            <div className="bg-gray-50 rounded-lg p-3">
              <p className="text-2xl font-bold text-gray-900">{faqs.length}</p>
              <p className="text-xs text-gray-500">FAQs</p>
            </div>
          </div>
        </div>
      </aside>

      {/* Mobile overlay */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-black/50 z-40 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Main content */}
      <main className="flex-1 flex flex-col min-w-0">
        {/* Mobile header */}
        <header className="lg:hidden flex items-center gap-4 px-4 py-3 bg-white border-b">
          <button
            onClick={() => setSidebarOpen(!sidebarOpen)}
            className="p-2 hover:bg-gray-100 rounded-lg"
          >
            {sidebarOpen ? (
              <X className="w-5 h-5" />
            ) : (
              <Menu className="w-5 h-5" />
            )}
          </button>
          <h1 className="font-semibold text-gray-900">
            {tabs.find((t) => t.id === activeTab)?.label}
          </h1>
        </header>

        {/* Tab content */}
        <div className="flex-1 overflow-auto">
          {activeTab === 'chat' && (
            <ChatInterface
              organizationName={APP_NAME}
            />
          )}

          {activeTab === 'documents' && (
            <div className="p-6 max-w-4xl mx-auto">
              <DocumentManager
                documents={documents}
                onRefresh={fetchDocuments}
                maxDocuments={100}
              />
            </div>
          )}

          {activeTab === 'faqs' && (
            <div className="p-6 max-w-4xl mx-auto">
              <FAQManager
                faqs={faqs}
                onRefresh={fetchFaqs}
              />
            </div>
          )}

          {activeTab === 'analytics' && (
            <div className="p-6 max-w-4xl mx-auto">
              <div className="text-center py-12">
                <BarChart3 className="w-16 h-16 text-gray-300 mx-auto mb-4" />
                <h2 className="text-xl font-semibold text-gray-900 mb-2">
                  Analytics Coming Soon
                </h2>
                <p className="text-gray-500">
                  Track questions, popular topics, and knowledge gaps.
                </p>
              </div>
            </div>
          )}

          {activeTab === 'settings' && (
            <div className="p-6 max-w-4xl mx-auto">
              <div className="text-center py-12">
                <Settings className="w-16 h-16 text-gray-300 mx-auto mb-4" />
                <h2 className="text-xl font-semibold text-gray-900 mb-2">
                  Settings Coming Soon
                </h2>
                <p className="text-gray-500">
                  Configure app settings and integrations.
                </p>
              </div>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}

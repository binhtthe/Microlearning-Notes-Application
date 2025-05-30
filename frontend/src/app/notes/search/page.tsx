"use client";

import React, { useState, useEffect, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Note } from '../../../types/notes';

function SearchNotesContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialQuery = searchParams.get('q') || '';

  const [searchQuery, setSearchQuery] = useState(initialQuery);
  const [searchResults, setSearchResults] = useState<Note[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);

  // Mock function to search notes
  const searchNotes = async (query: string): Promise<Note[]> => {
    await new Promise(resolve => setTimeout(resolve, 500));

    const allNotes: Note[] = [
      {
        id: '1',
        title: 'Getting Started with React',
        content: 'React is a JavaScript library for building user interfaces. It allows you to create reusable components...',
        tags: [
          { id: '1', name: 'react' },
          { id: '2', name: 'javascript' }
        ],
        isArchived: false,
        isPinned: true,
        createdAt: '2024-01-15T10:00:00Z',
        updatedAt: '2024-01-15T10:00:00Z',
        userId: 'user-1'
      },
      {
        id: '2',
        title: 'TypeScript Best Practices',
        content: 'TypeScript adds static typing to JavaScript, making your code more robust and maintainable...',
        tags: [
          { id: '3', name: 'typescript' },
          { id: '4', name: 'best-practices' }
        ],
        isArchived: false,
        isPinned: false,
        createdAt: '2024-01-14T15:30:00Z',
        updatedAt: '2024-01-14T15:30:00Z',
        userId: 'user-1'
      },
      {
        id: '3',
        title: 'Next.js App Router',
        content: 'The App Router is a new paradigm for building applications with Next.js...',
        tags: [
          { id: '5', name: 'nextjs' },
          { id: '6', name: 'routing' }
        ],
        isArchived: false,
        isPinned: false,
        createdAt: '2024-01-13T09:15:00Z',
        updatedAt: '2024-01-13T09:15:00Z',
        userId: 'user-1'
      }
    ];

    if (!query.trim()) return [];

    return allNotes.filter(note =>
      note.title.toLowerCase().includes(query.toLowerCase()) ||
      note.content.toLowerCase().includes(query.toLowerCase()) ||
      note.tags.some(tag => tag.name.toLowerCase().includes(query.toLowerCase()))
    );
  };

  const handleSearch = async (query: string) => {
    if (!query.trim()) {
      setSearchResults([]);
      setHasSearched(false);
      return;
    }

    setIsLoading(true);
    setHasSearched(true);

    try {
      const results = await searchNotes(query);
      setSearchResults(results);
    } catch (error) {
      console.error('Error searching notes:', error);
      setSearchResults([]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    handleSearch(searchQuery);
  };

  useEffect(() => {
    if (initialQuery) {
      handleSearch(initialQuery);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialQuery]);

  return (
    <div className="max-w-4xl mx-auto p-6">
      {/* Header */}
      <div className="flex justify-between items-center mb-6">
        <h1 className="text-3xl font-bold text-gray-900">Search Notes</h1>
        <button
          onClick={() => router.push('/notes')}
          className="px-4 py-2 text-gray-600 border border-gray-300 rounded-md hover:bg-gray-50"
        >
          Back to Notes
        </button>
      </div>

      {/* Search Form */}
      <form onSubmit={handleSubmit} className="mb-8">
        <div className="flex gap-3">
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by title, content, or tags..."
            className="flex-1 px-4 py-3 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent text-lg"
            autoFocus
          />
          <button
            type="submit"
            disabled={isLoading}
            className="px-6 py-3 bg-blue-600 text-white rounded-md hover:bg-blue-700 disabled:opacity-50"
          >
            {isLoading ? 'Searching...' : 'Search'}
          </button>
        </div>
      </form>

      {/* Loading State */}
      {isLoading && (
        <div className="text-center py-8">
          <div className="inline-block animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
          <p className="mt-4 text-gray-600">Searching notes...</p>
        </div>
      )}

      {/* Search Results */}
      {!isLoading && hasSearched && (
        <div>
          <div className="mb-4">
            <p className="text-gray-600">
              {searchResults.length === 0
                ? `No results found for "${searchQuery}"`
                : `Found ${searchResults.length} result${searchResults.length === 1 ? '' : 's'} for "${searchQuery}"`
              }
            </p>
          </div>

          {searchResults.length > 0 && (
            <div className="space-y-4">
              {searchResults.map((note) => (
                <SearchResultCard key={note.id} note={note} searchQuery={searchQuery} />
              ))}
            </div>
          )}

          {searchResults.length === 0 && (
            <div className="text-center py-12">
              <div className="text-gray-400 text-6xl mb-4">🔍</div>
              <h3 className="text-lg font-medium text-gray-900 mb-2">No notes found</h3>
              <p className="text-gray-600 mb-4">
                Try different keywords or check your spelling
              </p>
              <button
                onClick={() => router.push('/notes/create')}
                className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700"
              >
                Create a new note
              </button>
            </div>
          )}
        </div>
      )}

      {/* Initial State */}
      {!hasSearched && !isLoading && (
        <div className="text-center py-12">
          <div className="text-gray-400 text-6xl mb-4">🔍</div>
          <h3 className="text-lg font-medium text-gray-900 mb-2">Search your notes</h3>
          <p className="text-gray-600">
            Enter keywords to find notes by title, content, or tags
          </p>
        </div>
      )}
    </div>
  );
}

export default function SearchNotesPage() {
  return (
    <Suspense fallback={
      <div className="max-w-4xl mx-auto p-6">
        <div className="text-center py-8">
          <div className="inline-block animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
          <p className="mt-4 text-gray-600">Loading search...</p>
        </div>
      </div>
    }>
      <SearchNotesContent />
    </Suspense>
  );
}

// Search Result Card Component
function SearchResultCard({ note, searchQuery }: { note: Note; searchQuery: string }) {
  const router = useRouter();

  const highlightText = (text: string, query: string) => {
    if (!query.trim()) return text;

    const regex = new RegExp(`(${query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})`, 'gi');
    const parts = text.split(regex);

    return parts.map((part, index) =>
      regex.test(part) ? (
        <mark key={index} className="bg-yellow-200 px-1 rounded">
          {part}
        </mark>
      ) : (
        part
      )
    );
  };

  const truncateContent = (content: string, maxLength: number = 200) => {
    if (content.length <= maxLength) return content;
    return content.substring(0, maxLength) + '...';
  };

  return (
    <div
      onClick={() => router.push(`/notes/${note.id}`)}
      className="bg-white border border-gray-200 rounded-lg p-6 hover:shadow-md transition-shadow cursor-pointer"
    >
      <div className="flex justify-between items-start mb-3">
        <h3 className="text-xl font-semibold text-gray-900 flex-1">
          {highlightText(note.title, searchQuery)}
        </h3>
        {note.isPinned && <span className="text-yellow-500 ml-2">📌</span>}
      </div>

      <p className="text-gray-600 mb-4 leading-relaxed">
        {highlightText(truncateContent(note.content), searchQuery)}
      </p>

      {note.tags.length > 0 && (
        <div className="flex flex-wrap gap-2 mb-3">
          {note.tags.map((tag) => (
            <span
              key={tag.id}
              className="inline-block px-3 py-1 bg-blue-100 text-blue-800 text-sm rounded-full"
            >
              {highlightText(tag.name, searchQuery)}
            </span>
          ))}
        </div>
      )}

      <div className="text-sm text-gray-500">
        Updated {new Date(note.updatedAt).toLocaleDateString()}
      </div>
    </div>
  );
}
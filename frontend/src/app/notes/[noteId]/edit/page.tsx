'use client';

import { useState, useEffect, useCallback } from 'react';
import { useParams, useRouter } from 'next/navigation';
import axios from 'axios';
import { toast } from 'react-toastify';
import { Brain, Star } from 'lucide-react';
import AtomCard from '@/components/notes/AtomCard';
import AtomSuggestionPanel from '@/components/notes/AtomSuggestionPanel';

interface Atom {
  id: string;
  content: string;
  importance: number;
  difficulty: number;
  tags?: string[];
}

export default function EditNotePage() {
  const router = useRouter();
  const { noteId } = useParams();
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [format, setFormat] = useState('');
  const [tags, setTags] = useState('');
  const [sourceType, setSourceType] = useState('');
  const [sourceUrl, setSourceUrl] = useState('');
  const [loading, setLoading] = useState(true);
  const [extractedAtoms, setExtractedAtoms] = useState<Atom[]>([]);
  const [activeTab, setActiveTab] = useState('atoms');
  const [showConfirm, setShowConfirm] = useState(false);

  const fetchNote = useCallback(async () => {
    try {
      const res = await axios.get(`/notes/${noteId}`);
      const data = res.data?.Data;
      if (data) {
        setTitle(data.Title || '');
        setContent(data.Content || '');
        setFormat(data.Format || '');
        setTags((data.Tags || []).join(', '));
        setSourceType(data.SourceType || '');
        setSourceUrl(data.SourceUrl || '');
      }
    } catch (err) {
      toast.error('Failed to load note');
    } finally {
      setLoading(false);
    }
  }, [noteId]);

  useEffect(() => {
    fetchNote();
  }, [fetchNote]);

  const handleSubmit = async () => {
    try {
      const payload = {
        noteId,
        title,
        content,
        format,
        tags: tags.split(',').map(tag => tag.trim()).filter(Boolean),
        sourceType,
        sourceUrl
      };
      await axios.put(`/notes/${noteId}`, payload);
      toast.success('Note updated successfully');
      router.push('/notes');
    } catch (error) {
      toast.error('Failed to update note');
    }
  };

  const handleExtractAtoms = () => {
    const atoms: Atom[] = [
      {
        id: 'atom1',
        content: 'Example extracted atom from edit note.',
        tags: ['example'],
        importance: 4,
        difficulty: 2
      }
    ];
    setExtractedAtoms(atoms);
    setActiveTab('atoms');
  };

  const handleEditAtom = (id: string) => () => {};
  const handleDeleteAtom = (id: string) => () => {
    setExtractedAtoms((prev) => prev.filter(a => a.id !== id));
  };
  const handleAcceptSuggestion = () => {};
  const handleRejectSuggestion = () => {};

  if (loading) return <div className="p-8 text-center">Loading...</div>;

  return (
    <div className="min-h-screen bg-[var(--background)] text-[var(--foreground)] px-8 py-10">
      <div className="max-w-4xl mx-auto">
        <h1 className="text-3xl font-bold mb-6">Edit Note</h1>
        <div className="grid gap-4">
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Note Title"
            className="w-full px-4 py-2 rounded-lg border border-[var(--border)] bg-[var(--card)]"
          />
          <textarea
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder="Note Content"
            rows={10}
            className="w-full px-4 py-2 rounded-lg border border-[var(--border)] bg-[var(--card)]"
          />
          <input
            type="text"
            value={format}
            onChange={(e) => setFormat(e.target.value)}
            placeholder="Format"
            className="w-full px-4 py-2 rounded-lg border border-[var(--border)] bg-[var(--card)]"
          />
          <input
            type="text"
            value={tags}
            onChange={(e) => setTags(e.target.value)}
            placeholder="Tags (comma separated)"
            className="w-full px-4 py-2 rounded-lg border border-[var(--border)] bg-[var(--card)]"
          />
          <input
            type="text"
            value={sourceType}
            onChange={(e) => setSourceType(e.target.value)}
            placeholder="Source Type"
            className="w-full px-4 py-2 rounded-lg border border-[var(--border)] bg-[var(--card)]"
          />
          <input
            type="url"
            value={sourceUrl}
            onChange={(e) => setSourceUrl(e.target.value)}
            placeholder="Source URL"
            className="w-full px-4 py-2 rounded-lg border border-[var(--border)] bg-[var(--card)]"
          />
          <button
            onClick={() => setShowConfirm(true)}
            className="bg-[var(--primary)] hover:bg-[var(--primary-hover)] text-white px-6 py-2 rounded-lg font-medium"
          >
            Save Changes
          </button>
        </div>

        {/* Confirm Modal */}
        {showConfirm && (
          <div className="fixed inset-0 bg-black bg-opacity-40 flex items-center justify-center z-50">
            <div className="bg-white p-6 rounded-lg shadow-md max-w-md w-full space-y-4">
              <h2 className="text-lg font-bold">Confirm Update</h2>
              <p>Are you sure you want to update this note?</p>
              <div className="flex justify-end gap-2">
                <button
                  onClick={() => setShowConfirm(false)}
                  className="px-4 py-2 rounded-md text-gray-700 hover:bg-gray-100"
                >
                  Cancel
                </button>
                <button
                  onClick={() => {
                    setShowConfirm(false);
                    handleSubmit();
                  }}
                  className="px-4 py-2 rounded-md bg-[var(--primary)] text-white hover:bg-[var(--primary-hover)]"
                >
                  Yes, Update
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Atom Tools */}
        <div className="mt-10">
          <div className="flex justify-between mb-4">
            <div className="flex gap-2">
              <button
                onClick={handleExtractAtoms}
                className="bg-[var(--primary)] hover:bg-[var(--primary-hover)] text-white px-4 py-2 rounded-lg text-sm flex items-center gap-1"
              >
                <Brain className="w-4 h-4" />
                Extract Atoms
              </button>
            </div>
            <div className="flex gap-2">
              <button
                onClick={() => setActiveTab('atoms')}
                className={`px-4 py-2 rounded-md text-sm font-medium ${
                  activeTab === 'atoms'
                    ? 'bg-[var(--primary)] text-white'
                    : 'bg-[var(--card)] text-[var(--foreground-secondary)] border'
                }`}
              >
                Atoms
              </button>
              <button
                onClick={() => setActiveTab('suggestions')}
                className={`px-4 py-2 rounded-md text-sm font-medium ${
                  activeTab === 'suggestions'
                    ? 'bg-[var(--primary)] text-white'
                    : 'bg-[var(--card)] text-[var(--foreground-secondary)] border'
                }`}
              >
                AI Suggestions
              </button>
            </div>
          </div>

          {activeTab === 'atoms' ? (
            <div className="grid gap-4">
              {extractedAtoms.map(atom => (
                <AtomCard
                  key={atom.id}
                  atom={atom}
                  onEdit={handleEditAtom(atom.id)}
                  onDelete={handleDeleteAtom(atom.id)}
                />
              ))}
            </div>
          ) : (
            <AtomSuggestionPanel
              atoms={extractedAtoms}
              currentNote={content}
              onAcceptSuggestion={handleAcceptSuggestion}
              onRejectSuggestion={handleRejectSuggestion}
            />
          )}
        </div>
      </div>
    </div>
  );
}

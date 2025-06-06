'use client';

import { useEffect, useState, useCallback } from 'react';
import { useParams, useRouter } from 'next/navigation';
import axios from 'axios';
import { API_URL } from '@/API/URIB';
import { ArrowLeft, Download, Pin } from 'lucide-react';
import jsPDF from 'jspdf';

interface Note {
  id: string;
  title: string;
  content: string;
  isArchived: boolean;
  isPinned?: boolean;
  createdAt: string;
  tags?: string[];
}

export default function NoteDetailPage() {
  const router = useRouter();
  const { noteId } = useParams();
  const [note, setNote] = useState<Note | null>(null);
  const [loading, setLoading] = useState(false);

  const fetchNote = useCallback(async () => {
    setLoading(true);
    try {
      const res = await axios.get(`${API_URL}/notes/${noteId}`);
      const data = res.data?.Data;
  
      if (!data) {
        setNote(null); // ❗ fix cho "Note not found"
        return;
      }
  
      const mappedNote = {
        id: data.NoteId,
        title: data.Title,
        content: data.Content,
        isArchived: data.IsArchived,
        isPinned: data.IsPinned,
        createdAt: data.CreatedAt,
        tags: data.Tags
      };
  
      setNote(mappedNote);
    } catch (error) {
      console.error('Failed to load note', error);
    } finally {
      setLoading(false);
    }
  }, [noteId]);
  

  const handleTogglePin = async () => {
    if (!note) return;
    try {
      const updated = { ...note, isPinned: !note.isPinned };
      await axios.put(`${API_URL}/notes/${note.id}`, updated);
      setNote(updated);
    } catch (error) {
      console.error('Error toggling pin', error);
    }
  };

  const handleExportPDF = () => {
    if (!note) return;
    const doc = new jsPDF();
    doc.setFontSize(18);
    doc.text(note.title || 'Untitled Note', 10, 20);
    doc.setFontSize(12);
    doc.text(note.content || '', 10, 30);
    doc.save(`${note.title || 'note'}.pdf`);
  };

  useEffect(() => {
    fetchNote();
  }, [fetchNote]);

  if (loading) return <div className="p-8 text-center">Loading...</div>;
  if (!note) return <div className="p-8 text-center text-[var(--muted)]">Note not found</div>;

  return (
    <div className="min-h-screen px-6 py-10 max-w-3xl mx-auto text-[var(--foreground)]">
      <button
        onClick={() => router.back()}
        className="mb-4 text-sm text-[var(--primary)] hover:underline flex items-center gap-1"
      >
        <ArrowLeft className="w-4 h-4" /> Back
      </button>

      <div className="flex items-center justify-between mb-4">
        <h1 className="text-2xl font-bold">{note.title || 'Untitled Note'}</h1>
        <div className="flex gap-2">
          <button
            onClick={handleTogglePin}
            className="p-2 rounded-md hover:bg-[var(--accent)]"
            title="Pin/Unpin"
          >
            <Pin className={`w-4 h-4 ${note.isPinned ? 'text-yellow-600' : 'text-[var(--muted)]'}`} />
          </button>
          <button
            onClick={handleExportPDF}
            className="p-2 rounded-md hover:bg-[var(--accent)]"
            title="Export as PDF"
          >
            <Download className="w-4 h-4 text-[var(--muted)]" />
          </button>
        </div>
      </div>

      <div className="text-sm text-[var(--muted)] mb-2">
        Created on {new Date(note.createdAt).toLocaleString()}
      </div>

      {note.tags && (
        <div className="flex flex-wrap gap-2 mb-4">
          {note.tags.map((tag) => (
            <span
              key={tag}
              className="text-xs px-2 py-0.5 rounded-full bg-[var(--accent)] text-[var(--foreground-secondary)]"
            >
              #{tag}
            </span>
          ))}
        </div>
      )}

      <div className="prose max-w-none text-[var(--foreground)]">
        {note.content?.split('\n').map((line, index) => (
          <p key={index}>{line}</p>
        ))}
      </div>
    </div>
  );
}

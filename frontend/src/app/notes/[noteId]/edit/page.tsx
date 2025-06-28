'use client';

import { useEffect, useState, useCallback } from 'react';
import { useParams, useRouter } from 'next/navigation';
import axios from 'axios';
import { API_URL } from '@/API/URIB';
import { ArrowLeft } from 'lucide-react';
import { toast } from 'react-toastify';

export default function EditNotePage() {
  const router = useRouter();
  const { noteId } = useParams();
  const [loading, setLoading] = useState(false);
  const [noteData, setNoteData] = useState({
    title: '',
    content: '',
    format: '',
    tags: '',
    sourceType: '',
    sourceUrl: ''
  });

  const fetchNote = useCallback(async () => {
    setLoading(true);
    try {
      const res = await axios.get(`${API_URL}/notes/${noteId}`);
      console.log('API Response:', res.data);
      const data = res.data?.data || res.data?.Data;
      console.log('Note data:', data);
      if (data) {
        setNoteData({
          title: data.title || data.Title || '',
          content: data.content || data.Content || '',
          format: data.format || data.Format || '',
          tags: (data.tags || data.Tags || []).join(', '),
          sourceType: data.sourceType || data.SourceType || '',
          sourceUrl: data.sourceUrl || data.SourceUrl || ''
        });
        console.log('Set note data:', {
          title: data.title || data.Title || '',
          content: data.content || data.Content || '',
        });
      }
    } catch (error) {
      console.error('Error loading note:', error);
    } finally {
      setLoading(false);
    }
  }, [noteId]);

  useEffect(() => {
    fetchNote();
  }, [fetchNote]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    setNoteData({ ...noteData, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const payload = {
        noteId,
        title: noteData.title,
        content: noteData.content,
        format: noteData.format,
        tags: noteData.tags.split(',').map(tag => tag.trim()).filter(Boolean),
        sourceType: noteData.sourceType,
        sourceUrl: noteData.sourceUrl
      };
      await axios.put(`${API_URL}/notes/${noteId}`, payload);
      toast.success('Note updated successfully!');
      router.push('/notes/by-user');
    } catch (error) {
      console.error('Failed to update note', error);
      toast.error('Failed to update note');
    }
  };

  if (loading) return <div className="p-8 text-center">Loading note...</div>;

  return (
    <div className="min-h-screen px-6 py-10 max-w-3xl mx-auto text-[var(--foreground)]">
      <button
        onClick={() => router.back()}
        className="mb-6 text-sm text-[var(--primary)] hover:underline flex items-center gap-1"
      >
        <ArrowLeft className="w-4 h-4" /> Back
      </button>

      <h1 className="text-2xl font-bold mb-6">Edit Note</h1>

      <form onSubmit={handleSubmit} className="space-y-4">
        <input
          type="text"
          name="title"
          value={noteData.title}
          onChange={handleChange}
          placeholder="Note Title"
          className="w-full px-4 py-2 border rounded-lg bg-[var(--card)] text-[var(--foreground)]"
          required
        />
        <textarea
          name="content"
          value={noteData.content}
          onChange={handleChange}
          placeholder="Note Content"
          rows={10}
          className="w-full px-4 py-2 border rounded-lg bg-[var(--card)] text-[var(--foreground)]"
          required
        />
        <input
          type="text"
          name="format"
          value={noteData.format}
          onChange={handleChange}
          placeholder="Format (e.g., cornell, mindmap)"
          className="w-full px-4 py-2 border rounded-lg bg-[var(--card)] text-[var(--foreground)]"
        />
        <input
          type="text"
          name="tags"
          value={noteData.tags}
          onChange={handleChange}
          placeholder="Tags (comma-separated)"
          className="w-full px-4 py-2 border rounded-lg bg-[var(--card)] text-[var(--foreground)]"
        />
        <input
          type="text"
          name="sourceType"
          value={noteData.sourceType}
          onChange={handleChange}
          placeholder="Source Type (e.g., web, imported)"
          className="w-full px-4 py-2 border rounded-lg bg-[var(--card)] text-[var(--foreground)]"
        />
        <input
          type="url"
          name="sourceUrl"
          value={noteData.sourceUrl}
          onChange={handleChange}
          placeholder="Source URL"
          className="w-full px-4 py-2 border rounded-lg bg-[var(--card)] text-[var(--foreground)]"
        />
        <button
          type="submit"
          className="bg-[var(--primary)] hover:bg-[var(--primary-hover)] text-white px-4 py-2 rounded-lg text-sm font-medium"
        >
          Update Note
        </button>
      </form>
    </div>
  );
}

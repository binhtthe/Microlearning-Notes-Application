"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import axiosInstance from "@/API/axiosInstance";
import {
  Tag,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import MindmapModal from "@/components/notes/MindmapModal";
import MindmapViewer from "@/components/notes/MindmapViewer";

interface NoteData {
  noteId: string;
  title: string;
  content: string;
  format: string;
  tags: string[];
  createdAt: string;
  updatedAt?: string | null;
  isArchived: boolean;
  sourceType: string;
  sourceUrl?: string | null;
  qualityScore: number;
  knowledgeDensity: number;
  wordCount: number;
  atomCount: number;
  userId: string;
  isDeleted: boolean;
  publicId?: string;
}

const tagColors = [
  "bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-300",
  "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-300",
  "bg-purple-100 text-purple-800 dark:bg-purple-900 dark:text-purple-300",
  "bg-orange-100 text-orange-800 dark:bg-orange-900 dark:text-orange-300",
  "bg-pink-100 text-pink-800 dark:bg-pink-900 dark:text-pink-300",
  "bg-indigo-100 text-indigo-800 dark:bg-indigo-900 dark:text-indigo-300",
];

const getTagColor = (index: number) => tagColors[index % tagColors.length];



export default function PublicNotePage() {
  const { publicId } = useParams();
  const [note, setNote] = useState<NoteData | null>(null);
  // Remove isSharing, shareLink, handleShare
  const [loading, setLoading] = useState(true);
  const [showMindmapModal, setShowMindmapModal] = useState(false);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const res = await axiosInstance.get(`/public/${publicId}`);
        const fetchedNote: NoteData = res.data?.data?.note;
        setNote(fetchedNote);
      } catch (error) {
        console.error("❌ Lỗi khi tải note chia sẻ:", error);
      } finally {
        setLoading(false);
      }
    };
    if (publicId) fetchData();
  }, [publicId]);

  if (loading || !note)
    return <div className="text-center py-10">Đang tải...</div>;

  return (
    <div className="min-h-screen bg-[var(--background)] text-[var(--foreground)]">
      <main className="p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Title/Content Section (8 columns) */}
          <div className="lg:col-span-8 space-y-6">
            {/* Title */}
            <Card className="bg-[var(--card)] border border-[var(--border)] rounded-xl shadow-md p-6">
              <h1 className="text-3xl font-bold bg-gradient-to-r from-[var(--foreground)] to-[var(--foreground-secondary)] bg-clip-text text-transparent">
                {note.title}
              </h1>
              {/* Content */}
              <Card className="bg-[var(--card)] border border-[var(--border)] rounded-xl shadow-md p-6 mt-4">
                <div
                  className="prose dark:prose-invert max-w-none"
                  dangerouslySetInnerHTML={{ __html: note.content }}
                />
              </Card>
            </Card>
          </div>

          {/* Tags + Mindmap Section (4 columns) */}
          <div className="lg:col-span-4 space-y-6">
            {/* Mindmap (always visible, above Tags) */}
            <Card className="bg-[var(--card)] border border-[var(--border)] rounded-xl shadow-md">
              <CardHeader>
                <CardTitle className="text-lg">Mindmap</CardTitle>
              </CardHeader>
              <CardContent>
                <div
                  className="w-full h-[320px] cursor-pointer hover:ring-2 hover:ring-[var(--primary)] rounded-lg transition"
                  title="Click to enlarge mindmap"
                  onClick={() => setShowMindmapModal(true)}
                >
                  <MindmapViewer
                    noteId={note.noteId}
                    readOnly={true}
                  />
                </div>
                {showMindmapModal && (
                  <MindmapModal
                    mode="view"
                    noteId={note.noteId}
                    title={note.title}
                    content={note.content}
                    onClose={() => setShowMindmapModal(false)}
                    readOnly={true}
                  />
                )}
              </CardContent>
            </Card>
            {/* Tags */}
            <Card className="bg-[var(--card)] border border-[var(--border)] rounded-xl shadow-md">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-lg">
                  <Tag className="h-5 w-5 text-[var(--primary)]" /> Tags
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="flex flex-wrap gap-2">
                  {note.tags?.map((tag, index) => (
                    <Badge key={tag} className={getTagColor(index)}>
                      #{tag}
                    </Badge>
                  ))}
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </main>
    </div>
  );
}

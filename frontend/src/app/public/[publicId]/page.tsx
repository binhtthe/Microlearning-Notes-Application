"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import axiosInstance from "@/API/axiosInstance";
import Sidebar from "@/components/Sidebar";
import {
  BookOpen,
  Tag,
  Globe,
  Calendar,
  Target,
  ExternalLink,
  Clock,
  ArrowLeft,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { Progress } from "@/components/ui/progress";
import MindmapModal from "@/components/notes/MindmapModal";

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

const formatDate = (dateString: string) => {
  return new Date(dateString).toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
};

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
    <div className="flex flex-col lg:flex-row min-h-screen bg-[var(--background)] text-[var(--foreground)]">
      <div className="hidden lg:block w-64 border-r border-[var(--border)] bg-[var(--card)]">
        <Sidebar todayReviewCount={0} />
      </div>

      <main className="flex-1 p-4 sm:p-6 lg:p-8">
        <Link
          href="/"
          className="flex items-center text-sm text-[var(--primary)] hover:underline mb-4"
        >
          <ArrowLeft className="w-4 h-4 mr-1" /> Back to Home
        </Link>

        <div className="max-w-7xl">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            {/* Left Sidebar */}
            <div className="lg:col-span-1 space-y-6 bg-[var(--card)] border border-[var(--border)] rounded-xl p-4">
              {/* Overview */}
              <Card className="bg-[var(--card)] border border-[var(--border)] rounded-xl shadow-md">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-lg">
                    <BookOpen className="h-5 w-5 text-[var(--primary)]" />{" "}
                    Overview
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="grid grid-cols-2 gap-4">
                    <div className="text-center p-3 rounded-lg border border-[var(--primary)]/20 bg-gradient-to-r from-[var(--primary)]/5 to-[var(--primary)]/10 hover:border-[var(--primary)]/40 transition-all">
                      <div className="text-2xl font-bold text-[var(--primary)]">
                        {note.wordCount}
                      </div>
                      <div className="text-xs uppercase text-[var(--foreground-secondary)]">
                        Words
                      </div>
                    </div>
                    <div className="text-center p-3 rounded-lg border border-[var(--primary)]/20 bg-gradient-to-r from-[var(--primary)]/5 to-[var(--primary)]/10 hover:border-[var(--primary)]/40 transition-all">
                      <div className="text-2xl font-bold text-[var(--primary)]">
                        {note.atomCount}
                      </div>
                      <div className="text-xs uppercase text-[var(--foreground-secondary)]">
                        Atoms
                      </div>
                    </div>
                  </div>

                  <div className="space-y-3 text-sm">
                    <div className="flex justify-between">
                      <span className="text-[var(--foreground-secondary)] uppercase text-xs">
                        Format
                      </span>
                      <Badge variant="secondary">{note.format}</Badge>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[var(--foreground-secondary)] uppercase text-xs">
                        Created
                      </span>
                      <div className="flex items-center gap-1">
                        <Calendar className="h-3 w-3" />{" "}
                        {formatDate(note.createdAt)}
                      </div>
                    </div>
                    {note.updatedAt && (
                      <div className="flex justify-between">
                        <span className="text-[var(--foreground-secondary)] uppercase text-xs">
                          Updated
                        </span>
                        <div className="flex items-center gap-1">
                          <Clock className="h-3 w-3" />{" "}
                          {formatDate(note.updatedAt)}
                        </div>
                      </div>
                    )}
                  </div>
                </CardContent>
              </Card>

              {/* Note Quality */}
              <Card className="bg-[var(--card)] border border-[var(--border)] rounded-xl shadow-md">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-lg">
                    <Target className="h-5 w-5 text-[var(--primary)]" /> Note
                    Quality
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="text-center">
                    <div className="text-3xl font-bold bg-gradient-to-r from-[var(--primary)] to-[var(--secondary)] bg-clip-text text-transparent">
                      {note.qualityScore}
                    </div>
                    <div className="text-xs uppercase text-[var(--foreground-secondary)]">
                      Quality Score
                    </div>
                  </div>
                  <div>
                    <div className="flex justify-between text-sm font-medium">
                      <span>Knowledge Density</span>
                      <span>{note.knowledgeDensity}%</span>
                    </div>
                    <Progress
                      value={note.knowledgeDensity}
                      className="h-2 bg-[var(--accent)]"
                    />
                  </div>
                </CardContent>
              </Card>
            </div>

            {/* Center Main */}
            <div className="lg:col-span-2 space-y-6 bg-[var(--card)] border border-[var(--border)] rounded-xl p-4">
              {/* Title */}
              <Card className="bg-[var(--card)] border border-[var(--border)] rounded-xl shadow-md p-6">
                <span className="text-xs font-medium text-[var(--primary)] uppercase tracking-wide">
                  Title
                </span>
                <h1 className="text-3xl font-bold bg-gradient-to-r from-[var(--foreground)] to-[var(--foreground-secondary)] bg-clip-text text-transparent">
                  {note.title}
                </h1>
                {/* Content */}
                <Card className="bg-[var(--card)] border border-[var(--border)] rounded-xl shadow-md p-6 mt-4">
                  <span className="text-xs font-medium text-[var(--primary)] uppercase tracking-wide">
                    Content
                  </span>
                  <div
                    className="prose dark:prose-invert max-w-none"
                    dangerouslySetInnerHTML={{ __html: note.content }}
                  />
                </Card>
              </Card>

              {/* Atoms List */}
              <Card className="bg-[var(--card)] border border-[var(--border)] rounded-xl shadow-md">
                <CardHeader>
                  <CardTitle className="text-lg">
                    Danh sách ý chính ({note.atomCount})
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <ul className="list-disc ml-6 space-y-1 text-sm">
                    {/* The original code had atoms.map here, but atoms is removed.
                        Assuming the intent was to show the atoms if they were available,
                        but they are not. This will cause a runtime error.
                        For now, I'm removing the map as it's no longer possible. */}
                    {/* {atoms.map((atom) => (
                      <li key={atom.atomId}>
                        <strong>{atom.title}</strong>: {atom.content?.slice(0, 100)}
                      </li>
                    ))} */}
                  </ul>
                </CardContent>
              </Card>
            </div>

            {/* Right Column */}
            <div className="lg:col-span-1 space-y-6">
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

              {/* Source Info */}
              <Card className="bg-[var(--card)] border border-[var(--border)] rounded-xl shadow-md">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-lg">
                    <Globe className="h-5 w-5 text-[var(--primary)]" /> Source
                    Info
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-2">
                  <div className="flex justify-between">
                    <span className="text-xs uppercase text-[var(--foreground-secondary)]">
                      Source Type
                    </span>
                    <Badge variant="secondary">{note.sourceType}</Badge>
                  </div>
                  {note.sourceUrl && (
                    <a
                      href={note.sourceUrl}
                      className="text-[var(--primary)] text-sm hover:underline flex items-center gap-1"
                    >
                      <ExternalLink className="w-4 h-4" /> View Source
                    </a>
                  )}
                </CardContent>
              </Card>

              {/* Mindmap Button */}
              <Card className="bg-[var(--card)] border border-[var(--border)] rounded-xl shadow-md">
                <CardHeader>
                  <CardTitle className="text-lg">Mindmap</CardTitle>
                </CardHeader>
                <CardContent>
                  <Button
                    onClick={() => setShowMindmapModal(true)}
                    variant="outline"
                    className="w-full border-[var(--border)] hover:border-[var(--primary)]/40 bg-gradient-to-r from-[#dbeafe] to-[#bfdbfe] text-[var(--foreground)] font-bold py-3 px-4 rounded-lg transition-all duration-300 flex items-center justify-center space-x-2 hover:shadow-md hover:scale-105"
                  >
                    <div className="p-0.5 bg-[var(--primary)]/10 rounded group-hover:bg-[var(--primary)]/20 transition-colors">
                      🧠
                    </div>
                    <span className="text-sm">View Mindmap</span>
                  </Button>
                </CardContent>
              </Card>
            </div>
          </div>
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
      </main>
    </div>
  );
}

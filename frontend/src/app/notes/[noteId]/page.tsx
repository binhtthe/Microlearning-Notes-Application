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
  Pencil,
  Calendar,
  Target,
  Archive,
  ExternalLink,
  Clock,
  ArrowLeft,
  Share2,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { Progress } from "@/components/ui/progress";
import MindmapModal from "@/components/notes/MindmapModal";
import { toast } from "react-toastify";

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
  mindmap?: string;
  userId: string;
  isDeleted: boolean;
  deletedAt?: string | null;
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

export default function NoteDetailPage() {
  const { noteId } = useParams();
  const [noteData, setNoteData] = useState<NoteData | null>(null);
  const [showMindmapModal, setShowMindmapModal] = useState(false);
  const [isSharing, setIsSharing] = useState(false);
  const [shareLink, setShareLink] = useState<string | null>(null);

  useEffect(() => {
    const fetchNote = async () => {
      try {
        const res = await axiosInstance.get(`/notes/${noteId}`);
        setNoteData(res.data.data);
      } catch (err) {
        console.error("❌ Failed to fetch note:", err);
      }
    };

    if (noteId) fetchNote();
  }, [noteId]);

  const handleShare = async () => {
    if (!noteData?.noteId) {
      console.warn("⚠️ Không có noteId để chia sẻ");
      return;
    }

    console.log(
      "📤 [Share Button Clicked] Đang chia sẻ noteId:",
      noteData.noteId
    );
    setIsSharing(true);

    try {
      const res = await axiosInstance.post("/share-note", {
        noteId: noteData.noteId,
      });

      console.log("📩 Response từ API /share-note:", res.data);

      const id = res.data?.data?.publicId;
      const url = `${window.location.origin}/public/${id}`;

      console.log("🔗 Share link được tạo:", url);
      await navigator.clipboard.writeText(url);
      setShareLink(url);

      toast.success("🔗 Link chia sẻ đã được sao chép!");
    } catch (error) {
      console.error("❌ Share failed:", error);
      toast.error("Không thể chia sẻ note");
    } finally {
      setIsSharing(false);
    }
  };

  if (!noteData) return <div className="text-center py-10">Loading...</div>;

  return (
    <div className="flex flex-col lg:flex-row min-h-screen bg-[var(--background)] text-[var(--foreground)]">
      <div className="hidden lg:block w-64 border-r border-[var(--border)] bg-[var(--card)]">
        <Sidebar todayReviewCount={0} />
      </div>

      <main className="flex-1 p-4 sm:p-6 lg:p-8">
        <Link
          href="/notes/by-user"
          className="flex items-center text-sm text-[var(--primary)] hover:underline mb-4"
        >
          <ArrowLeft className="w-4 h-4 mr-1" /> Back to All Notes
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
                        {noteData.wordCount}
                      </div>
                      <div className="text-xs uppercase text-[var(--foreground-secondary)]">
                        Words
                      </div>
                    </div>
                    <div className="text-center p-3 rounded-lg border border-[var(--primary)]/20 bg-gradient-to-r from-[var(--primary)]/5 to-[var(--primary)]/10 hover:border-[var(--primary)]/40 transition-all">
                      <div className="text-2xl font-bold text-[var(--primary)]">
                        {noteData.atomCount}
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
                      <Badge variant="secondary">{noteData.format}</Badge>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[var(--foreground-secondary)] uppercase text-xs">
                        Created
                      </span>
                      <div className="flex items-center gap-1">
                        <Calendar className="h-3 w-3" />{" "}
                        {formatDate(noteData.createdAt)}
                      </div>
                    </div>
                    {noteData.updatedAt && (
                      <div className="flex justify-between">
                        <span className="text-[var(--foreground-secondary)] uppercase text-xs">
                          Updated
                        </span>
                        <div className="flex items-center gap-1">
                          <Clock className="h-3 w-3" />{" "}
                          {formatDate(noteData.updatedAt)}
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
                      {noteData.qualityScore}
                    </div>
                    <div className="text-xs uppercase text-[var(--foreground-secondary)]">
                      Quality Score
                    </div>
                  </div>
                  <div>
                    <div className="flex justify-between text-sm font-medium">
                      <span>Knowledge Density</span>
                      <span>{noteData.knowledgeDensity}%</span>
                    </div>
                    <Progress
                      value={noteData.knowledgeDensity}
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
                  {noteData.title}
                </h1>
                {/* Content */}
                <Card className="bg-[var(--card)] border border-[var(--border)] rounded-xl shadow-md p-6">
                  <span className="text-xs font-medium text-[var(--primary)] uppercase tracking-wide">
                    Content
                  </span>
                  <div
                    className="prose dark:prose-invert max-w-none"
                    dangerouslySetInnerHTML={{ __html: noteData.content }}
                  />
                </Card>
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
                    {noteData.tags?.map((tag, index) => (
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
                    <Badge variant="secondary">{noteData.sourceType}</Badge>
                  </div>
                  {noteData.sourceUrl && (
                    <a
                      href={noteData.sourceUrl}
                      className="text-[var(--primary)] text-sm hover:underline flex items-center gap-1"
                    >
                      <ExternalLink className="w-4 h-4" /> View Source
                    </a>
                  )}
                </CardContent>
              </Card>

              {/* Actions */}
              <Card className="bg-[var(--card)] border border-[var(--border)] rounded-xl shadow-md">
                <CardHeader>
                  <CardTitle className="text-lg">Actions</CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  <Link href={`/notes/${noteId}/edit`} className="block">
                    <Button className="w-full bg-gradient-to-r from-[var(--primary)] to-[var(--secondary)] hover:from-[var(--primary-hover)] hover:to-[var(--secondary-hover)] text-white font-bold py-3 px-4 rounded-lg transition-all duration-300 flex items-center justify-center space-x-2 shadow-md hover:shadow-lg hover:scale-105">
                      <div className="p-0.5 bg-white/20 rounded group-hover:bg-white/30 transition-colors">
                        <Pencil className="w-4 h-4" />
                      </div>
                      <span className="text-sm">Edit Note</span>
                    </Button>
                  </Link>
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
                  <Button
                    onClick={handleShare}
                    disabled={isSharing}
                    variant="secondary"
                    className="w-full bg-gradient-to-r from-[#eeeeee] to-[#e9e8e8] hover:from-[#d3d8df] hover:to-[#f0f7ff] text-[var(--foreground)] font-bold py-3 px-4 rounded-lg transition-all duration-300 flex items-center justify-center gap-2 shadow-sm hover:shadow-md hover:scale-105"
                  >
                    <Share2 className="w-4 h-4" />
                    {isSharing ? "Đang chia sẻ..." : "Chia sẻ Note"}
                  </Button>

                  {shareLink && (
                    <p className="text-xs text-green-600 mt-1 text-center break-all">
                      Link:{" "}
                      <a href={shareLink} className="underline" target="_blank">
                        {shareLink}
                      </a>
                    </p>
                  )}
                  {noteData.isArchived && (
                    <Badge
                      variant="secondary"
                      className="w-full flex justify-center"
                    >
                      <Archive className="h-4 w-4 mr-1" /> Archived
                    </Badge>
                  )}
                </CardContent>
              </Card>
            </div>
          </div>
        </div>
        {showMindmapModal && (
          <MindmapModal
            mode="view"
            noteId={noteData.noteId}
            title={noteData.title}
            content={noteData.content}
            onClose={() => setShowMindmapModal(false)}
          />
        )}
      </main>
    </div>
  );
}

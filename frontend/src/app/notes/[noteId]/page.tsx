"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import axiosInstance from "@/API/axiosInstance";
import Sidebar from "@/components/Sidebar";
import {
  BookOpen,
  Pencil,
  Calendar,
  Archive,
  Clock,
  ArrowLeft,
  Share2,
  BarChart3,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";

import MindmapModal from "@/components/notes/MindmapModal";
import Notification from "@/components/common/Notification";
import { NotificationData } from "@/types/notification";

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

// Utility function to format relative time (same as NoteCard.tsx)
const formatRelativeTime = (dateString: string): string => {
  const now = new Date();
  const date = new Date(dateString);
  const diffInMs = now.getTime() - date.getTime();
  const diffInMinutes = Math.floor(diffInMs / (1000 * 60));
  const diffInHours = Math.floor(diffInMs / (1000 * 60 * 60));
  const diffInDays = Math.floor(diffInMs / (1000 * 60 * 60 * 24));

  if (diffInDays > 0) {
    return `${diffInDays} day${diffInDays > 1 ? 's' : ''} ago`;
  } else if (diffInHours > 0) {
    return `${diffInHours} hour${diffInHours > 1 ? 's' : ''} ago`;
  } else if (diffInMinutes > 0) {
    return `${diffInMinutes} minute${diffInMinutes > 1 ? 's' : ''} ago`;
  } else {
    return 'Just now';
  }
};

export default function NoteDetailPage() {
  const { noteId } = useParams();
  const [noteData, setNoteData] = useState<NoteData | null>(null);
  const [showMindmapModal, setShowMindmapModal] = useState(false);
  const [isSharing, setIsSharing] = useState(false);
  const [shareLink, setShareLink] = useState<string | null>(null);
  // Sidebar state for slide effect
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(true); // Sidebar toggle state
  const [notification, setNotification] = useState<NotificationData | null>(null);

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
      setNotification({
        title: "Share failed",
        message: "No noteId to share",
        type: "error",
      });
      return;
    }

    console.log(
      "📤 [Share Button Clicked] Sharing noteId:",
      noteData.noteId
    );
    setIsSharing(true);

    try {
      const res = await axiosInstance.post("/notes/share-note", {
        noteId: noteData.noteId,
      });

      console.log("📩 Response from API /share-note:", res.data);

      const id = res.data?.data?.publicId;
      const url = `${window.location.origin}/public/${id}`;

      console.log("🔗 Share link created:", url);
      await navigator.clipboard.writeText(url);
      setShareLink(url);

      setNotification({
        title: "Share link copied!",
        message: "",
        type: "success",
      });
    } catch (error) {
      console.error("❌ Share failed:", error);
      setNotification({
        title: "Share failed",
        message: "Cannot share note",
        type: "error",
      });
    } finally {
      setIsSharing(false);
    }
  };

  if (!noteData) return <div className="text-center py-10">Loading...</div>;

  return (
    <div className="flex min-h-screen bg-[var(--background)] text-[var(--foreground)]">
      {/* Sidebar (App Navigation) */}
      <div
        className={`hidden lg:block transition-all duration-300 ${sidebarCollapsed ? 'w-8' : 'w-24'} border-r border-[var(--border)] bg-[var(--card)]`}
      >
        <Sidebar sidebarCollapsed={sidebarCollapsed} setSidebarCollapsed={setSidebarCollapsed} />
      </div>
      {/* Sidebar Toggle Button for left sidebar */}
      <button
        className="fixed top-4 left-4 z-30 bg-[var(--card)] border border-[var(--border)] rounded-full p-2 shadow-md lg:hidden"
        onClick={() => setSidebarCollapsed((prev) => !prev)}
        aria-label="Toggle sidebar"
      >
        {sidebarCollapsed ? "→" : "←"}
      </button>
      {/* Sidebar Toggle Button for right sidebar */}
      <button
        className="fixed top-4 right-4 z-30 bg-[var(--card)] border border-[var(--border)] rounded-full p-2 shadow-md lg:hidden"
        onClick={() => setSidebarOpen((prev) => !prev)}
        aria-label="Toggle details sidebar"
      >
        <span>{sidebarOpen ? "→" : "←"}</span>
      </button>
      {/* Main Content Grid */}
      <main
        className={`flex-1 bg-[var(--background-secondary)] transition-all duration-500 ${sidebarCollapsed ? 'ml-12' : 'ml-36'} pl-2 pr-4 sm:pr-6 lg:pr-8`}
      >
        <header className="w-full bg-[var(--background-secondary)] border-b border-[var(--border)] flex-shrink-0 z-10 px-2 sm:px-4 lg:px-6 py-1 pb-8">
          <div className="flex items-center justify-between mb-2">
              <div className="flex items-center space-x-1">
                <Link
                  href="/notes/by-user"
                  className="flex items-center text-sm text-[var(--primary)] hover:underline"
                >
                  <ArrowLeft className="w-4 h-4 mr-1 text-[var(--primary)]" />
                </Link>
                <div>
                  <h1 className="text-xl font-semibold text-[var(--foreground)] mb-2">Note Details</h1>
                </div>
                </div>

            </div>
          </header>
        <div className="w-full max-w-screen-2xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-12 gap-6">
            {/* Note Content (main card) */}
            <div className={`col-span-12 ${
              sidebarCollapsed ? "lg:col-span-9" : (sidebarOpen ? "lg:col-span-9" : "lg:col-span-12")
            } space-y-6 transition-all duration-300`}>
              {/* Title */}
              <Card className="bg-[var(--card)] border border-[var(--border)] rounded-xl p-6">
                <h1 className="text-3xl font-bold bg-gradient-to-r from-[var(--foreground)] to-[var(--foreground-secondary)] bg-clip-text text-transparent">
                  {noteData.title}
                </h1>
                {/* Content */}
                <Card className="bg-[var(--card)] border border-[var(--border)] rounded-xl shadow-md p-6 mt-4">
                  <div
                    className="prose dark:prose-invert max-w-none"
                    dangerouslySetInnerHTML={{ __html: noteData.content }}
                  />
                </Card>
              </Card>
            </div>
            {/* Sidebar Elements (right sidebar) */}
            {sidebarOpen && (
              <div className={`col-span-12 ${sidebarCollapsed ? "lg:col-span-3" : "lg:col-span-3"} space-y-6 transition-all duration-300`}>
                {/* Overview */}
                <Card className="bg-[var(--card)] border border-[var(--border)] rounded-xl shadow-md">
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2 text-lg">
                      <BookOpen className="h-5 w-5 text-[var(--primary)]" /> Overview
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
                          <Calendar className="h-3 w-3" /> {formatRelativeTime(noteData.createdAt)}
                        </div>
                      </div>
                      {noteData.updatedAt && (
                        <div className="flex justify-between">
                          <span className="text-[var(--foreground-secondary)] uppercase text-xs">
                            Updated
                          </span>
                          <div className="flex items-center gap-1">
                            <Clock className="h-3 w-3" /> {formatRelativeTime(noteData.updatedAt)}
                          </div>
                        </div>
                      )}
                    </div>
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
                        <div className="p-0.5 rounded group-hover:bg-white/30 transition-colors">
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
                      <div className="p-0.5 rounded group-hover:bg-[var(--primary)]/20 transition-colors">
                        🧠
                      </div>
                      <span className="text-sm">View Mindmap</span>
                    </Button>
                    <Link href={`/notes/${noteId}/statistics`} className="block">
                      <Button
                        variant="outline"
                        className="w-full border-[var(--border)] hover:border-green-400/40 bg-gradient-to-r from-green-50 to-green-100 text-[var(--foreground)] font-bold py-3 px-4 rounded-lg transition-all duration-300 flex items-center justify-center space-x-2 hover:shadow-md hover:scale-105"
                      >
                        <div className="p-0.5 rounded group-hover:bg-green-500/20 transition-colors">
                          <BarChart3 className="w-4 h-4" />
                        </div>
                        <span className="text-sm">View Statistics</span>
                      </Button>
                    </Link>
                    <Button
                      onClick={handleShare}
                      disabled={isSharing}
                      variant="secondary"
                      className="w-full bg-gradient-to-r from-[#eeeeee] to-[#e9e8e8] hover:from-[#d3d8df] hover:to-[#f0f7ff] text-[var(--foreground)] font-bold py-3 px-4 rounded-lg transition-all duration-300 flex items-center justify-center gap-2 shadow-sm hover:shadow-md hover:scale-105"
                    >
                      <Share2 className="w-4 h-4" />
                      {isSharing ? "Sharing note..." : "Share Note"}
                    </Button>
                    {shareLink && (
                      <p className="text-xs text-green-600 mt-1 text-center break-all">
                        Link: {" "}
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
            )}
          </div>
        </div>
        {showMindmapModal && (
          <MindmapModal
            mode="view"
            noteId={noteData.noteId}
            title={noteData.title}
            content={noteData.content}
            onClose={() => setShowMindmapModal(false)}
            readOnly={false} // Cho phép thao tác CRUD và lưu vị trí node
          />
        )}
        {/* Notification */}
        {notification && (
          <Notification
            title={notification.title}
            message={notification.message}
            type={notification.type}
            onClose={() => setNotification(null)}
          />
        )}
      </main>
    </div>
  );
}

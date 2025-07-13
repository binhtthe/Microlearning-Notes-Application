// ✅ TẠO FILE MỚI: app/public/[publicId]/page.tsx
"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import axiosInstance from "@/API/axiosInstance";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/Button";
import { Calendar, Clock, Tag, Share2 } from "lucide-react";
import MindmapCanvas from "@/components/mindmap/MindmapCanvas";
import { toast } from "react-toastify";

interface Atom {
  atomId: string;
  title: string;
  content: string;
  parentAtomId: string | null;
  noteId: string;
  childAtomIds: string[];
}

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

export default function PublicNotePage() {
  const { publicId } = useParams();
  const [note, setNote] = useState<NoteData | null>(null);
  const [atoms, setAtoms] = useState<Atom[]>([]);
  const [loading, setLoading] = useState(true);
  const [isSharing, setIsSharing] = useState(false);
  const [shareLink, setShareLink] = useState<string | null>(null);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const res = await axiosInstance.get(`/public/${publicId}`);
        console.log("✅ [PublicNotePage] res.data:", res.data);

        const fetchedNote: NoteData = res.data.note;
        console.log("🧠 Note:", fetchedNote);

        const atomsRaw = res.data.atoms;
        console.log("✅ Checking atoms before map:", atomsRaw);

        const fetchedAtoms: Atom[] = Array.isArray(atomsRaw)
          ? atomsRaw.map((a: Record<string, unknown>) => ({
              atomId: String(a.atomId),
              title: String(a.title),
              content: String(a.content),
              parentAtomId:
                a.parentAtomId === null || typeof a.parentAtomId === "string"
                  ? a.parentAtomId
                  : null,
              noteId: String(a.noteId),
              childAtomIds: Array.isArray(a.childAtomIds)
                ? (a.childAtomIds as string[])
                : [],
            }))
          : [];

        console.log("🧩 Atoms:", fetchedAtoms);

        setNote(fetchedNote);
        setAtoms(fetchedAtoms);
      } catch (error) {
        console.error("❌ Lỗi khi tải note chia sẻ:", error);
      } finally {
        setLoading(false);
      }
    };
    if (publicId) fetchData();
  }, [publicId]);

  const handleShare = async () => {
    if (!note?.noteId) return;
    setIsSharing(true);
    try {
      const res = await axiosInstance.post("/share-note", {
        noteId: note.noteId,
      });
      const id = res.data.publicId;
      const url = `${window.location.origin}/public/${id}`;
      await navigator.clipboard.writeText(url);
      setShareLink(url);
      toast.success("🔗 Đã sao chép link chia sẻ!");
    } catch (error) {
      console.error("❌ Lỗi khi chia sẻ:", error);
      toast.error("Không thể chia sẻ note");
    } finally {
      setIsSharing(false);
    }
  };

  if (loading || !note)
    return <div className="text-center py-10">Đang tải...</div>;

  return (
    <main className="max-w-6xl mx-auto px-4 py-6">
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-bold mb-2 text-[var(--primary)]">
          📖 {note.title}
        </h1>
        <Button
          variant="outline"
          disabled={isSharing}
          onClick={handleShare}
          className="flex items-center gap-2"
        >
          <Share2 className="w-4 h-4" /> Chia sẻ Note
        </Button>
      </div>

      {shareLink && (
        <p className="text-sm text-green-600 mb-4">
          Link chia sẻ:{" "}
          <a href={shareLink} className="underline" target="_blank">
            {shareLink}
          </a>
        </p>
      )}

      <div className="text-sm text-muted-foreground mb-6">
        <span className="mr-4 flex items-center gap-1">
          <Calendar className="w-4 h-4" />{" "}
          {new Date(note.createdAt).toLocaleDateString()}
        </span>
        {note.updatedAt && (
          <span className="flex items-center gap-1">
            <Clock className="w-4 h-4" />{" "}
            {new Date(note.updatedAt).toLocaleDateString()}
          </span>
        )}
      </div>

      <section className="bg-[var(--card)] border border-[var(--border)] p-6 rounded-xl mb-6">
        <h2 className="text-lg font-semibold mb-2">Nội dung Note</h2>
        <div
          className="prose dark:prose-invert max-w-none"
          dangerouslySetInnerHTML={{ __html: note.content }}
        />
      </section>

      <section className="bg-[var(--card)] border border-[var(--border)] p-6 rounded-xl mb-6">
        <h2 className="text-lg font-semibold mb-4">
          Danh sách ý chính ({atoms.length})
        </h2>
        <ul className="list-disc ml-6 space-y-1 text-sm">
          {atoms.map((atom) => (
            <li key={atom.atomId}>
              <strong>{atom.title}</strong>: {atom.content?.slice(0, 100)}
            </li>
          ))}
        </ul>
      </section>

      <section className="bg-[var(--card)] border border-[var(--border)] p-6 rounded-xl">
        <h2 className="text-lg font-semibold mb-4">Mindmap</h2>
        <div className="h-[600px] border rounded-xl overflow-hidden">
          <MindmapCanvas atoms={atoms} theme="light" readOnly />
        </div>
      </section>

      {note.tags.length > 0 && (
        <div className="mt-6 flex gap-2">
          <Tag className="w-4 h-4 text-muted-foreground" />
          {note.tags.map((tag) => (
            <Badge key={tag} variant="secondary">
              #{tag}
            </Badge>
          ))}
        </div>
      )}
    </main>
  );
}

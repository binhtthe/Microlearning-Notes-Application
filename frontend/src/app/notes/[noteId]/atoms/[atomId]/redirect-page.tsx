"use client";

// Redirect to the ultimate atom detail page with note context
import { useEffect } from "react";
import { useParams, useRouter } from "next/navigation";

export default function NoteAtomDetailPageRedirect() {
  const params = useParams();
  const router = useRouter();
  const noteId = params.noteId as string;
  const atomId = params.atomId as string;
// test
  useEffect(() => {
    // Redirect to the ultimate page with note context preserved in URL params
    router.replace(`/atoms/${atomId}?noteId=${noteId}&context=note&sessionType=note-specific`);
  }, [atomId, noteId, router]);

  return (
    <div className="min-h-screen bg-[var(--background-secondary)] flex items-center justify-center">
      <div className="text-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto mb-3"></div>
        <p className="text-sm text-[var(--foreground-secondary)]">
          Redirecting to ultimate atom analysis...
        </p>
      </div>
    </div>
  );
}

"use client";

import { useState } from "react";
import { Star, FileText, Database } from "lucide-react";
import { UIAtom } from "@/types/atom";
import AtomSuggestionPanel from "@/components/notes/AtomSuggestionPanel";
import AtomCard from "@/components/notes/AtomCard";

interface ExtractionSidebarProps {
  extractedAtoms: UIAtom[];
  currentNote: string;
  isSaving: boolean;
  isAllSaved: boolean;
  onEditAtom: (atomId: string, updatedAtom: { title: string; content: string; tags: string[] }) => void;
  onDeleteAtom: (atomId: string) => void;
  onCreateLink: (atomId: string) => void;
  onAddToCollection: (atomId: string) => void;
  onSaveAllAtoms: () => void;
  onAcceptSuggestion: (suggestion: unknown) => void;
  onRejectSuggestion: (suggestionId: string) => void;
}

export function ExtractionSidebar({
  extractedAtoms,
  currentNote,
  isSaving,
  isAllSaved,
  onEditAtom,
  onDeleteAtom,
  onCreateLink,
  onAddToCollection,
  onSaveAllAtoms,
  onAcceptSuggestion,
  onRejectSuggestion,
}: ExtractionSidebarProps) {
  const [activeTab, setActiveTab] = useState("atoms");

  const handleDeleteAtom = (atomId: string) => () => {
    onDeleteAtom(atomId);
  };

  const handleCreateLink = (atomId: string) => () => {
    onCreateLink(atomId);
  };

  const handleAddToCollection = (atomId: string) => () => {
    onAddToCollection(atomId);
  };

  return (
    <aside className="w-1/3 border-l border-[var(--border)] bg-[var(--card)] h-screen overflow-hidden relative flex flex-col border border-[var(--border)] shadow-md">
      {/* Tab Navigation */}
      <div
        className="flex border-b border-[var(--border)] flex-shrink-0 border border-[var(--border)] rounded-t-md"
        style={{ marginTop: "calc(var(--spacing) * 3)" }}
      >
        <button
          onClick={() => setActiveTab("atoms")}
          className={`flex-1 px-4 py-2.5 text-sm font-medium transition-colors border-r border-[var(--border)] flex items-center justify-center gap-2 ${
            activeTab === "atoms"
              ? "text-[var(--primary)] border-b-2 border-[var(--primary)] bg-[var(--primary-light)]"
              : "text-[var(--foreground-secondary)] hover:text-[var(--foreground)]"
          }`}
        >
          <FileText className="w-4 h-4" />
          Extracted Atoms
        </button>
        <button
          onClick={() => setActiveTab("suggestions")}
          className={`flex-1 px-4 py-2.5 text-sm font-medium transition-colors flex items-center justify-center gap-2 ${
            activeTab === "suggestions"
              ? "text-[var(--primary)] border-b-2 border-[var(--primary)] bg-[var(--primary-light)]"
              : "text-[var(--foreground-secondary)] hover:text-[var(--foreground)]"
          }`}
        >
          <Star className="w-4 h-4" />
          AI Suggestions
        </button>
      </div>

      {/* Content Area */}
      <div className="flex-1 overflow-y-auto h-full">
        {activeTab === "atoms" && (
          <div className="p-4 space-y-4 h-full">
            <div className="flex items-center justify-between mb-4">
              <div className="text-sm text-[var(--muted)]">
                {extractedAtoms.length} atoms extracted
              </div>

              {/* Save All Button */}
              {extractedAtoms.length > 0 && (
                <button
                  onClick={onSaveAllAtoms}
                  disabled={isSaving || isAllSaved}
                  className={`text-sm px-3 py-1.5 rounded-lg transition-all flex items-center gap-1.5 min-w-[120px] justify-center text-white ${
                    isSaving || isAllSaved
                      ? "cursor-not-allowed opacity-40"
                      : "hover:opacity-90"
                  }`}
                  style={{
                    backgroundColor: isAllSaved
                      ? "var(--secondary)"
                      : "var(--secondary)",
                    transition: "all 0.2s ease",
                  }}
                  onMouseEnter={(e) => {
                    if (!isAllSaved && !isSaving) {
                      e.currentTarget.style.backgroundColor =
                        "var(--secondary-hover)";
                    }
                  }}
                  onMouseLeave={(e) => {
                    if (!isAllSaved && !isSaving) {
                      e.currentTarget.style.backgroundColor =
                        "var(--secondary)";
                    }
                  }}
                >
                  {isSaving ? (
                    <>
                      <div className="w-3 h-3 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                      <span>Saving...</span>
                    </>
                  ) : isAllSaved ? (
                    <>
                      <Database className="w-3 h-3" />
                      <span>Saved All</span>
                    </>
                  ) : (
                    <>
                      <Database className="w-3 h-3" />
                      <span>Save All ({extractedAtoms.length})</span>
                    </>
                  )}
                </button>
              )}
            </div>

            {extractedAtoms.length > 0 ? (
              <div className="space-y-4">
                {extractedAtoms.map((atom) => (
                  <AtomCard
                    key={atom.id}
                    atom={atom}
                    onEdit={onEditAtom}
                    onDelete={handleDeleteAtom(atom.id)}
                    onCreateLink={handleCreateLink(atom.id)}
                    onAddToCollection={handleAddToCollection(atom.id)}
                  />
                ))}
              </div>
            ) : (
              <div className="text-center py-8 text-[var(--muted)]">
                <p>No atoms extracted yet.</p>
                <p className="text-sm">
                  Write some content and click &quot;Extract Atoms&quot;
                </p>
              </div>
            )}
          </div>
        )}

        {activeTab === "suggestions" && (
          <div className="h-full">
            <AtomSuggestionPanel
              atoms={extractedAtoms}
              currentNote={currentNote}
              onAcceptSuggestion={onAcceptSuggestion}
              onRejectSuggestion={onRejectSuggestion}
            />
          </div>
        )}
      </div>
    </aside>
  );
}

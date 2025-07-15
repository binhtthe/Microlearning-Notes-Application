"use client";

import { useState } from "react";
import { Star, FileText, Database, Plus, User, Tag } from "lucide-react";
import { UIAtom } from "@/types/atom";
import AtomSuggestionPanel from "@/components/notes/AtomSuggestionPanel";
import AtomCard from "@/components/notes/AtomCard";
import { InlineAtomCreator } from "./InlineAtomCreator";

interface ExtractionSidebarProps {
  extractedAtoms: UIAtom[];
  currentNote: string;
  isSaving: boolean;
  isAllSaved: boolean;
  onEditAtom: (atomId: string, updatedAtom: { title: string; content: string; tags: string[]; importance?: number; difficulty?: number }) => void;
  onDeleteAtom: (atomId: string) => void;
  onCreateLink: (atomId: string) => void;
  onAddToCollection: (atomId: string) => void;
  onSaveAllAtoms: () => void;
  onAcceptSuggestion: (suggestion: unknown) => void;
  onRejectSuggestion: (suggestionId: string) => void;
  onAddManualAtom: (atomData: { title: string; content: string; tags: string[]; importance: number; difficulty: number }) => void;
  noteId?: string;
  tags?: string[];
  onTagsChange?: (tags: string[]) => void;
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
  onAddManualAtom,
  tags = [],
  onTagsChange,
}: ExtractionSidebarProps) {
  const [activeTab, setActiveTab] = useState("atoms");
  const [showInlineCreator, setShowInlineCreator] = useState(false);
  const [newTag, setNewTag] = useState("");

  const handleDeleteAtom = (atomId: string) => () => {
    onDeleteAtom(atomId);
  };

  const handleCreateLink = (atomId: string) => () => {
    onCreateLink(atomId);
  };

  const handleAddToCollection = (atomId: string) => () => {
    onAddToCollection(atomId);
  };

  const handleAddManualAtom = (atomData: { title: string; content: string; tags: string[]; importance: number; difficulty: number }) => {
    onAddManualAtom(atomData);
    setShowInlineCreator(false);
  };

  // Tag management functions
  const handleAddTag = () => {
    if (newTag.trim() && onTagsChange && !tags.includes(newTag.trim())) {
      onTagsChange([...tags, newTag.trim()]);
      setNewTag("");
    }
  };

  const handleRemoveTag = (tagToRemove: string) => {
    if (onTagsChange) {
      onTagsChange(tags.filter(tag => tag !== tagToRemove));
    }
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      handleAddTag();
    }
  };

  // Separate manual and extracted atoms for display
  const manualAtoms = extractedAtoms.filter(atom => atom.atomType === 'manual');
  const extractedOnlyAtoms = extractedAtoms.filter(atom => atom.atomType !== 'manual');

  return (
    <aside 
      className="w-1/3 bg-[var(--card)] h-screen overflow-hidden relative flex flex-col"
      style={{ 
        borderLeft: '1px solid #e5e7eb'
      }}
    >
      {/* Tab Navigation */}
      <div
        className="flex flex-shrink-0"
        style={{ marginTop: "calc(var(--spacing) * 3)" }}
      >
        <button
          onClick={() => setActiveTab("atoms")}
          className={`flex-1 px-3 py-2.5 text-sm font-medium transition-colors flex items-center justify-center gap-1.5 ${
            activeTab === "atoms"
              ? "text-[var(--primary)] bg-[var(--primary-light)]"
              : "text-[var(--foreground-secondary)] hover:text-[var(--foreground)]"
          }`}
        >
          <FileText className="w-4 h-4" />
          Atoms
        </button>
        <button
          onClick={() => setActiveTab("tags")}
          className={`flex-1 px-3 py-2.5 text-sm font-medium transition-colors flex items-center justify-center gap-1.5 ${
            activeTab === "tags"
              ? "text-[var(--primary)] bg-[var(--primary-light)]"
              : "text-[var(--foreground-secondary)] hover:text-[var(--foreground)]"
          }`}
        >
          <Tag className="w-4 h-4" />
          Tags
        </button>
        <button
          onClick={() => setActiveTab("suggestions")}
          className={`flex-1 px-3 py-2.5 text-sm font-medium transition-colors flex items-center justify-center gap-1.5 ${
            activeTab === "suggestions"
              ? "text-[var(--primary)] bg-[var(--primary-light)]"
              : "text-[var(--foreground-secondary)] hover:text-[var(--foreground)]"
          }`}
        >
          <Star className="w-4 h-4" />
          AI
        </button>
      </div>

      {/* Content Area */}
      <div className="flex-1 overflow-y-auto min-h-0">
        {activeTab === "atoms" && (
          <div className="p-4 space-y-4">
            <div className="flex items-center justify-between mb-4">
              <div className="text-sm text-[var(--muted)]">
                {extractedAtoms.length} atoms total ({extractedOnlyAtoms.length} extracted, {manualAtoms.length} manual)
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
                {/* Manual Atoms Section */}
                {manualAtoms.length > 0 && (
                  <div>
                    <div className="flex items-center gap-2 mb-3 text-sm text-[var(--muted)]">
                      <User className="w-4 h-4" />
                      <span>Manual Atoms ({manualAtoms.length})</span>
                    </div>
                    <div className="space-y-3">
                      {manualAtoms.map((atom) => (
                        <div key={atom.id} className="relative">
                          <div className="absolute -left-2 top-2 w-1 h-6 bg-blue-500 rounded-full"></div>
                          <AtomCard
                            atom={atom}
                            onEdit={onEditAtom}
                            onDelete={handleDeleteAtom(atom.id)}
                            onCreateLink={handleCreateLink(atom.id)}
                            onAddToCollection={handleAddToCollection(atom.id)}
                          />
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Extracted Atoms Section */}
                {extractedOnlyAtoms.length > 0 && (
                  <div>
                    {manualAtoms.length > 0 && (
                      <div className="flex items-center gap-2 mb-3 text-sm text-[var(--muted)] mt-6">
                        <Star className="w-4 h-4" />
                        <span>AI Extracted Atoms ({extractedOnlyAtoms.length})</span>
                      </div>
                    )}
                    <div className="space-y-3">
                      {extractedOnlyAtoms.map((atom) => (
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
                  </div>
                )}

                {/* Manual Atom Creation Section */}
                <div className="mt-6">
                  {!showInlineCreator ? (
                    <div className="flex justify-center">
                      <button
                        onClick={() => setShowInlineCreator(true)}
                        className="px-2 py-1 bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300 rounded-md hover:bg-blue-200 dark:hover:bg-blue-900/50 transition-colors flex items-center gap-1.5 text-sm"
                      >
                        <Plus size={14} />
                        <span>Create Manual Atom</span>
                      </button>
                    </div>
                  ) : (
                    <InlineAtomCreator
                      onSave={handleAddManualAtom}
                      onCancel={() => setShowInlineCreator(false)}
                    />
                  )}
                </div>
              </div>
            ) : (
              <div className="text-center py-8 text-[var(--muted)]">
                <p>No atoms created yet.</p>
                <p className="text-sm mb-4">
                  Extract atoms from content or create manual atoms
                </p>
                {/* Manual Atom Creation Button in Empty State */}
                <div className="flex justify-center">
                  <button
                    onClick={() => setShowInlineCreator(true)}
                    className="px-2 py-1 bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300 rounded-md hover:bg-blue-200 dark:hover:bg-blue-900/50 transition-colors flex items-center gap-1.5 text-sm"
                  >
                    <Plus size={14} />
                    <span>Create Manual Atom</span>
                  </button>
                </div>
                {/* Inline Creator in Empty State */}
                {showInlineCreator && (
                  <div className="mt-4">
                    <InlineAtomCreator
                      onSave={handleAddManualAtom}
                      onCancel={() => setShowInlineCreator(false)}
                    />
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {activeTab === "tags" && (
          <div className="p-4 space-y-4">
            <div className="flex items-center justify-between mb-4">
              <div className="text-sm text-[var(--muted)]">
                {tags.length} tags
              </div>
            </div>

            {/* Add Tag Section */}
            <div className="space-y-3">
              <div className="flex gap-2">
                <input
                  type="text"
                  value={newTag}
                  onChange={(e) => setNewTag(e.target.value)}
                  onKeyPress={handleKeyPress}
                  placeholder="Add a new tag..."
                  className="flex-1 px-3 py-2 text-sm border border-[var(--border)] rounded-lg bg-[var(--background)] text-[var(--foreground)] focus:outline-none focus:ring-2 focus:ring-[var(--primary)] focus:border-transparent"
                />
                <button
                  onClick={handleAddTag}
                  disabled={!newTag.trim() || tags.includes(newTag.trim())}
                  className="px-3 py-2 bg-[var(--primary)] text-white rounded-lg hover:bg-[var(--primary-hover)] disabled:opacity-50 disabled:cursor-not-allowed transition-colors text-sm"
                >
                  Add
                </button>
              </div>
            </div>

            {/* Tags List */}
            {tags.length > 0 ? (
              <div className="space-y-2">
                {tags.map((tag, index) => (
                  <div
                    key={index}
                    className="flex items-center justify-between p-3 bg-[var(--accent)] rounded-lg"
                  >
                    <span className="text-sm text-[var(--foreground)] font-medium">
                      {tag}
                    </span>
                    <button
                      onClick={() => handleRemoveTag(tag)}
                      className="text-[var(--foreground-secondary)] hover:text-red-500 transition-colors p-1"
                    >
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                      </svg>
                    </button>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center py-8 text-[var(--muted)]">
                <p>No tags added yet.</p>
                <p className="text-sm">Add tags to organize your note</p>
              </div>
            )}
          </div>
        )}

        {activeTab === "suggestions" && (
          <div className="min-h-0">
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

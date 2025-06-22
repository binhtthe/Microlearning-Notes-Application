"use client";

import { Menu, Save, FileText } from "lucide-react";

interface CreateNoteHeaderProps {
  documentTitle: string;
  isEditingTitle: boolean;
  onTitleClick: () => void;
  onTitleChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onTitleBlur: () => void;
  onTitleKeyDown: (e: React.KeyboardEvent<HTMLInputElement>) => void;
  onMenuToggle: () => void;
  onSaveNote: () => void;
  onExtractAtoms: () => void;
  onMindmapClick: () => void;
  isSavingNote: boolean;
  isNoteSaved: boolean;
  hasContent: boolean;
  contentChanged: boolean;
  isExtracting: boolean;
  hasExtractedCurrentContent: boolean;
}

export function CreateNoteHeader({
  documentTitle,
  isEditingTitle,
  onTitleClick,
  onTitleChange,
  onTitleBlur,
  onTitleKeyDown,
  onMenuToggle,
  onSaveNote,
  onExtractAtoms,
  onMindmapClick,
  isSavingNote,
  isNoteSaved,
  hasContent,
  contentChanged,
  isExtracting,
  hasExtractedCurrentContent,
}: CreateNoteHeaderProps) {
  return (
    <header className="border-b border-[var(--border)] bg-[var(--card)] sticky top-0 z-50 backdrop-blur-md bg-opacity-95">
      <div className="flex items-center justify-between px-6 py-3">
        {/* Left Section - Brain Icon and Menu */}
        <div className="flex items-center space-x-3">
          <div className="flex items-center space-x-2">
            <div className="w-8 h-8 bg-gradient-to-br from-[var(--primary)] to-[var(--secondary)] rounded-lg flex items-center justify-center">
              <span className="text-lg">🧠</span>
            </div>
            <button
              onClick={onMenuToggle}
              className="p-1 hover:bg-[var(--accent)] rounded-md transition-colors"
            >
              <Menu className="w-5 h-5 text-[var(--muted)]" />
            </button>
          </div>
        </div>

        {/* Center Section - Document Title */}
        <div className="flex-1 flex justify-center">
          <div className="flex items-center">
            {isEditingTitle ? (
              <input
                type="text"
                value={documentTitle}
                onChange={onTitleChange}
                onBlur={onTitleBlur}
                onKeyDown={onTitleKeyDown}
                className="text-center text-[var(--foreground)] bg-transparent border-none outline-none focus:ring-0 text-sm font-medium px-2 py-1 rounded"
                autoFocus
              />
            ) : (
              <button
                onClick={onTitleClick}
                className="text-[var(--foreground)] hover:bg-[var(--accent)] px-2 py-1 rounded text-sm font-medium transition-colors"
              >
                {documentTitle}
              </button>
            )}
          </div>
        </div>

        {/* Right Section - Save and Extract Buttons */}
        <div className="flex items-center space-x-2">
          {/* Save Note Button */}
          <button
            onClick={onSaveNote}
            className={`px-4 py-2.5 rounded-lg text-sm font-medium transition-colors flex items-center space-x-2 text-white ${
              isSavingNote ||
              !hasContent ||
              (!contentChanged && isNoteSaved) ||
              !documentTitle.trim()
                ? "cursor-not-allowed opacity-40"
                : isNoteSaved
                ? "cursor-default"
                : "hover:opacity-90"
            }`}
            style={{
              boxShadow: "var(--shadow-md)",
              backgroundColor: "var(--pink)",
              transition: "all 0.2s ease",
            }}
            onMouseEnter={(e) => {
              if (
                !isNoteSaved &&
                !isSavingNote &&
                hasContent &&
                (contentChanged || !isNoteSaved) &&
                documentTitle.trim()
              ) {
                e.currentTarget.style.backgroundColor = "var(--pink-hover)";
              }
            }}
            onMouseLeave={(e) => {
              if (
                !isNoteSaved &&
                !isSavingNote &&
                hasContent &&
                (contentChanged || !isNoteSaved) &&
                documentTitle.trim()
              ) {
                e.currentTarget.style.backgroundColor = "var(--pink)";
              }
            }}
            disabled={
              isSavingNote ||
              !hasContent ||
              (!contentChanged && isNoteSaved) ||
              !documentTitle.trim()
            }
          >
            {isSavingNote ? (
              <>
                <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                <span>Saving...</span>
              </>
            ) : isNoteSaved ? (
              <>
                <Save className="w-4 h-4" />
                <span>Saved</span>
              </>
            ) : (
              <>
                <Save className="w-4 h-4" />
                <span>Save</span>
              </>
            )}
          </button>

          {/* Extract Atoms Button */}
          <button
            onClick={(e) => {
              console.log("🔥 BUTTON CLICKED - Event:", e);
              onExtractAtoms();
            }}
            className={`px-4 py-2.5 rounded-lg text-sm font-medium transition-colors flex items-center space-x-2 text-white ${
              isExtracting || !hasContent || hasExtractedCurrentContent
                ? "cursor-not-allowed opacity-40"
                : "hover:opacity-90"
            }`}
            style={{
              boxShadow: "var(--shadow-md)",
              backgroundColor: "var(--primary)",
              transition: "all 0.2s ease",
            }}
            onMouseEnter={(e) => {
              if (
                !isExtracting &&
                hasContent &&
                !hasExtractedCurrentContent
              ) {
                e.currentTarget.style.backgroundColor =
                  "var(--primary-hover)";
              }
            }}
            onMouseLeave={(e) => {
              if (
                !isExtracting &&
                hasContent &&
                !hasExtractedCurrentContent
              ) {
                e.currentTarget.style.backgroundColor = "var(--primary)";
              }
            }}
            disabled={
              isExtracting || !hasContent || hasExtractedCurrentContent
            }
          >
            {isExtracting ? (
              <>
                <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                <span>Extracting...</span>
              </>
            ) : (
              <>
                <FileText className="w-4 h-4" />
                <span>Extract Atoms</span>
              </>
            )}
          </button>

          {/* Mindmap Button */}
          <button
            onClick={onMindmapClick}
            className={`px-4 py-2.5 rounded-lg text-sm font-medium transition-colors flex items-center space-x-2 text-white ${
              !hasContent
                ? "cursor-not-allowed opacity-40"
                : "hover:opacity-90"
            }`}
            style={{
              boxShadow: "var(--shadow-md)",
              backgroundColor: "#97c7f4",
              transition: "all 0.2s ease",
            }}
            onMouseEnter={(e) => {
              if (hasContent) {
                e.currentTarget.style.backgroundColor = "#7db1e7";
              }
            }}
            onMouseLeave={(e) => {
              if (hasContent) {
                e.currentTarget.style.backgroundColor = "#97c7f4";
              }
            }}
            disabled={!hasContent}
          >
            <span>🧠</span>
            <span>Mindmap Notes</span>
          </button>
        </div>
      </div>
    </header>
  );
}

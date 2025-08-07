"use client";

import { Menu, FileText, Map, View, Home } from "lucide-react";
import { AutoSaveStatusIndicator } from "./AutoSaveStatusIndicator";
import { AutoSaveStatus } from "@/hooks/useNoteAutoSave";
import Link from "next/link";

interface CreateNoteHeaderProps {
  documentTitle: string;
  isEditingTitle: boolean;
  onTitleClick: () => void;
  onTitleChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onTitleBlur: () => void;
  onTitleKeyDown: (e: React.KeyboardEvent<HTMLInputElement>) => void;
  onMenuToggle: () => void;
  onExtractAtoms: () => void;
  onMindmapClick: () => void;
  onViewMindmap?: () => void;
  hasContent: boolean;
  isExtracting: boolean;
  hasExtractedCurrentContent: boolean;
  hasExistingMindmap?: boolean;
  autoSaveStatus?: AutoSaveStatus;
  isEditMode?: boolean; // New prop to distinguish between create and edit modes
}

export function CreateNoteHeader({
  documentTitle,
  isEditingTitle,
  onTitleClick,
  onTitleChange,
  onTitleBlur,
  onTitleKeyDown,
  onMenuToggle,
  onExtractAtoms,
  onMindmapClick,
  onViewMindmap,
  hasContent,
  isExtracting,
  hasExtractedCurrentContent,
  hasExistingMindmap = false,
  autoSaveStatus = "idle",
}: CreateNoteHeaderProps) {
  return (
    <header className="border-b border-[var(--border)] bg-[var(--card)] sticky top-0 z-50 backdrop-blur-md bg-opacity-95">
      <div className="flex items-center justify-between px-6 py-3">
        {/* Left Section - Home Icon and Menu */}
        <div className="flex items-center space-x-3">
          <div className="flex items-center space-x-2">
            <Link href="/home" className="w-8 h-8 bg-gradient-to-br from-[var(--primary)] to-[var(--secondary)] rounded-lg flex items-center justify-center hover:opacity-80 transition-opacity">
              <Home className="w-4 h-4 text-white" />
            </Link>
            <button
              onClick={onMenuToggle}
              className="p-1 hover:bg-[var(--accent)] rounded-md transition-colors"
            >
              <Menu className="w-5 h-5 text-[var(--muted)]" />
            </button>
          </div>
        </div>

        {/* Center Section - Document Title and Auto-Save Status */}
        <div className="flex-1 flex justify-center">
          <div className="flex flex-col items-center">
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
                  className="hover:bg-[var(--accent)] px-2 py-1 rounded text-sm transition-colors"
                >
                  <span className={documentTitle === "Untitled document" ? "text-black" : "text-[var(--foreground)] font-medium"}>
                    {documentTitle}
                  </span>
                </button>
              )}
            </div>
            {/* Auto-Save Status Indicator */}
            <AutoSaveStatusIndicator
              status={autoSaveStatus}
              size="small"
              className="mt-1"
            />
          </div>
        </div>

        {/* Right Section - Extract and Mindmap Buttons */}
        <div className="flex items-center space-x-2">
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
              if (!isExtracting && hasContent && !hasExtractedCurrentContent) {
                e.currentTarget.style.backgroundColor = "var(--primary-hover)";
              }
            }}
            onMouseLeave={(e) => {
              if (!isExtracting && hasContent && !hasExtractedCurrentContent) {
                e.currentTarget.style.backgroundColor = "var(--primary)";
              }
            }}
            disabled={isExtracting || !hasContent || hasExtractedCurrentContent}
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

          {/* Mindmap Buttons */}
          <div className="flex items-center space-x-2">
            {/* Generate Mindmap Button - Show if no mindmap exists (both create and edit mode) */}
            {!hasExistingMindmap && (
              <button
                onClick={onMindmapClick}
                className={`px-4 py-2.5 rounded-lg text-sm font-medium transition-colors flex items-center space-x-2 text-white ${
                  !hasContent ? "cursor-not-allowed opacity-40" : "hover:opacity-90"
                }`}
                style={{
                  boxShadow: "var(--shadow-md)",
                  backgroundColor: hasContent ? "#4e9af9" : "#97c7f4",
                  transition: "all 0.2s ease",
                }}
                onMouseEnter={(e) => {
                  if (hasContent) {
                    e.currentTarget.style.backgroundColor = "#2563eb";
                  }
                }}
                onMouseLeave={(e) => {
                  if (hasContent) {
                    e.currentTarget.style.backgroundColor = "#4e9af9";
                  }
                }}
                disabled={!hasContent}
              >
                <Map className="w-4 h-4" />
                <span>Generate Mindmap</span>
              </button>
            )}

            {/* View Mindmap Button - Only show if mindmap exists */}
            {hasExistingMindmap && onViewMindmap && (
              <button
                onClick={onViewMindmap}
                className="px-4 py-2.5 rounded-lg text-sm font-medium transition-colors flex items-center space-x-2 text-white hover:opacity-90"
                style={{
                  boxShadow: "var(--shadow-md)",
                  backgroundColor: "#10b981",
                  transition: "all 0.2s ease",
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.backgroundColor = "#059669";
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.backgroundColor = "#10b981";
                }}
              >
                <View className="w-4 h-4" />
                <span>View Mindmap</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}

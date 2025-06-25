"use client";

import {
  Bold,
  Italic,
  Underline,
  Link,
  List,
  ListOrdered,
  Type,
  Upload,
  MicOff,
  Mic,
} from "lucide-react";
import { Editor } from '@tiptap/core';
import { isActive } from "@/utils/editorUtils";
import React, { useRef } from "react";

interface EditorToolbarProps {
  editor: Editor | null;
  wordCount: number;
  isRecording: boolean;
  onFormatting: (format: string) => void;
  onToggleRecording: () => void;
  onImageUpload: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onExport?: () => void;
}

export function EditorToolbar({
  editor,
  wordCount,
  isRecording,
  onFormatting,
  onToggleRecording,
  onImageUpload,
  onExport,
}: EditorToolbarProps) {
  const inputRef = useRef<HTMLInputElement>(null);

  return (
    <div
      className="fixed bottom-0 left-0 right-0 bg-[var(--background)] border-t border-[var(--border)] z-10"
      style={{ width: "66.666667%" }}
    >
      <div className="max-w-2xl mx-auto px-16 py-4">
        <div className="flex items-center justify-between">
          {/* Formatting Tools */}
          <div className="flex items-center space-x-1">
            {/* Bold */}
            <button
              onClick={() => onFormatting("bold")}
              className={`p-2 hover:bg-[var(--accent)] rounded-md transition-colors ${
                isActive(editor, "bold")
                  ? "bg-[var(--primary-light)] text-[var(--primary)]"
                  : "text-[var(--foreground-secondary)]"
              }`}
              title="Bold"
            >
              <Bold
                className={`w-4 h-4 ${
                  isActive(editor, "bold")
                    ? "text-[var(--primary)]"
                    : "text-[var(--foreground-secondary)]"
                }`}
              />
            </button>

            {/* Italic */}
            <button
              onClick={() => onFormatting("italic")}
              className={`p-2 hover:bg-[var(--accent)] rounded-md transition-colors ${
                isActive(editor, "italic")
                  ? "bg-[var(--primary-light)] text-[var(--primary)]"
                  : "text-[var(--foreground-secondary)]"
              }`}
              title="Italic"
            >
              <Italic
                className={`w-4 h-4 ${
                  isActive(editor, "italic")
                    ? "text-[var(--primary)]"
                    : "text-[var(--foreground-secondary)]"
                }`}
              />
            </button>

            {/* Underline */}
            <button
              onClick={() => onFormatting("underline")}
              className={`p-2 hover:bg-[var(--accent)] rounded-md transition-colors ${
                isActive(editor, "underline")
                  ? "bg-[var(--primary-light)] text-[var(--primary)]"
                  : "text-[var(--foreground-secondary)]"
              }`}
              title="Underline"
            >
              <Underline
                className={`w-4 h-4 ${
                  isActive(editor, "underline")
                    ? "text-[var(--primary)]"
                    : "text-[var(--foreground-secondary)]"
                }`}
              />
            </button>

            {/* Separator */}
            <div className="w-px h-6 bg-[var(--border)] mx-2"></div>

            {/* Headings */}
            <button
              onClick={() => onFormatting("h1")}
              className={`px-2 py-1 hover:bg-[var(--accent)] rounded-md transition-colors text-sm font-medium ${
                isActive(editor, "heading", { level: 1 })
                  ? "bg-[var(--primary-light)] text-[var(--primary)]"
                  : "text-[var(--foreground-secondary)]"
              }`}
              title="Heading 1"
            >
              H1
            </button>
            <button
              onClick={() => onFormatting("h2")}
              className={`px-2 py-1 hover:bg-[var(--accent)] rounded-md transition-colors text-sm font-medium ${
                isActive(editor, "heading", { level: 2 })
                  ? "bg-[var(--primary-light)] text-[var(--primary)]"
                  : "text-[var(--foreground-secondary)]"
              }`}
              title="Heading 2"
            >
              H2
            </button>

            {/* Separator */}
            <div className="w-px h-6 bg-[var(--border)] mx-2"></div>

            {/* Link */}
            <button
              onClick={() => onFormatting("link")}
              className="p-2 hover:bg-[var(--accent)] rounded-md transition-colors"
              title="Insert Link"
            >
              <Link className="w-4 h-4 text-[var(--foreground-secondary)]" />
            </button>

            {/* Bullet List */}
            <button
              onClick={() => onFormatting("bulletList")}
              className={`p-2 hover:bg-[var(--accent)] rounded-md transition-colors ${
                isActive(editor, "bulletList")
                  ? "bg-[var(--primary-light)] text-[var(--primary)]"
                  : "text-[var(--foreground-secondary)]"
              }`}
              title="Bullet List"
            >
              <List
                className={`w-4 h-4 ${
                  isActive(editor, "bulletList")
                    ? "text-[var(--primary)]"
                    : "text-[var(--foreground-secondary)]"
                }`}
              />
            </button>

            {/* Numbered List */}
            <button
              onClick={() => onFormatting("numberedList")}
              className={`p-2 hover:bg-[var(--accent)] rounded-md transition-colors ${
                isActive(editor, "orderedList")
                  ? "bg-[var(--primary-light)] text-[var(--primary)]"
                  : "text-[var(--foreground-secondary)]"
              }`}
              title="Numbered List"
            >
              <ListOrdered
                className={`w-4 h-4 ${
                  isActive(editor, "orderedList")
                    ? "text-[var(--primary)]"
                    : "text-[var(--foreground-secondary)]"
                }`}
              />
            </button>

            {/* Separator */}
            <div className="w-px h-6 bg-[var(--border)] mx-2"></div>

            <div className="flex items-center space-x-1">
              {/* Recording Button */}
              <button
                onClick={onToggleRecording}
                className={`p-2 hover:bg-[var(--accent)] rounded-md transition-colors ${
                  isRecording
                    ? "bg-red-100 text-red-600"
                    : "text-[var(--foreground-secondary)]"
                }`}
                title={
                  isRecording ? "Stop Recording" : "Start Recording"
                }
              >
                {isRecording ? (
                  <MicOff className="w-4 h-4" />
                ) : (
                  <Mic className="w-4 h-4" />
                )}
              </button>
              {/* Upload Image Button - simple icon with hidden input */}
              <input
                type="file"
                accept="image/*"
                style={{ display: "none" }}
                id="image-upload"
                ref={inputRef}
                onChange={onImageUpload}
              />
              <button
                type="button"
                onClick={() => inputRef.current?.click()}
                className="p-2 rounded hover:bg-gray-100 transition-colors"
                aria-label="Upload Image"
                title="Upload Image"
              >
                <svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.5">
                  <rect x="3" y="5" width="18" height="14" rx="2" stroke="currentColor" strokeWidth="1.5" fill="none" />
                  <circle cx="8" cy="9" r="1.2" stroke="currentColor" strokeWidth="1.5" fill="none" />
                  <path d="M4 17l4-4 5 5 5-6 2 2" stroke="currentColor" strokeWidth="1.5" fill="none" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </button>
            </div>
            
            {/* Text Style */}
            <button
              onClick={() => onFormatting("textStyle")}
              className="p-2 hover:bg-[var(--accent)] rounded-md transition-colors"
              title="Text Style"
            >
              <Type className="w-4 h-4 text-[var(--foreground-secondary)]" />
            </button>
            {/* Export Button */}
            {onExport && (
              <button
                onClick={onExport}
                className="p-2 hover:bg-[var(--accent)] rounded-md transition-colors"
                title="Export Note"
              >
                <Upload className="w-4 h-4 text-[var(--foreground-secondary)]" />
              </button>
            )}
          </div>

          {/* Word Count */}
          <div className="flex items-center justify-end w-full mt-2">
            <span className="text-sm text-[var(--muted)]">{wordCount} words</span>
          </div>
        </div>
      </div>
    </div>
  );
}

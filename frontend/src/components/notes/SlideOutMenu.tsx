"use client";

import {
  X,
  Home,
  Plus,
  Upload,
  Download,
  Printer,
  Clock,
  Undo,
  Redo,
  Scissors,
  Copy,
  ClipboardPaste,
  MousePointer,
  Settings,
} from "lucide-react";

interface SlideOutMenuProps {
  isOpen: boolean;
  onClose: () => void;
  onImportClick?: () => void;
  onExportClick?: () => void;
  onUndoClick?: () => void;
  onRedoClick?: () => void;
  canUndo?: boolean;
  canRedo?: boolean;
}

export function SlideOutMenu({ isOpen, onClose, onImportClick, onExportClick, onUndoClick, onRedoClick, canUndo, canRedo }: SlideOutMenuProps) {
  if (!isOpen) return null;

  return (
    <>
      {/* Menu Panel */}
      <div className="fixed left-0 top-0 h-screen w-64 bg-[var(--card)] shadow-xl z-50 transform transition-transform duration-300 ease-in-out translate-x-0 border-r border-[var(--border)]"
        style={{ zIndex: 999 }}
      >
        {/* Menu Content */}
        <div className="p-2 space-y-3 overflow-y-auto h-full">
          {/* Close Button */}
          <button
            onClick={onClose}
            className="w-full flex items-center space-x-2 p-2 hover:bg-[var(--accent)] rounded-md transition-colors text-left"
          >
            <X className="w-4 h-4 text-[var(--foreground-secondary)]" />
            <span className="text-sm text-[var(--foreground)]">
              Close
            </span>
          </button>

          {/* MicroNotes Home */}
          <div className="flex items-center space-x-2 p-2 hover:bg-[var(--accent)] rounded-md transition-colors cursor-pointer">
            <Home className="w-4 h-4 text-[var(--foreground-secondary)]" />
            <span className="text-sm text-[var(--foreground)] font-medium">
              MicroNotes Home
            </span>
          </div>

          {/* Document Section */}
          <div>
            <div className="text-xs font-semibold text-[var(--muted)] uppercase tracking-wider mb-2 px-2">
              Document
            </div>
            <div className="space-y-0.5">
              <button className="w-full flex items-center justify-between p-2 hover:bg-[var(--accent)] rounded-md transition-colors text-left">
                <div className="flex items-center space-x-2">
                  <Plus className="w-4 h-4 text-[var(--foreground-secondary)]" />
                  <span className="text-sm text-[var(--foreground)]">
                    New document
                  </span>
                </div>
              </button>

              <button className="w-full flex items-center justify-between p-2 hover:bg-[var(--accent)] rounded-md transition-colors text-left"
                onClick={onImportClick}
              >
                <div className="flex items-center space-x-2">
                  <Upload className="w-4 h-4 text-[var(--foreground-secondary)]" />
                  <span className="text-sm text-[var(--foreground)]">
                    Upload/Import file
                  </span>
                </div>
                <span className="text-xs text-[var(--muted)]">
                  .docx, .odt, .rtf, .txt
                </span>
              </button>

              <button className="w-full flex items-center justify-between p-2 hover:bg-[var(--accent)] rounded-md transition-colors text-left"
                onClick={onExportClick}
              >
                <div className="flex items-center space-x-2">
                  <Download className="w-4 h-4 text-[var(--foreground-secondary)]" />
                  <span className="text-sm text-[var(--foreground)]">
                    Export / Download
                  </span>
                </div>
                <span className="text-xs text-[var(--muted)]">
                  Export as Word, PDF, Google Docs
                </span>
              </button>

              <button className="w-full flex items-center justify-between p-2 hover:bg-[var(--accent)] rounded-md transition-colors text-left">
                <div className="flex items-center space-x-2">
                  <Printer className="w-4 h-4 text-[var(--foreground-secondary)]" />
                  <span className="text-sm text-[var(--foreground)]">
                    Print
                  </span>
                </div>
                <span className="text-xs text-[var(--muted)]">
                  Ctrl+P
                </span>
              </button>

              <button className="w-full flex items-center space-x-2 p-2 hover:bg-[var(--accent)] rounded-md transition-colors text-left">
                <Clock className="w-4 h-4 text-[var(--foreground-secondary)]" />
                <span className="text-sm text-[var(--foreground)]">
                  Version history
                </span>
              </button>
            </div>
          </div>

          {/* Edit Section */}
          <div>
            <div className="text-xs font-semibold text-[var(--muted)] uppercase tracking-wider mb-2 px-2">
              Edit
            </div>
            <div className="space-y-0.5">
              <button className="w-full flex items-center justify-between p-2 hover:bg-[var(--accent)] rounded-md transition-colors text-left"
                onClick={onUndoClick}
                disabled={canUndo === false}
              >
                <div className="flex items-center space-x-2">
                  <Undo className="w-4 h-4 text-[var(--foreground-secondary)]" />
                  <span className="text-sm text-[var(--foreground)]">
                    Undo
                  </span>
                </div>
                <span className="text-xs text-[var(--muted)]">
                  Ctrl+Z
                </span>
              </button>

              <button className="w-full flex items-center justify-between p-2 hover:bg-[var(--accent)] rounded-md transition-colors text-left"
                onClick={onRedoClick}
                disabled={canRedo === false}
                style={canRedo === false ? { opacity: 0.5 } : {}}
              >
                <div className="flex items-center space-x-2">
                  <Redo className="w-4 h-4 text-[var(--foreground-secondary)]" />
                  <span className="text-sm text-[var(--foreground)]">
                    Redo
                  </span>
                </div>
                <span className="text-xs text-[var(--muted)]">
                  Ctrl+Y
                </span>
              </button>

              <button className="w-full flex items-center justify-between p-2 hover:bg-[var(--accent)] rounded-md transition-colors text-left opacity-50">
                <div className="flex items-center space-x-2">
                  <Scissors className="w-4 h-4 text-[var(--foreground-secondary)]" />
                  <span className="text-sm text-[var(--foreground)]">
                    Cut
                  </span>
                </div>
                <span className="text-xs text-[var(--muted)]">
                  Ctrl+X
                </span>
              </button>

              <button className="w-full flex items-center justify-between p-2 hover:bg-[var(--accent)] rounded-md transition-colors text-left opacity-50">
                <div className="flex items-center space-x-2">
                  <Copy className="w-4 h-4 text-[var(--foreground-secondary)]" />
                  <span className="text-sm text-[var(--foreground)]">
                    Copy
                  </span>
                </div>
                <span className="text-xs text-[var(--muted)]">
                  Ctrl+C
                </span>
              </button>

              <button className="w-full flex items-center justify-between p-2 hover:bg-[var(--accent)] rounded-md transition-colors text-left">
                <div className="flex items-center space-x-2">
                  <ClipboardPaste className="w-4 h-4 text-[var(--foreground-secondary)]" />
                  <span className="text-sm text-[var(--foreground)]">
                    Paste
                  </span>
                </div>
                <span className="text-xs text-[var(--muted)]">
                  Ctrl+V
                </span>
              </button>

              <button className="w-full flex items-center justify-between p-2 hover:bg-[var(--accent)] rounded-md transition-colors text-left">
                <div className="flex items-center space-x-2">
                  <MousePointer className="w-4 h-4 text-[var(--foreground-secondary)]" />
                  <span className="text-sm text-[var(--foreground)]">
                    Select all
                  </span>
                </div>
                <span className="text-xs text-[var(--muted)]">
                  Ctrl+A
                </span>
              </button>
            </div>
          </div>

          {/* Editor Settings */}
          <div className="pt-2 border-t border-[var(--border)]">
            <button className="w-full flex items-center space-x-2 p-2 hover:bg-[var(--accent)] rounded-md transition-colors text-left">
              <Settings className="w-4 h-4 text-[var(--foreground-secondary)]" />
              <span className="text-sm text-[var(--foreground)]">
                Editor settings
              </span>
            </button>
          </div>
        </div>
      </div>
    </>
  );
}

"use client";

import { useState, useEffect, useRef } from "react";
import {
  Star,
  Menu,
  Bold,
  Italic,
  Underline,
  Link,
  List,
  ListOrdered,
  Type,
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
  FileText,
  Save,
  Database,
  MicOff,
  Mic,
} from "lucide-react";
import { useEditor, EditorContent } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import LinkExtension from "@tiptap/extension-link";
import UnderlineExtension from "@tiptap/extension-underline";
import Placeholder from "@tiptap/extension-placeholder";
import AtomSuggestionPanel from "@/components/notes/AtomSuggestionPanel";
import AtomCard from "@/components/notes/AtomCard";
import "@/styles/tiptap.css";
import MarkdownIt from "markdown-it";
import { atomService } from "@/services/atomService";
import { UIAtom } from "@/types/atom";
import { getCurrentUserId } from "@/utils/auth";
import { noteService } from "@/services/noteService";
import MindmapModal from "@/components/notes/MindmapModal";
import Image from '@tiptap/extension-image';
import { Editor } from '@tiptap/core';

const md = new MarkdownIt();

function isMarkdown(text: string): boolean {
  const markdownPatterns = [
    /^#{1,6}\s/m, // Headers
    /^\*\s/m, // Bullet lists
    /^\d+\.\s/m, // Numbered lists
    /\*\*.*\*\*/g, // Bold
    /\*.*\*/g, // Italic
    /\[.*\]\(.*\)/g, // Links
    /```[\s\S]*```/g, // Code blocks
    /`.*`/g, // Inline code
    /^>\s/m, // Blockquotes
  ];

  return markdownPatterns.some((pattern) => pattern.test(text));
}

// Đặt ngoài CreateNotePage
const handlePasteAsync = async (
  event: ClipboardEvent,
  editorInstance: Editor | null,
  isMarkdown: (text: string) => boolean,
  md: MarkdownIt
) => {
  const clipboardData = event.clipboardData;
  if (!clipboardData) return;
  // Nếu có ảnh trong clipboard
  const items = clipboardData.items;
  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    if (item.type.indexOf("image") !== -1) {
      const file = item.getAsFile();
      if (file) {
        // Upload ảnh lên backend
        const url = await noteService.uploadImageMultipart(file);
        if (url && editorInstance) {
          editorInstance.commands.insertContent(`<img src='${url}' />`);
          return;
        }
      }
    }
  }
  // Nếu là text markdown thì xử lý như cũ
  const text = clipboardData.getData("text/plain");
  if (text && isMarkdown(text)) {
    const html = md.render(text);
    const view = editorInstance?.view;
    if (view) {
      const tr = view.state.tr.replaceSelectionWith(
        view.state.schema.nodes.paragraph.create(
          {},
          view.state.schema.text(" ")
        )
      );
      view.dispatch(tr);
      setTimeout(() => {
        if (editorInstance) {
          editorInstance.commands.insertContent(html);
        }
      }, 0);
    }
  }
};

export default function CreateNotePage() {
  const [documentTitle, setDocumentTitle] = useState("Untitled document");
  const [isEditingTitle, setIsEditingTitle] = useState(false);
  const [wordCount, setWordCount] = useState(0);
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [activeExtractionTab, setActiveExtractionTab] = useState("atoms");
  const [extractedAtoms, setExtractedAtoms] = useState<UIAtom[]>([]);
  const [isExtracting, setIsExtracting] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isAllSaved, setIsAllSaved] = useState(false);
  const [savedNoteId, setSavedNoteId] = useState<string | undefined>(undefined);
  const [isSavingNote, setIsSavingNote] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [transcript, setTranscript] = useState("");
  const audioContextRef = useRef<AudioContext | null>(null);
  const wsRef = useRef<WebSocket | null>(null);
  const workletNodeRef = useRef<AudioWorkletNode | null>(null);
  const [showMindmapModal, setShowMindmapModal] = useState(false);
  // Custom notification state
  const [notifications, setNotifications] = useState<
    Array<{
      id: string;
      type: "success" | "error" | "info";
      title: string;
      message: string;
      timestamp: number;
    }>
  >([]);

  // Custom notification function
  const showCustomNotification = (
    title: string,
    message: string,
    type: "success" | "error" | "info" = "success"
  ) => {
    const id = Math.random().toString(36).substr(2, 9);
    const notification = {
      id,
      type,
      title,
      message,
      timestamp: Date.now(),
    };

    setNotifications((prev) => [...prev, notification]);

    // Auto remove after 5 seconds
    setTimeout(() => {
      setNotifications((prev) => prev.filter((n) => n.id !== id));
    }, 5000);
  };

  // Remove notification manually
  const removeNotification = (id: string) => {
    setNotifications((prev) => prev.filter((n) => n.id !== id));
  };
  //test

  const startRecording = async () => {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    const audioContext = new AudioContext({ sampleRate: 16000 });
    audioContextRef.current = audioContext;

    await audioContext.audioWorklet.addModule("/audio-processor.js");
    const source = audioContext.createMediaStreamSource(stream);
    const workletNode = new AudioWorkletNode(audioContext, "pcm-processor");
    workletNodeRef.current = workletNode;

    const ws = new WebSocket("wss://api.micro-notes.xyz/ws/transcribe");
    ws.binaryType = "arraybuffer";
    wsRef.current = ws;

    ws.onopen = () => {
      console.log("WebSocket connected");

      // Khi ws đã mở, bắt đầu truyền data
      workletNode.port.onmessage = (event) => {
        if (ws.readyState === WebSocket.OPEN) {
          ws.send(event.data);
        }
      };

      source.connect(workletNode).connect(audioContext.destination);
      setIsRecording(true);
    };

    ws.onmessage = (event) => {
      const message = JSON.parse(event.data);
      console.log("[Transcript]", message);
      if (editor && message.transcript) {
        const updated = transcript + message.transcript + " ";
        setTranscript(updated);
        editor.commands.insertContent(message.transcript + " ");
      }
    };

    ws.onerror = (err) => {
      console.error("WebSocket error:", err);
    };

    ws.onclose = () => {
      console.warn("WebSocket closed");
    };
  };

  const stopRecording = () => {
    if (audioContextRef.current) {
      audioContextRef.current.close();
      audioContextRef.current = null;
    }
    if (wsRef.current) {
      wsRef.current.close();
      wsRef.current = null;
    }
    setIsRecording(false);
  };

  const [isNoteSaved, setIsNoteSaved] = useState(false);
  const [hasContent, setHasContent] = useState(false);
  const [contentChanged, setContentChanged] = useState(false);
  const [hasExtractedCurrentContent, setHasExtractedCurrentContent] =
    useState(false);

  // Initialize Tiptap editor
  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        heading: {
          levels: [1, 2],
        },
      }),
      LinkExtension.configure({
        openOnClick: false,
        HTMLAttributes: {
          class: "text-blue-600 underline cursor-pointer",
        },
      }),
      UnderlineExtension,
      Placeholder.configure({
        placeholder:
          "Type or paste (Ctrl+V) your text here or upload a document.",
      }),
      Image,
    ],
    content: "",
    editorProps: {
      attributes: {
        class:
          "w-full h-[calc(100vh-200px)] px-16 py-12 text-[var(--foreground)] bg-transparent border-none outline-none overflow-auto text-base leading-relaxed prose prose-lg max-w-none focus:outline-none",
        style:
          "font-family: var(--font-geist-sans), system-ui, sans-serif; outline: none;",
      },
      handlePaste: (view, event) => {
        handlePasteAsync(event as ClipboardEvent, editor, isMarkdown, md);
        return false;
      },
    },
    onUpdate: ({ editor }) => {
      // Calculate word count
      const text = editor.getText();
      const words = text
        .trim()
        .split(/\s+/)
        .filter((word) => word.length > 0);
      setWordCount(words.length);

      // Check if there's meaningful content
      const hasContentNow = text.trim().length > 0;
      setHasContent(hasContentNow);

      // Check if content has changed from saved state
      if (
        hasContentNow &&
        (isNoteSaved || isAllSaved || hasExtractedCurrentContent)
      ) {
        setContentChanged(true);
        setIsNoteSaved(false); // Reset note saved state when content changes
        setIsAllSaved(false); // Reset atoms saved state when content changes
        setHasExtractedCurrentContent(false); // Reset extraction state when content changes

        // Clear extracted atoms when content changes significantly
        if (extractedAtoms.length > 0) {
          setExtractedAtoms([]);
        }
      } else if (!hasContentNow) {
        setContentChanged(false);
        setHasExtractedCurrentContent(false); // Reset when no content
        // Clear extracted atoms when no content
        if (extractedAtoms.length > 0) {
          setExtractedAtoms([]);
        }
      }
    },
  });

  const handleMindmapClick = () => {
    if (!savedNoteId) {
      showCustomNotification(
        "Note Not Saved",
        "Please save your note before generating a mindmap.",
        "error"
      );
      return;
    }
    setShowMindmapModal(true);
  };

  // Helper functions to check active formatting states
  const isActive = (name: string, attrs = {}) => {
    return editor?.isActive(name, attrs) ?? false;
  };

  // Cleanup effect for editor
  useEffect(() => {
    return () => {
      if (editor) {
        editor.destroy();
      }
    };
  }, [editor]);

  const handleTitleClick = () => {
    setIsEditingTitle(true);
  };

  const handleTitleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setDocumentTitle(e.target.value);
  };

  const handleTitleBlur = () => {
    setIsEditingTitle(false);
    if (documentTitle.trim() === "") {
      setDocumentTitle("Untitled document");
    }
  };

  const handleTitleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") {
      setIsEditingTitle(false);
      if (documentTitle.trim() === "") {
        setDocumentTitle("Untitled document");
      }
    }
  };

  // Handle Save Note button click
  const handleSaveNote = async () => {
    if (!editor || !hasContent) {
      showCustomNotification(
        "Content Required",
        "Please add some content before saving the note.",
        "error"
      );
      return;
    }

    if (!documentTitle.trim()) {
      showCustomNotification(
        "Title Required",
        "Please add a title before saving the note.",
        "error"
      );
      return;
    }

    setIsSavingNote(true);

    try {
      const noteData = {
        title: documentTitle,
        content: editor.getText(),
        format: "plain",
        tags: [],
        sourceType: "manual",
      };

      const savedNote = await noteService.createNote(noteData);

      if (savedNote) {
        setSavedNoteId(savedNote.id);
        setIsNoteSaved(true);
        setContentChanged(false); // Reset content changed state
        showCustomNotification(
          "Note Saved Successfully!",
          "Your note has been saved to the system.",
          "success"
        );
        console.log("Note saved with ID:", savedNote.id);
      } else {
        showCustomNotification(
          "Save Failed",
          "Unable to save note. Please try again.",
          "error"
        );
      }
    } catch (error) {
      console.error("Error saving note:", error);
      showCustomNotification(
        "System Error",
        "An error occurred while saving the note.",
        "error"
      );
    } finally {
      setIsSavingNote(false);
    }
  };

  const handleFormatting = (format: string) => {
    if (!editor) return;

    // Apply formatting using Tiptap commands
    switch (format) {
      case "bold":
        editor.chain().focus().toggleBold().run();
        break;
      case "italic":
        editor.chain().focus().toggleItalic().run();
        break;
      case "underline":
        editor.chain().focus().toggleUnderline().run();
        break;
      case "h1":
        editor.chain().focus().toggleHeading({ level: 1 }).run();
        break;
      case "h2":
        editor.chain().focus().toggleHeading({ level: 2 }).run();
        break;
      case "link":
        const url = prompt("Enter URL:", "https://");
        if (url) {
          editor.chain().focus().setLink({ href: url }).run();
        }
        break;
      case "bulletList":
        editor.chain().focus().toggleBulletList().run();
        break;
      case "numberedList":
        editor.chain().focus().toggleOrderedList().run();
        break;
      case "textStyle":
        // Font style options could be implemented here
        break;
      default:
        break;
    }
  };

  const toggleMenu = () => {
    setIsMenuOpen(!isMenuOpen);
  };

  // Handle Extract Atoms button click
  const handleExtractAtoms = async () => {
    if (!editor || !hasContent) {
      // Don't extract from empty content
      return;
    }

    setIsExtracting(true);

    try {
      // Get plain text content
      const textContent = editor.getText();

      // Calculate what parameters the backend will use (for logging/debugging)
      const extractionParams = atomService.getExtractionParameters(textContent);
      console.log(
        `Content length: ${textContent.length} chars, will use chunk size: ${extractionParams.chunkSize}, overlap: ${extractionParams.chunkOverlap}`
      );

      // Get user ID and log authentication info
      const userId = getCurrentUserId();
      console.log("🔍 Authentication Info:");
      console.log("  - User ID:", userId);
      console.log("  - Token exists:", !!localStorage.getItem("token"));

      try {
        const extractRequest = {
          userId: userId,
          content: textContent,
          chunkSize: extractionParams.chunkSize,
          chunkOverlap: extractionParams.chunkOverlap,
          noteId: savedNoteId, // Use saved note ID if available, or null if not saved yet
        };

        const extractionResult = await atomService.extractAtoms(extractRequest);
        const apiAtoms = extractionResult.extractedAtoms || [];

        const uiAtoms = atomService.transformAtomsForUI(apiAtoms);
        setExtractedAtoms(uiAtoms);

        // Only display if there are atoms to save
        if (uiAtoms.length > 0) {
          setIsAllSaved(false); // Reset saved state for new extraction
          setHasExtractedCurrentContent(true); // Mark current content as extracted
          showCustomNotification(
            "Atoms Extracted Successfully!",
            `${uiAtoms.length} atoms extracted. Review and save them.`,
            "success"
          );
        } else {
          setHasExtractedCurrentContent(true); // Still mark as extracted even if no atoms found
          showCustomNotification(
            "No Atoms Found",
            "No atoms were extracted from this content.",
            "info"
          );
        }
      } catch (error) {
        console.error("Error extracting atoms:", error);
        showCustomNotification(
          "Extraction Failed",
          "Unable to extract atoms. Please try again.",
          "error"
        );
      } finally {
        setIsExtracting(false);
      }

      // Additional logic for handling the extracted atoms, e.g., displaying them
    } catch (error) {
      console.error("Error extracting atoms:", error);

      // Fallback to mock extraction if API fails
      console.log("Falling back to mock extraction...");
      const textContent = editor.getText();
      const fallbackAtoms = atomService.generateFallbackAtoms(textContent);

      setExtractedAtoms(fallbackAtoms);
      setActiveExtractionTab("atoms");
      setIsAllSaved(false); // Reset saved state when new atoms are extracted
      setHasExtractedCurrentContent(true); // Mark as extracted even for fallback
    }
  };

  // Handlers for atom operations
  const handleEditAtom = async (
    atomId: string,
    updatedAtom: { title: string; content: string; tags: string[] }
  ) => {
    console.log("Edit atom:", atomId, updatedAtom);

    // Update the atom in the local state immediately for better UX
    setExtractedAtoms((atoms) =>
      atoms.map((atom) =>
        atom.id === atomId ? { ...atom, ...updatedAtom } : atom
      )
    );

    // Call API to update atom in backend
    try {
      const success = await atomService.updateAtom(atomId, updatedAtom);
      if (!success) {
        console.error("Failed to update atom on server");
        // Optionally revert the local change or show error message
      }
    } catch (error) {
      console.error("Error updating atom:", error);
      // Optionally revert the local change or show error message
    }
  };

  const handleDeleteAtom = (atomId: string) => () => {
    setExtractedAtoms((atoms) => atoms.filter((atom) => atom.id !== atomId));
  };

  // Save all remaining atoms to database
  const handleSaveAllAtoms = async () => {
    if (extractedAtoms.length === 0) {
      showCustomNotification(
        "No Atoms Available",
        "There are no atoms to save. Please extract atoms first.",
        "error"
      );
      return;
    }

    // Continue with saving atoms directly
    await saveAtomsToDatabase();
  };

  // Actual function to save atoms to database
  const saveAtomsToDatabase = async () => {
    setIsSaving(true);

    try {
      // Get current user ID
      const userId = getCurrentUserId();

      if (!userId) {
        showCustomNotification(
          "Authentication Required",
          "Please log in to save atoms to your knowledge base.",
          "error"
        );
        setIsSaving(false);
        return;
      }

      console.log(
        `Attempting to save ${extractedAtoms.length} atoms for user ${userId}`
      );

      const success = await atomService.saveExtractedAtoms(
        extractedAtoms,
        userId,
        savedNoteId
      );

      if (success) {
        console.log(`Successfully saved ${extractedAtoms.length} atoms`);
        setIsAllSaved(true);
        setContentChanged(false); // Reset content changed state

        showCustomNotification(
          "Knowledge Base Updated!",
          `Successfully saved ${extractedAtoms.length} atoms to your personal library. They're now ready for spaced repetition learning.`,
          "success"
        );

        // Optional: Clear the extracted atoms after saving
        // setExtractedAtoms([]);
      } else {
        showCustomNotification(
          "Save Failed",
          "Unable to save atoms to your knowledge base. Please check your connection and try again.",
          "error"
        );
      }
    } catch (error) {
      console.error("Error saving atoms:", error);
      showCustomNotification(
        "Unexpected Error",
        "An error occurred while saving your atoms. Please try again or contact support.",
        "error"
      );
    } finally {
      setIsSaving(false);
    }
  };

  const handleCreateLink = (atomId: string) => () => {
    console.log("Create link for atom:", atomId);
    // Implementation would handle linking atoms together
  };

  const handleAddToCollection = (atomId: string) => () => {
    console.log("Add to collection:", atomId);
    // Implementation would add atom to a collection
  };

  // Handlers for AI suggestions
  const handleAcceptSuggestion = (suggestion: unknown) => {
    console.log("Accept suggestion:", suggestion);
    // Implementation would apply the suggestion
  };

  const handleRejectSuggestion = (suggestionId: string) => {
    console.log("Reject suggestion:", suggestionId);
    // Implementation would reject and possibly learn from the rejection
  };

  // Handler for image upload and extract text
  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const userId = getCurrentUserId?.() || "anonymous";
    showCustomNotification("Extracting Text", "Processing image...", "info");
    const extractedText = await noteService.extractTextFromImage(file, userId, documentTitle || "Note from image");
    if (extractedText) {
      editor?.commands.setContent(extractedText);
      showCustomNotification("Extracted Text", "Text extracted from image and loaded into editor.", "success");
    } else {
      showCustomNotification("Extraction Failed", "Could not extract text from image.", "error");
    }
  };

  return (
    <div className="min-h-screen bg-[var(--background)] text-[var(--foreground)] flex">
      {/* Custom Notifications */}
      <div className="fixed top-4 right-4 z-[60] space-y-2 max-w-md w-full">
        {notifications.map((notification) => (
          <div
            key={notification.id}
            className={`transform transition-all duration-500 translate-x-0 bg-white rounded-xl shadow-xl border-l-4 ${
              notification.type === "success"
                ? "border-green-500"
                : notification.type === "error"
                ? "border-red-500"
                : "border-blue-500"
            } backdrop-blur-md bg-opacity-95`}
            style={{
              boxShadow:
                "0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 10px 10px -5px rgba(0, 0, 0, 0.04)",
            }}
          >
            <div className="p-4">
              <div className="flex items-start">
                <div className="flex-shrink-0">
                  <div
                    className={`w-8 h-8 rounded-full flex items-center justify-center ${
                      notification.type === "success"
                        ? "bg-green-100"
                        : notification.type === "error"
                        ? "bg-red-100"
                        : "bg-blue-100"
                    }`}
                  >
                    {notification.type === "success" && (
                      <svg
                        className="w-5 h-5 text-green-600"
                        fill="currentColor"
                        viewBox="0 0 20 20"
                      >
                        <path
                          fillRule="evenodd"
                          d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z"
                          clipRule="evenodd"
                        ></path>
                      </svg>
                    )}
                    {notification.type === "error" && (
                      <svg
                        className="w-5 h-5 text-red-600"
                        fill="currentColor"
                        viewBox="0 0 20 20"
                      >
                        <path
                          fillRule="evenodd"
                          d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z"
                          clipRule="evenodd"
                        ></path>
                      </svg>
                    )}
                    {notification.type === "info" && (
                      <svg
                        className="w-5 h-5 text-blue-600"
                        fill="currentColor"
                        viewBox="0 0 20 20"
                      >
                        <path
                          fillRule="evenodd"
                          d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a1 1 0 000 2v3a1 1 0 001 1h1a1 1 0 100-2v-3a1 1 0 00-1-1H9z"
                          clipRule="evenodd"
                        ></path>
                      </svg>
                    )}
                  </div>
                </div>
                <div className="ml-3 flex-1">
                  <h3 className="text-sm font-semibold text-gray-900 mb-1">
                    {notification.title}
                  </h3>
                  <p className="text-sm text-gray-600 leading-relaxed">
                    {notification.message}
                  </p>
                </div>
                <div className="ml-4 flex-shrink-0">
                  <button
                    onClick={() => removeNotification(notification.id)}
                    className="inline-flex text-gray-400 hover:text-gray-600 focus:outline-none transition-colors p-1 rounded-md hover:bg-gray-100"
                  >
                    <svg
                      className="w-4 h-4"
                      fill="currentColor"
                      viewBox="0 0 20 20"
                    >
                      <path
                        fillRule="evenodd"
                        d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z"
                        clipRule="evenodd"
                      ></path>
                    </svg>
                  </button>
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>
      {/* Left Side - Main Content with Header */}
      <div className="flex-1 flex flex-col">
        {/* Header Section - Only spans the left side */}
        <header className="border-b border-[var(--border)] bg-[var(--card)] sticky top-0 z-50 backdrop-blur-md bg-opacity-95">
          <div className="flex items-center justify-between px-6 py-3">
            {/* Left Section - Brain Icon and Menu */}
            <div className="flex items-center space-x-3">
              {/* Brain Icon */}
              <div className="flex items-center space-x-2">
                <div className="w-8 h-8 bg-gradient-to-br from-[var(--primary)] to-[var(--secondary)] rounded-lg flex items-center justify-center">
                  <span className="text-lg">🧠</span>
                </div>
                <button
                  onClick={toggleMenu}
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
                    onChange={handleTitleChange}
                    onBlur={handleTitleBlur}
                    onKeyDown={handleTitleKeyDown}
                    className="text-center text-[var(--foreground)] bg-transparent border-none outline-none focus:ring-0 text-sm font-medium px-2 py-1 rounded"
                    autoFocus
                  />
                ) : (
                  <button
                    onClick={handleTitleClick}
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
                onClick={handleSaveNote}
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
                  backgroundColor: "var(--pink)", // LuÃ´n giá»¯ mÃ u há»“ng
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
                  handleExtractAtoms();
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
              <button
                onClick={handleMindmapClick}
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
                    e.currentTarget.style.backgroundColor = "#7db1e7"; // hover màu tối hơn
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

        {/* Slide-out Menu */}
        {isMenuOpen && (
          <>
            {/* Menu Panel */}
            <div className="fixed left-0 top-0 h-screen w-64 bg-[var(--card)] shadow-xl z-50 transform transition-transform duration-300 ease-in-out translate-x-0 border-r border-[var(--border)]">
              {/* Menu Content */}
              <div className="p-2 space-y-3 overflow-y-auto h-full">
                {/* Close Button */}
                <button
                  onClick={toggleMenu}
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

                    <button className="w-full flex items-center justify-between p-2 hover:bg-[var(--accent)] rounded-md transition-colors text-left">
                      <div className="flex items-center space-x-2">
                        <Upload className="w-4 h-4 text-[var(--foreground-secondary)]" />
                        <span className="text-sm text-[var(--foreground)]">
                          Upload file
                        </span>
                      </div>
                      <span className="text-xs text-[var(--muted)]">
                        .docx, .odt, .rtf, .txt
                      </span>
                    </button>

                    <button className="w-full flex items-center justify-between p-2 hover:bg-[var(--accent)] rounded-md transition-colors text-left">
                      <div className="flex items-center space-x-2">
                        <Download className="w-4 h-4 text-[var(--foreground-secondary)]" />
                        <span className="text-sm text-[var(--foreground)]">
                          Download
                        </span>
                      </div>
                      <span className="text-xs text-[var(--muted)]">
                        as .docx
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
                    <button className="w-full flex items-center justify-between p-2 hover:bg-[var(--accent)] rounded-md transition-colors text-left">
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

                    <button className="w-full flex items-center justify-between p-2 hover:bg-[var(--accent)] rounded-md transition-colors text-left opacity-50">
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
        )}

        {/* Main Content Area */}
        <main className="flex-1 flex justify-center">
          <div className="w-full">
            {/* Note Editor Container */}
            <div className="min-h-[calc(100vh-73px)] relative">
              {/* Note Content Area */}
              <div className="relative">
                <EditorContent editor={editor} className="tiptap-editor" />
              </div>

              {/* Bottom Toolbar */}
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
                        onClick={() => handleFormatting("bold")}
                        className={`p-2 hover:bg-[var(--accent)] rounded-md transition-colors ${
                          isActive("bold")
                            ? "bg-[var(--primary-light)] text-[var(--primary)]"
                            : "text-[var(--foreground-secondary)]"
                        }`}
                        title="Bold"
                      >
                        <Bold
                          className={`w-4 h-4 ${
                            isActive("bold")
                              ? "text-[var(--primary)]"
                              : "text-[var(--foreground-secondary)]"
                          }`}
                        />
                      </button>

                      {/* Italic */}
                      <button
                        onClick={() => handleFormatting("italic")}
                        className={`p-2 hover:bg-[var(--accent)] rounded-md transition-colors ${
                          isActive("italic")
                            ? "bg-[var(--primary-light)] text-[var(--primary)]"
                            : "text-[var(--foreground-secondary)]"
                        }`}
                        title="Italic"
                      >
                        <Italic
                          className={`w-4 h-4 ${
                            isActive("italic")
                              ? "text-[var(--primary)]"
                              : "text-[var(--foreground-secondary)]"
                          }`}
                        />
                      </button>

                      {/* Underline */}
                      <button
                        onClick={() => handleFormatting("underline")}
                        className={`p-2 hover:bg-[var(--accent)] rounded-md transition-colors ${
                          isActive("underline")
                            ? "bg-[var(--primary-light)] text-[var(--primary)]"
                            : "text-[var(--foreground-secondary)]"
                        }`}
                        title="Underline"
                      >
                        <Underline
                          className={`w-4 h-4 ${
                            isActive("underline")
                              ? "text-[var(--primary)]"
                              : "text-[var(--foreground-secondary)]"
                          }`}
                        />
                      </button>

                      {/* Separator */}
                      <div className="w-px h-6 bg-[var(--border)] mx-2"></div>

                      {/* Headings */}
                      <button
                        onClick={() => handleFormatting("h1")}
                        className={`px-2 py-1 hover:bg-[var(--accent)] rounded-md transition-colors text-sm font-medium ${
                          isActive("heading", { level: 1 })
                            ? "bg-[var(--primary-light)] text-[var(--primary)]"
                            : "text-[var(--foreground-secondary)]"
                        }`}
                        title="Heading 1"
                      >
                        H1
                      </button>
                      <button
                        onClick={() => handleFormatting("h2")}
                        className={`px-2 py-1 hover:bg-[var(--accent)] rounded-md transition-colors text-sm font-medium ${
                          isActive("heading", { level: 2 })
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
                        onClick={() => handleFormatting("link")}
                        className="p-2 hover:bg-[var(--accent)] rounded-md transition-colors"
                        title="Insert Link"
                      >
                        <Link className="w-4 h-4 text-[var(--foreground-secondary)]" />
                      </button>

                      {/* Bullet List */}
                      <button
                        onClick={() => handleFormatting("bulletList")}
                        className={`p-2 hover:bg-[var(--accent)] rounded-md transition-colors ${
                          isActive("bulletList")
                            ? "bg-[var(--primary-light)] text-[var(--primary)]"
                            : "text-[var(--foreground-secondary)]"
                        }`}
                        title="Bullet List"
                      >
                        <List
                          className={`w-4 h-4 ${
                            isActive("bulletList")
                              ? "text-[var(--primary)]"
                              : "text-[var(--foreground-secondary)]"
                          }`}
                        />
                      </button>

                      {/* Numbered List */}
                      <button
                        onClick={() => handleFormatting("numberedList")}
                        className={`p-2 hover:bg-[var(--accent)] rounded-md transition-colors ${
                          isActive("orderedList")
                            ? "bg-[var(--primary-light)] text-[var(--primary)]"
                            : "text-[var(--foreground-secondary)]"
                        }`}
                        title="Numbered List"
                      >
                        <ListOrdered
                          className={`w-4 h-4 ${
                            isActive("orderedList")
                              ? "text-[var(--primary)]"
                              : "text-[var(--foreground-secondary)]"
                          }`}
                        />
                      </button>

                      {/* Separator */}
                      <div className="w-px h-6 bg-[var(--border)] mx-2"></div>

                      <div className="flex items-center space-x-1">
                        {/* Existing buttons here */}
                        <button
                          onClick={isRecording ? stopRecording : startRecording}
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
                        {/* Upload Image Button */}
                        <input
                          type="file"
                          accept="image/*"
                          style={{ display: "none" }}
                          id="image-upload"
                          onChange={handleImageUpload}
                        />
                        <label htmlFor="image-upload" className="p-2 rounded-full hover:bg-blue-100 transition-colors cursor-pointer" title="Upload Image">
                          <Upload className="w-5 h-5 text-blue-600" />
                        </label>
                      </div>
                      {/* Text Style */}
                      <button
                        onClick={() => handleFormatting("textStyle")}
                        className="p-2 hover:bg-[var(--accent)] rounded-md transition-colors"
                        title="Text Style"
                      >
                        <Type className="w-4 h-4 text-[var(--foreground-secondary)]" />
                      </button>
                    </div>

                    {/* Word Count + Upload Image */}
                    <div className="flex items-center justify-end w-full mt-2">
                      <span className="text-sm text-[var(--muted)]">{wordCount} words</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
            {showMindmapModal && savedNoteId && (
              <MindmapModal
                noteId={savedNoteId}
                title={documentTitle}
                content={editor?.getText() || ""}
                mode="create"
                onClose={() => setShowMindmapModal(false)}
              />
            )}
          </div>
        </main>
      </div>

      {/* Extraction Sidebar - Right Side - Full Height */}
      <aside className="w-1/3 border-l border-[var(--border)] bg-[var(--card)] h-screen overflow-hidden relative flex flex-col border border-[var(--border)] shadow-md">
        {/* Tab Navigation */}
        <div
          className="flex border-b border-[var(--border)] flex-shrink-0 border border-[var(--border)] rounded-t-md"
          style={{ marginTop: "calc(var(--spacing) * 3)" }}
        >
          <button
            onClick={() => setActiveExtractionTab("atoms")}
            className={`flex-1 px-4 py-2.5 text-sm font-medium transition-colors border-r border-[var(--border)] flex items-center justify-center gap-2 ${
              activeExtractionTab === "atoms"
                ? "text-[var(--primary)] border-b-2 border-[var(--primary)] bg-[var(--primary-light)]"
                : "text-[var(--foreground-secondary)] hover:text-[var(--foreground)]"
            }`}
          >
            <FileText className="w-4 h-4" />
            Extracted Atoms
          </button>
          <button
            onClick={() => setActiveExtractionTab("suggestions")}
            className={`flex-1 px-4 py-2.5 text-sm font-medium transition-colors flex items-center justify-center gap-2 ${
              activeExtractionTab === "suggestions"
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
          {activeExtractionTab === "atoms" && (
            <div className="p-4 space-y-4 h-full">
              <div className="flex items-center justify-between mb-4">
                <div className="text-sm text-[var(--muted)]">
                  {extractedAtoms.length} atoms extracted
                </div>

                {/* Save All Button */}
                {extractedAtoms.length > 0 && (
                  <button
                    onClick={handleSaveAllAtoms}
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

              {/* Status Messages - Removed success notification */}
              {/* {extractionSuccess && (
                <div className="bg-green-50 border border-green-200 text-green-800 px-3 py-2 rounded-md text-sm mb-4">
                  {extractionSuccess}
                </div>
              )} */}

              {extractedAtoms.length > 0 ? (
                <div className="space-y-4">
                  {extractedAtoms.map((atom) => (
                    <AtomCard
                      key={atom.id}
                      atom={atom}
                      onEdit={handleEditAtom}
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

          {activeExtractionTab === "suggestions" && (
            <div className="h-full">
              <AtomSuggestionPanel
                atoms={extractedAtoms}
                currentNote={editor?.getHTML() || ""}
                onAcceptSuggestion={handleAcceptSuggestion}
                onRejectSuggestion={handleRejectSuggestion}
              />
            </div>
          )}
        </div>
      </aside>
    </div>
  );
}

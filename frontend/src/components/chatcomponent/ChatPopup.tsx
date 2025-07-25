// components/ChatWidget/ChatPopup.tsx - FULL VERSION với PAUSE support
"use client";

import React, { useState, useEffect, useRef, useCallback } from "react";
import {
  Bot,
  MessageSquare,
  Brain,
  X,
  MoreVertical, // 3 dots menu for sidebar toggle
  Sparkles,
  Plus,
} from "lucide-react";
import { useAuth } from "@/app/chatAI/hooks/useAuth";
import { useChat } from "@/app/chatAI/hooks/useChat";
import { ChatMessages } from "@/app/chatAI/components/chat/ChatMessages";
import { ChatInput } from "@/app/chatAI/components/chat/ChatInput";
import {
  ChatSession,
  PersonalizedSuggestion,
  SmartSuggestion,
} from "@/app/chatAI/types/chat.types";

interface ChatPopupProps {
  isOpen: boolean;
  onClose: () => void;
  buttonPosition?: { x: number; y: number };
}

const ChatPopup: React.FC<ChatPopupProps> = ({
  isOpen,
  onClose,
  buttonPosition = { x: 0, y: 0 },
}) => {
  const { userId } = useAuth();
  const [input, setInput] = useState("");
  const [showSidebar, setShowSidebar] = useState(false); // Keep default false

  // Popup position và size states
  const [popupPosition, setPopupPosition] = useState({ x: 0, y: 0 });
  const [popupSize, setPopupSize] = useState({ width: 520, height: 700 }); // Default smaller width

  // Dragging states
  const [isDragging, setIsDragging] = useState(false);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });

  // Resizing states
  const [isResizing, setIsResizing] = useState(false);
  const [resizeDirection, setResizeDirection] = useState<string>("");
  const [resizeStart, setResizeStart] = useState({
    x: 0,
    y: 0,
    width: 0,
    height: 0,
    posX: 0,
    posY: 0,
  });
  const popupRef = useRef<HTMLDivElement>(null);
  const messagesRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLDivElement>(null);

  const {
    currentChatId,
    messages,
    chatSessions,
    isLoading,
    waitingForApproval,
    memoryContext,
    chatMode,
    setChatMode,
    startNewChat,
    loadChatSessions,
    loadChatHistory,
    deleteChat,
    handleSend,
    handlePersonalizedSuggestion,
    pauseCurrentRequest, // ✅ NEW: Get pause function
    actionLoading, // ✅ NEW: Add action loading state
    handleSmartSuggestion,
  } = useChat(userId);

  // Initialize chat when popup opens for first time
  useEffect(() => {
    if (isOpen && userId && !currentChatId) {
      const loadInitialData = async () => {
        await loadChatSessions();
        startNewChat();
      };
      loadInitialData();
    }
  }, [isOpen, userId, currentChatId, startNewChat, loadChatSessions]);

  // Reset sidebar when popup closes and adjust size
  useEffect(() => {
    if (!isOpen) {
      setShowSidebar(false);
    } else {
      // Adjust size when sidebar toggles
      const newWidth = showSidebar ? 900 : 520;
      setPopupSize((prev) => ({ ...prev, width: newWidth }));
    }
  }, [isOpen, showSidebar]);

  // Load saved popup position and size
  useEffect(() => {
    if (isOpen) {
      const savedPosition = localStorage.getItem("chatPopupPosition");
      const savedSize = localStorage.getItem("chatPopupSize");

      if (savedPosition) {
        try {
          setPopupPosition(JSON.parse(savedPosition));
        } catch {
          setPopupPosition({ x: 0, y: 0 });
        }
      }

      if (savedSize) {
        try {
          const size = JSON.parse(savedSize);
          // Ensure minimum size based on sidebar state
          const minWidth = showSidebar ? 800 : 400;
          setPopupSize({
            width: Math.max(size.width, minWidth),
            height: Math.max(size.height, 500),
          });
        } catch {
          setPopupSize({ width: showSidebar ? 900 : 520, height: 700 });
        }
      }
    }
  }, [isOpen, showSidebar]);

  // Save popup position and size
  useEffect(() => {
    if (isOpen && (popupPosition.x !== 0 || popupPosition.y !== 0)) {
      localStorage.setItem("chatPopupPosition", JSON.stringify(popupPosition));
    }
  }, [popupPosition, isOpen]);

  useEffect(() => {
    if (isOpen) {
      localStorage.setItem("chatPopupSize", JSON.stringify(popupSize));
    }
  }, [popupSize, isOpen]);

  // Check if target is in non-draggable area
  const isInNonDraggableArea = useCallback(
    (target: EventTarget | null): boolean => {
      if (!target || !(target instanceof Element)) return false;

      // ✅ Nếu là vùng resize thì không được kéo
      if (target.classList.contains("resize-handle")) return true;

      // ✅ Nếu là vùng chat chứa nội dung (văn bản đã gửi)
      const isMessageContent = target.closest("[data-message-content]");
      if (isMessageContent) return true;

      // ✅ Nếu là input, textarea, button, a, contenteditable...
      const isInteractiveElement = target.closest(
        "button, a, input, textarea, select, [contenteditable], [role='button']"
      );
      if (isInteractiveElement) return true;

      // ✅ Nếu nằm trong sidebar interactive (nút New Chat, lịch sử chat)
      if (target.closest(".sidebar-interactive")) return true;

      // ✅ Nếu nằm trong vùng ChatInput
      const inputArea = inputRef.current;
      if (inputArea && inputArea.contains(target)) return true;

      return false;
    },
    []
  );

  // Handle mouse move for both dragging and resizing
  const handleMouseMove = useCallback(
    (e: MouseEvent) => {
      if (isDragging) {
        const newX = e.clientX - dragStart.x;
        const newY = e.clientY - dragStart.y;

        // Boundary constraints for dragging
        const padding = 10;
        const maxX = window.innerWidth - popupSize.width - padding;
        const maxY = window.innerHeight - popupSize.height - padding;
        const minX = padding;
        const minY = padding;

        const constrainedX = Math.min(Math.max(newX, minX), maxX);
        const constrainedY = Math.min(Math.max(newY, minY), maxY);

        setPopupPosition({ x: constrainedX, y: constrainedY });
      } else if (isResizing) {
        const deltaX = e.clientX - resizeStart.x;
        const deltaY = e.clientY - resizeStart.y;

        let newWidth = resizeStart.width;
        let newHeight = resizeStart.height;
        let newX = resizeStart.posX;
        let newY = resizeStart.posY;

        // Determine minimum width based on sidebar state
        const minWidth = showSidebar ? 800 : 400;
        const minHeight = 500;

        // Apply resize based on direction
        if (resizeDirection.includes("e")) {
          // East (right)
          newWidth = Math.max(minWidth, resizeStart.width + deltaX);
        }
        if (resizeDirection.includes("w")) {
          // West (left)
          const widthChange = resizeStart.width - deltaX;
          if (widthChange >= minWidth) {
            newWidth = widthChange;
            newX = resizeStart.posX + deltaX;
          }
        }
        if (resizeDirection.includes("s")) {
          // South (bottom)
          newHeight = Math.max(minHeight, resizeStart.height + deltaY);
        }
        if (resizeDirection.includes("n")) {
          // North (top)
          const heightChange = resizeStart.height - deltaY;
          if (heightChange >= minHeight) {
            newHeight = heightChange;
            newY = resizeStart.posY + deltaY;
          }
        }

        // Constrain to viewport
        const maxWidth = window.innerWidth - newX - 10;
        const maxHeight = window.innerHeight - newY - 10;

        newWidth = Math.min(newWidth, maxWidth);
        newHeight = Math.min(newHeight, maxHeight);

        setPopupSize({ width: newWidth, height: newHeight });
        setPopupPosition({ x: newX, y: newY });
      }
    },
    [
      isDragging,
      isResizing,
      dragStart,
      resizeStart,
      resizeDirection,
      popupSize,
      showSidebar,
    ]
  );

  const handleMouseUp = useCallback(() => {
    setIsDragging(false);
    setIsResizing(false);
    setResizeDirection("");
    document.body.style.cursor = "";
  }, []);

  // Enhanced popup drag handler
  const handleMouseDown = useCallback(
    (e: React.MouseEvent) => {
      // Check if we should allow dragging from this target
      if (isInNonDraggableArea(e.target)) {
        return;
      }

      setIsDragging(true);
      const rect = popupRef.current?.getBoundingClientRect();
      if (rect) {
        setDragStart({
          x: e.clientX - rect.left,
          y: e.clientY - rect.top,
        });
      }
    },
    [isInNonDraggableArea]
  );

  // Handle resize start
  const handleResizeStart = (direction: string) => (e: React.MouseEvent) => {
    e.stopPropagation();
    setIsResizing(true);
    setResizeDirection(direction);

    const rect = popupRef.current?.getBoundingClientRect();
    if (rect) {
      setResizeStart({
        x: e.clientX,
        y: e.clientY,
        width: popupSize.width,
        height: popupSize.height,
        posX: popupPosition.x,
        posY: popupPosition.y,
      });
    }

    // Set appropriate cursor
    document.body.style.cursor = getCursorForDirection(direction);
  };

  // Get cursor style for resize direction
  const getCursorForDirection = (direction: string) => {
    switch (direction) {
      case "n":
      case "s":
        return "ns-resize";
      case "e":
      case "w":
        return "ew-resize";
      case "ne":
      case "sw":
        return "nesw-resize";
      case "nw":
      case "se":
        return "nw-resize";
      default:
        return "default";
    }
  };

  // Add global mouse events for dragging and resizing
  useEffect(() => {
    if (isDragging || isResizing) {
      document.addEventListener("mousemove", handleMouseMove);
      document.addEventListener("mouseup", handleMouseUp);
      const popupNode = popupRef.current;
      if (popupNode) {
        popupNode.style.userSelect = "none";
      }

      return () => {
        document.removeEventListener("mousemove", handleMouseMove);
        document.removeEventListener("mouseup", handleMouseUp);
        if (popupNode) {
          popupNode.style.userSelect = "";
        }
      };
    }
  }, [isDragging, isResizing, handleMouseMove, handleMouseUp]);

  // ✅ ENHANCED: Handle send message (no manual input clearing needed)
  const onSend = async () => {
    if (!input.trim()) return;

    await handleSend(input);
    // ✅ Input will be cleared automatically in ChatInput component
  };

  // ✅ NEW: Handle pause/stop
  const onPause = () => {
    pauseCurrentRequest();
  };

  // ✅ NEW: Handle smart suggestion click
  const onSmartSuggestion = (suggestion: SmartSuggestion) => {
    console.log("ChatPopup: Smart suggestion clicked:", suggestion.action);
    handleSmartSuggestion(suggestion);
  };

  // Handle delete chat
  const handleDeleteClick = (chatId: string, event: React.MouseEvent) => {
    event.stopPropagation();
    deleteChat(chatId);
  };

  // Handle personalized suggestion click
  const onPersonalizedSuggestion = (suggestion: PersonalizedSuggestion) => {
    const queryText = handlePersonalizedSuggestion(suggestion);
    setInput(queryText);
  };

  if (!isOpen) return null;

  // Calculate popup position
  const getPopupPosition = () => {
    // If dragged, use dragged position
    if (popupPosition.x !== 0 || popupPosition.y !== 0) {
      return {
        left: popupPosition.x,
        top: popupPosition.y,
      };
    }

    // Default position relative to button
    const viewportWidth = window.innerWidth;
    const viewportHeight = window.innerHeight;

    let bottom = 90;
    let right = 16;

    if (buttonPosition.x !== 0 || buttonPosition.y !== 0) {
      const buttonX = viewportWidth - 16 + buttonPosition.x;
      const buttonY = viewportHeight - 16 + buttonPosition.y;

      if (buttonX < popupSize.width + 20) {
        right = 20;
      } else {
        right = viewportWidth - buttonX + 20;
      }

      if (buttonY < popupSize.height + 20) {
        bottom = 20;
      } else {
        bottom = buttonY + 20;
      }
    }

    return { bottom, right };
  };

  const finalPosition = getPopupPosition();

  // Get unique sessions for sidebar
  const getUniqueChatSessions = (sessions: ChatSession[]): ChatSession[] => {
    const uniqueSessions = new Map<string, ChatSession>();
    sessions.forEach((session) => {
      if (
        !uniqueSessions.has(session.chatId) ||
        new Date(session.createdAt) >
          new Date(uniqueSessions.get(session.chatId)!.createdAt)
      ) {
        uniqueSessions.set(session.chatId, session);
      }
    });
    return Array.from(uniqueSessions.values()).sort(
      (a, b) =>
        new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  };

  const uniqueSessions = getUniqueChatSessions(chatSessions);

  return (
    <div
      ref={popupRef}
      className={`fixed bg-white border border-slate-200 rounded-2xl shadow-2xl z-40 flex overflow-hidden transition-all duration-300 ${
        isDragging || isResizing ? "shadow-2xl" : ""
      }`}
      style={{
        width: `${popupSize.width}px`,
        height: `${popupSize.height}px`,
        ...(finalPosition.left !== undefined
          ? { left: `${finalPosition.left}px`, top: `${finalPosition.top}px` }
          : {
              bottom: `${finalPosition.bottom}px`,
              right: `${finalPosition.right}px`,
            }),
        cursor: isDragging ? "grabbing" : "default",
        background: "linear-gradient(135deg, #f1f5f9 0%, #e2e8f0 100%)",
        padding: "3px",
        minWidth: showSidebar ? "800px" : "400px",
        minHeight: "500px",
      }}
      onMouseDown={handleMouseDown}
    >
      {/* Resize Handles */}
      {/* Corner handles */}
      <div
        className="resize-handle absolute -top-1 -left-1 w-3 h-3 cursor-nw-resize z-50"
        onMouseDown={handleResizeStart("nw")}
        style={{ background: "transparent" }}
      />
      <div
        className="resize-handle absolute -top-1 -right-1 w-3 h-3 cursor-ne-resize z-50"
        onMouseDown={handleResizeStart("ne")}
        style={{ background: "transparent" }}
      />
      <div
        className="resize-handle absolute -bottom-1 -left-1 w-3 h-3 cursor-sw-resize z-50"
        onMouseDown={handleResizeStart("sw")}
        style={{ background: "transparent" }}
      />
      <div
        className="resize-handle absolute -bottom-1 -right-1 w-3 h-3 cursor-se-resize z-50"
        onMouseDown={handleResizeStart("se")}
        style={{ background: "transparent" }}
      />

      {/* Edge handles */}
      <div
        className="resize-handle absolute -top-1 left-3 right-3 h-2 cursor-n-resize z-50"
        onMouseDown={handleResizeStart("n")}
        style={{ background: "transparent" }}
      />
      <div
        className="resize-handle absolute -bottom-1 left-3 right-3 h-2 cursor-s-resize z-50"
        onMouseDown={handleResizeStart("s")}
        style={{ background: "transparent" }}
      />
      <div
        className="resize-handle absolute -left-1 top-3 bottom-3 w-2 cursor-w-resize z-50"
        onMouseDown={handleResizeStart("w")}
        style={{ background: "transparent" }}
      />
      <div
        className="resize-handle absolute -right-1 top-3 bottom-3 w-2 cursor-e-resize z-50"
        onMouseDown={handleResizeStart("e")}
        style={{ background: "transparent" }}
      />

      {/* Main Container */}
      <div className="flex w-full h-full bg-white rounded-xl overflow-hidden shadow-xl">
        {/* Sidebar - Only show when showSidebar is true */}
        {showSidebar && (
          <div className="w-80 bg-slate-50 border-r border-slate-200 flex flex-col animate-slide-in sidebar-interactive">
            {/* Sidebar Header */}
            <div className="p-4 border-b border-slate-200">
              <div className="flex items-center gap-3 mb-4">
                <div className="w-8 h-8 bg-gradient-to-br from-blue-600 to-purple-600 rounded-lg flex items-center justify-center">
                  <Bot size={18} className="text-white" />
                </div>
                <span className="font-semibold text-slate-800">
                  MicroNote AI
                </span>
              </div>

              <button
                onClick={startNewChat}
                className="w-full flex items-center justify-center gap-2 bg-gradient-to-r from-slate-400 to-slate-500 text-white px-4 py-3 rounded-xl font-medium hover:bg-gradient-to-r hover:from-blue-600 hover:to-blue-600 transition-all duration-200"
              >
                <Plus size={16} />
                New Conversation
              </button>
            </div>

            {/* Chat History */}
            <div className="flex-1 p-4 overflow-y-auto">
              <h3 className="text-sm font-semibold text-slate-700 mb-3 flex items-center gap-2">
                <MessageSquare size={16} />
                Chat History
              </h3>

              {uniqueSessions.length === 0 ? (
                <div className="text-center py-8">
                  <div className="w-12 h-12 mx-auto mb-3 bg-slate-100 rounded-xl flex items-center justify-center">
                    <MessageSquare size={20} className="text-slate-400" />
                  </div>
                  <p className="text-sm text-slate-500">No conversations yet</p>
                </div>
              ) : (
                <div className="space-y-2">
                  {uniqueSessions.map((session: ChatSession) => (
                    <div
                      key={session.chatId}
                      className={`group relative rounded-xl transition-all duration-200 cursor-pointer ${
                        currentChatId === session.chatId
                          ? "bg-blue-50 border border-blue-200"
                          : "bg-white border border-slate-200 hover:bg-slate-50"
                      }`}
                      onClick={() => loadChatHistory(session.chatId)}
                    >
                      <div className="p-3 m-2">
                        <div className="text-sm font-medium text-slate-800 truncate mb-1">
                          {session.userMessage || "New conversation"}
                        </div>
                      </div>

                      <button
                        onClick={(e) => handleDeleteClick(session.chatId, e)}
                        className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 p-1 hover:bg-red-50 rounded text-slate-400 hover:text-red-500 transition-all"
                      >
                        <X size={12} />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Stats */}
            {memoryContext && (
              <div className="p-4 border-t border-slate-200">
                <div className="bg-blue-50 border border-blue-200 rounded-xl p-3">
                  <div className="flex items-center gap-2 text-blue-700">
                    <Brain size={16} />
                    <span className="text-sm font-medium">
                      Memory Active: {memoryContext.context_notes_count} notes
                    </span>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Main Chat Area */}
        <div className="flex-1 flex flex-col">
          {/* Header - Always draggable */}
          <div
            className={`flex items-center justify-between p-4 border-b border-slate-200 bg-gradient-to-r from-slate-50 to-blue-50 ${
              isDragging ? "cursor-grabbing" : "cursor-grab"
            }`}
          >
            <div className="flex items-center gap-3">
              {/* 3 Dots Menu Button */}
              <button
                onClick={() => setShowSidebar(!showSidebar)}
                className="p-2 hover:bg-slate-200 rounded-lg transition-colors"
                onMouseDown={(e) => e.stopPropagation()}
                title="Toggle chat history"
              >
                <MoreVertical size={18} className="text-slate-600" />
              </button>

              <div className="flex items-center gap-2">
                <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse"></div>
                <h3 className="font-semibold text-slate-800 select-none">
                  MicroNote AI
                </h3>

                {memoryContext && memoryContext.context_notes_count > 0 && (
                  <div className="flex items-center gap-1 px-2 py-1 bg-purple-100 text-purple-700 rounded-full text-xs">
                    <Sparkles size={12} />
                    {memoryContext.context_notes_count} notes
                  </div>
                )}
              </div>
            </div>

            <button
              onClick={onClose}
              className="p-2 text-slate-500 hover:text-slate-700 hover:bg-slate-200 rounded-lg transition-colors"
              onMouseDown={(e) => e.stopPropagation()}
            >
              <X size={18} />
            </button>
          </div>

          {/* Messages Area - Allow dragging from empty areas */}
          <div
            ref={messagesRef}
            className="flex-1 overflow-y-auto bg-slate-50 select-text"
          >
            <ChatMessages
              messages={messages}
              memoryContext={memoryContext}
              showMemoryPanel={false}
              setShowMemoryPanel={() => {}}
              onPersonalizedSuggestion={onPersonalizedSuggestion}
              isLoading={isLoading}
              waitingForApproval={waitingForApproval}
              actionLoading={actionLoading}
              onSmartSuggestion={onSmartSuggestion}
            />
          </div>

          {/* Input Area - Enhanced with pause support */}
          <div ref={inputRef} className="border-t border-slate-200 bg-white">
            <ChatInput
              input={input}
              setInput={setInput}
              onSend={onSend}
              onPause={onPause} // ✅ NEW: Pass pause function
              isLoading={isLoading}
              waitingForApproval={waitingForApproval}
              currentChatId={currentChatId}
              memoryContext={memoryContext}
              showMemoryPanel={false}
              setShowMemoryPanel={() => {}}
              chatMode={chatMode}
              setChatMode={setChatMode}
            />
          </div>
        </div>
      </div>
      {/* ✅ NEW: Action Status Indicator for Popup */}
      {actionLoading.isLoading && (
        <div className="absolute bottom-20 right-4 z-50">
          <div className="bg-gradient-to-r from-blue-600 to-purple-600 text-white px-3 py-2 rounded-lg shadow-lg flex items-center gap-2 animate-pulse text-sm">
            <div className="w-3 h-3 border border-white border-t-transparent rounded-full animate-spin"></div>
            <span className="font-medium">
              {actionLoading.action === "create_note" && "📝 Creating..."}
              {actionLoading.action === "extract_atoms" && "🧩 Extracting..."}
              {actionLoading.action === "show_details" && "📖 Analyzing..."}
            </span>
          </div>
        </div>
      )}
      {/* Custom Animation Styles */}
      <style jsx>{`
        @keyframes slide-in {
          from {
            transform: translateX(-100%);
            opacity: 0;
          }
          to {
            transform: translateX(0);
            opacity: 1;
          }
        }
        .animate-slide-in {
          animation: slide-in 0.3s ease-out forwards;
        }
      `}</style>
    </div>
  );
};

export default ChatPopup;

// components/ChatWidget/ChatWidget.tsx - ENHANCED: Auto-close on page navigation
'use client'

import React, { useEffect, useState } from 'react'
import { usePathname } from 'next/navigation'
import { isChatAllowedOnPage } from '@/utils/chatWidgetConfig'
import { useChatWidget } from './hooks/useChatWidget'
import { useAuth } from '@/app/chatAI/hooks/useAuth'
import { useChat } from '@/app/chatAI/hooks/useChat'
import FloatingButton from './FloatingButton'
import ChatPopup from './ChatPopup'

const ChatWidget: React.FC = () => {
  const pathname = usePathname()
  const isAllowed = isChatAllowedOnPage(pathname)
  const { userId } = useAuth()
  
  const {
    isOpen,
    position,
    toggleOpen,
    close,
    updatePosition
  } = useChatWidget()

  // Chat state for smart indicators
  const {
    memoryContext,
    messages,
    currentChatId
  } = useChat(userId)

  // Local state for enhanced features
  const [hasUnreadMessages, setHasUnreadMessages] = useState(false)
  const [lastMessageCount, setLastMessageCount] = useState(0)
  const [previousPathname, setPreviousPathname] = useState(pathname)

  // Auto-close popup when navigating to different page
  useEffect(() => {
    if (previousPathname !== pathname) {
      // Only close if popup is currently open
      if (isOpen) {
        close()
      }
      setPreviousPathname(pathname)
    }
  }, [pathname, previousPathname, isOpen, close])

  // Track unread messages when popup is closed
  useEffect(() => {
    if (!isOpen && messages.length > lastMessageCount && lastMessageCount > 0) {
      setHasUnreadMessages(true)
    }
  }, [messages.length, lastMessageCount, isOpen])

  // Update message count when popup opens
  useEffect(() => {
    if (isOpen) {
      setHasUnreadMessages(false)
      setLastMessageCount(messages.length)
    }
  }, [isOpen, messages.length])

  // Reset unread when chat changes
  useEffect(() => {
    setHasUnreadMessages(false)
    setLastMessageCount(messages.length)
  }, [currentChatId, messages.length])

  // Don't render if not allowed on this page
  if (!isAllowed) {
    return null
  }

  // Don't render if user not authenticated
  if (!userId) {
    return null
  }

  // Calculate button position
  const buttonStyle = {
    position: 'fixed' as const,
    bottom: `${16 - position.y}px`,
    right: `${16 - position.x}px`,
    zIndex: 9999
  }

  // Check if memory is active
  const isMemoryActive = Boolean(
    memoryContext && 
    (memoryContext.context_notes_count > 0 || 
     memoryContext.personalized_suggestions.length > 0 ||
     memoryContext.user_insights.length > 0)
  )

  return (
    <>
      {/* Floating Button - Enhanced with smart indicators */}
      {!isOpen && (
        <div style={buttonStyle}>
          <FloatingButton
            onClick={toggleOpen}
            isOpen={false}
            position={{ x: 0, y: 0 }}
            onDrag={updatePosition}
            hasUnreadMessages={hasUnreadMessages}
            memoryActive={isMemoryActive}
          />
        </div>
      )}

      {/* Chat Popup */}
      <ChatPopup
        isOpen={isOpen}
        onClose={close}
        buttonPosition={position}
      />

      {/* Global styles for smooth animations */}
      <style jsx global>{`
        @keyframes pulse {
          0%, 100% {
            opacity: 1;
          }
          50% {
            opacity: 0.5;
          }
        }

        @keyframes bounce-in {
          0% {
            transform: scale(0.3);
            opacity: 0;
          }
          50% {
            transform: scale(1.05);
          }
          70% {
            transform: scale(0.9);
          }
          100% {
            transform: scale(1);
            opacity: 1;
          }
        }

        @keyframes slide-up {
          from {
            transform: translateY(100%);
            opacity: 0;
          }
          to {
            transform: translateY(0);
            opacity: 1;
          }
        }

        @keyframes fade-in {
          from {
            opacity: 0;
          }
          to {
            opacity: 1;
          }
        }

        /* Smooth transitions for chat widget */
        .chat-widget-enter {
          animation: bounce-in 0.5s ease-out;
        }

        .chat-popup-enter {
          animation: slide-up 0.3s ease-out;
        }

        /* Prevent scrollbar from affecting layout */
        .chat-widget-container {
          scrollbar-width: thin;
          scrollbar-color: rgba(156, 163, 175, 0.5) transparent;
        }

        .chat-widget-container::-webkit-scrollbar {
          width: 6px;
        }

        .chat-widget-container::-webkit-scrollbar-track {
          background: transparent;
        }

        .chat-widget-container::-webkit-scrollbar-thumb {
          background-color: rgba(156, 163, 175, 0.5);
          border-radius: 3px;
        }

        .chat-widget-container::-webkit-scrollbar-thumb:hover {
          background-color: rgba(156, 163, 175, 0.7);
        }

        /* Custom focus styles */
        .chat-widget-button:focus {
          outline: none;
          box-shadow: 0 0 0 3px rgba(59, 130, 246, 0.5);
        }

        /* Accessibility improvements */
        @media (prefers-reduced-motion: reduce) {
          .chat-widget-enter,
          .chat-popup-enter {
            animation: none;
          }
          
          * {
            animation-duration: 0.01ms !important;
            animation-iteration-count: 1 !important;
            transition-duration: 0.01ms !important;
          }
        }

        /* High contrast mode support */
        @media (prefers-contrast: high) {
          .chat-widget-container {
            border: 2px solid;
          }
        }
      `}</style>
    </>
  )
}

export default ChatWidget
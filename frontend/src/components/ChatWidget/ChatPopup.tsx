// components/ChatWidget/ChatPopup.tsx
'use client'

import React, { useState, useEffect, useRef, useCallback } from 'react'
import { useAuth } from '@/app/chatAI/hooks/useAuth'
import { useChat } from '@/app/chatAI/hooks/useChat'
import { ChatMessages } from '@/app/chatAI/components/chat/ChatMessages'
import { ChatInput } from '@/app/chatAI/components/chat/ChatInput'

interface ChatPopupProps {
  isOpen: boolean
  onClose: () => void
  buttonPosition?: { x: number; y: number }
}

const ChatPopup: React.FC<ChatPopupProps> = ({ 
  isOpen, 
  onClose, 
  buttonPosition = { x: 0, y: 0 } 
}) => {
  const { userId } = useAuth()
  const [input, setInput] = useState('')
  
  // Popup dragging states
  const [popupPosition, setPopupPosition] = useState({ x: 0, y: 0 })
  const [isDragging, setIsDragging] = useState(false)
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 })
  const popupRef = useRef<HTMLDivElement>(null)

  const {
    currentChatId,
    messages,
    isLoading,
    waitingForApproval,
    memoryContext,
    chatMode,
    setChatMode,
    startNewChat,
    handleSend,
    handleQuickReply,
    handlePersonalizedSuggestion,
  } = useChat(userId)

  // Initialize chat when popup opens for first time
  useEffect(() => {
    if (isOpen && userId && !currentChatId) {
      startNewChat()
    }
  }, [isOpen, userId, currentChatId, startNewChat])

  // Load saved popup position
  useEffect(() => {
    if (isOpen) {
      const savedPosition = localStorage.getItem('chatPopupPosition')
      if (savedPosition) {
        try {
          setPopupPosition(JSON.parse(savedPosition))
        } catch {
          setPopupPosition({ x: 0, y: 0 })
        }
      }
    }
  }, [isOpen])

  // Save popup position
  useEffect(() => {
    if (isOpen && (popupPosition.x !== 0 || popupPosition.y !== 0)) {
      localStorage.setItem('chatPopupPosition', JSON.stringify(popupPosition))
    }
  }, [popupPosition, isOpen])

  // Memoize mouse event handlers
  const handleMouseMove = useCallback((e: MouseEvent) => {
    if (!isDragging) return

    const newX = e.clientX - dragStart.x
    const newY = e.clientY - dragStart.y

    // Boundary constraints - Updated for w-[500px]
    const popupWidth = 700 // w-[500px]
    const popupHeight = 800
    const padding = 10

    const maxX = window.innerWidth - popupWidth - padding
    const maxY = window.innerHeight - popupHeight - padding
    const minX = padding
    const minY = padding

    const constrainedX = Math.min(Math.max(newX, minX), maxX)
    const constrainedY = Math.min(Math.max(newY, minY), maxY)

    setPopupPosition({ x: constrainedX, y: constrainedY })
  }, [isDragging, dragStart])

  const handleMouseUp = useCallback(() => {
    setIsDragging(false)
  }, [])

  // Handle popup drag
  const handleMouseDown = (e: React.MouseEvent) => {
    setIsDragging(true)
    const rect = popupRef.current?.getBoundingClientRect()
    if (rect) {
      setDragStart({
        x: e.clientX - rect.left,
        y: e.clientY - rect.top
      })
    }
    e.preventDefault()
  }

  // Add global mouse events for dragging
  useEffect(() => {
    if (isDragging) {
      document.addEventListener('mousemove', handleMouseMove)
      document.addEventListener('mouseup', handleMouseUp)
      document.body.style.userSelect = 'none'
      
      return () => {
        document.removeEventListener('mousemove', handleMouseMove)
        document.removeEventListener('mouseup', handleMouseUp)
        document.body.style.userSelect = ''
      }
    }
  }, [isDragging, handleMouseMove, handleMouseUp])

  // Handle send message
  const onSend = async () => {
    if (!input.trim()) return
    
    await handleSend(input)
    setInput('')
  }

  if (!isOpen) return null

  // Calculate popup position
  const getPopupPosition = () => {
    // If dragged, use dragged position
    if (popupPosition.x !== 0 || popupPosition.y !== 0) {
      return {
        left: popupPosition.x,
        top: popupPosition.y
      }
    }

    // Default position relative to button
    const viewportWidth = window.innerWidth
    const viewportHeight = window.innerHeight
    const popupWidth = 700 // Updated to match w-[500px]
    const popupHeight = 800
    
    let bottom = 90
    let right = 16
    
    if (buttonPosition.x !== 0 || buttonPosition.y !== 0) {
      const buttonX = viewportWidth - 16 + buttonPosition.x
      const buttonY = viewportHeight - 16 + buttonPosition.y
      
      if (buttonX < popupWidth + 20) {
        right = 20
      } else {
        right = viewportWidth - buttonX + 20
      }
      
      if (buttonY < popupHeight + 20) {
        bottom = 20
      } else {
        bottom = buttonY + 20
      }
    }
    
    return { bottom, right }
  }

  const finalPosition = getPopupPosition()

  return (
    <div 
      ref={popupRef}
      className={`fixed w-[700px] h-[800px] bg-white border border-gray-200 rounded-xl shadow-xl z-40 flex flex-col ${
        isDragging ? 'shadow-2xl' : ''
      }`}
      style={{
        ...(finalPosition.left !== undefined ? 
          { left: `${finalPosition.left}px`, top: `${finalPosition.top}px` } :
          { bottom: `${finalPosition.bottom}px`, right: `${finalPosition.right}px` }
        ),
        cursor: isDragging ? 'grabbing' : 'default'
      }}
    >
      {/* Header - Draggable */}
      <div 
        className={`flex-shrink-0 p-3 border-b border-gray-200 flex justify-between items-center bg-gradient-to-r from-blue-50 to-purple-50 rounded-t-xl ${
          isDragging ? 'cursor-grabbing' : 'cursor-grab'
        }`}
        onMouseDown={handleMouseDown}
      >
        <div className="flex items-center gap-2">
          <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse"></div>
          <h3 className="font-semibold text-gray-800 text-sm select-none">MicroNote AI</h3>
          {memoryContext && memoryContext.context_notes_count > 0 && (
            <span className="text-xs bg-purple-100 text-purple-700 px-2 py-0.5 rounded-full select-none">
              {memoryContext.context_notes_count} notes
            </span>
          )}
          {isDragging && (
            <span className="text-xs text-gray-500 select-none"></span>
          )}
        </div>
        <button 
          onClick={onClose}
          className="text-gray-500 hover:text-gray-700 hover:bg-gray-200 rounded-full p-1 transition-colors"
          onMouseDown={(e) => e.stopPropagation()}
        >
          ✕
        </button>
      </div>
      
      {/* Messages Area - Scrollable */}
      <div className="flex-1 overflow-y-auto overflow-x-hidden">
        <ChatMessages
          messages={messages}
          memoryContext={memoryContext}
          showMemoryPanel={false}
          setShowMemoryPanel={() => {}}
          onPersonalizedSuggestion={handlePersonalizedSuggestion}
          onQuickReply={handleQuickReply}
          isLoading={isLoading}
          waitingForApproval={waitingForApproval}
        />
      </div>
      
      {/* Input Area - Fixed */}
      <div className="flex-shrink-0 border-t border-gray-200 rounded-b-xl overflow-hidden">
        <ChatInput
          input={input}
          setInput={setInput}
          onSend={onSend}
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
  )
}

export default ChatPopup
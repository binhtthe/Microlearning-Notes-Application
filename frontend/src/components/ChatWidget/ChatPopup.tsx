// components/ChatWidget/ChatPopup.tsx
'use client'

import React, { useState, useEffect } from 'react'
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

  // Handle send message
  const onSend = async () => {
    if (!input.trim()) return
    
    await handleSend(input)
    setInput('')
  }

  if (!isOpen) return null

  // Calculate popup position (same as before)
  const getPopupPosition = () => {
    const viewportWidth = window.innerWidth
    const viewportHeight = window.innerHeight
    const popupWidth = 384
    const popupHeight = 600
    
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

  const popupPosition = getPopupPosition()

  return (
    // components/ChatWidget/ChatPopup.tsx - Update messages area
<div 
  className="fixed w-96 h-[600px] bg-white border border-gray-200 rounded-xl shadow-xl z-40 flex flex-col"
  style={{
    bottom: `${popupPosition.bottom}px`,
    right: `${popupPosition.right}px`,
  }}
>
  {/* Header - Fixed */}
  <div className="flex-shrink-0 p-3 border-b border-gray-200 flex justify-between items-center bg-gradient-to-r from-blue-50 to-purple-50 rounded-t-xl">
    <div className="flex items-center gap-2">
      <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse"></div>
      <h3 className="font-semibold text-gray-800 text-sm">MicroNote AI</h3>
      {memoryContext && memoryContext.context_notes_count > 0 && (
        <span className="text-xs bg-purple-100 text-purple-700 px-2 py-0.5 rounded-full">
          {memoryContext.context_notes_count} notes
        </span>
      )}
    </div>
    <button 
      onClick={onClose}
      className="text-gray-500 hover:text-gray-700 hover:bg-gray-200 rounded-full p-1 transition-colors"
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
  <div className="flex-shrink-0 border-t border-gray-200">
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
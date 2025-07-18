// components/ChatWidget/ChatWidget.tsx
'use client'

import React from 'react'
import { usePathname } from 'next/navigation'
import { isChatAllowedOnPage } from '@/utils/chatWidgetConfig'
import { useChatWidget } from './hooks/useChatWidget'
import FloatingButton from './FloatingButton'
import ChatPopup from './ChatPopup'

const ChatWidget: React.FC = () => {
  const pathname = usePathname()
  const isAllowed = isChatAllowedOnPage(pathname)
  
  const {
    isOpen,
    position,
    toggleOpen,
    close,
    updatePosition
  } = useChatWidget()
  
  if (!isAllowed) {
    return null
  }

  // Calculate absolute position
  const buttonStyle = {
    position: 'fixed' as const,
    bottom: `${16 - position.y}px`,
    right: `${16 - position.x}px`,
    zIndex: 9999
  }

  return (
    <>
      {/* Floating Button - Absolute positioned */}
      <div style={buttonStyle}>
        <FloatingButton
          onClick={toggleOpen}
          isOpen={isOpen}
          position={{ x: 0, y: 0 }} // Reset since we handle positioning in parent
          onDrag={updatePosition}
        />
      </div>

      {/* Chat Popup */}
      <ChatPopup
        isOpen={isOpen}
        onClose={close}
        buttonPosition={position}
      />
    </>
  )
}

export default ChatWidget
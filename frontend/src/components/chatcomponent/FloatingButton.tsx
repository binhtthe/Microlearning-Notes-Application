// components/ChatWidget/FloatingButton.tsx - ENHANCED DESIGN (FIXED)
'use client'

import React, { useState, useRef, useEffect, useCallback } from 'react'
import { Bot, Sparkles, Zap } from 'lucide-react'

interface FloatingButtonProps {
  onClick: () => void
  isOpen: boolean
  position: { x: number; y: number }
  onDrag: (position: { x: number; y: number }) => void
  hasUnreadMessages?: boolean
  memoryActive?: boolean
}

const FloatingButton: React.FC<FloatingButtonProps> = ({ 
  onClick, 
  isOpen,
  onDrag,
  hasUnreadMessages = false,
  memoryActive = false
}) => {
  const [isDragging, setIsDragging] = useState(false)
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 })
  const [hasMovedWhileDragging, setHasMovedWhileDragging] = useState(false)
  const [isHovered, setIsHovered] = useState(false)
  const buttonRef = useRef<HTMLButtonElement>(null)

  const handleMouseMove = useCallback((e: MouseEvent) => {
    if (!isDragging) return

    setHasMovedWhileDragging(true)
    
    // Calculate new position relative to viewport
    const newX = e.clientX - dragStart.x
    const newY = e.clientY - dragStart.y

    // More flexible boundary constraints
    const buttonSize = 64 // Enhanced size
    const padding = 16
    
    const maxX = window.innerWidth - buttonSize - padding
    const maxY = window.innerHeight - buttonSize - padding
    const minX = padding
    const minY = padding

    const constrainedX = Math.min(Math.max(newX, minX), maxX)
    const constrainedY = Math.min(Math.max(newY, minY), maxY)

    // Convert to relative position from bottom-right
    const relativeX = constrainedX - (window.innerWidth - 80)
    const relativeY = constrainedY - (window.innerHeight - 80)

    onDrag({ x: relativeX, y: relativeY })
  }, [isDragging, dragStart, onDrag])

  const handleMouseUp = useCallback(() => {
    setIsDragging(false)
  }, [])

  const handleMouseDown = (e: React.MouseEvent) => {
    setIsDragging(true)
    setHasMovedWhileDragging(false)
    
    // Get current button position
    const buttonRect = buttonRef.current?.getBoundingClientRect()
    if (buttonRect) {
      setDragStart({
        x: e.clientX - buttonRect.left,
        y: e.clientY - buttonRect.top
      })
    }
    e.preventDefault()
    e.stopPropagation()
  }

  const handleClick = (e: React.MouseEvent) => {
    e.stopPropagation()
    // Only trigger onClick if user didn't drag
    if (!hasMovedWhileDragging) {
      onClick()
    }
    setHasMovedWhileDragging(false)
  }

  // Add global mouse event listeners
  useEffect(() => {
    if (isDragging) {
      document.addEventListener('mousemove', handleMouseMove)
      document.addEventListener('mouseup', handleMouseUp)
      
      // Prevent text selection while dragging
      document.body.style.userSelect = 'none'
      document.body.style.webkitUserSelect = 'none'
      
      return () => {
        document.removeEventListener('mousemove', handleMouseMove)
        document.removeEventListener('mouseup', handleMouseUp)
        document.body.style.userSelect = ''
        document.body.style.webkitUserSelect = ''
      }
    }
  }, [isDragging, handleMouseMove, handleMouseUp])

  return (
    <div className="relative">
      <button
        ref={buttonRef}
        onMouseDown={handleMouseDown}
        onClick={handleClick}
        onMouseEnter={() => setIsHovered(true)}
        onMouseLeave={() => setIsHovered(false)}
        className={`
          relative w-16 h-16 rounded-2xl shadow-lg transition-all duration-300 
          flex items-center justify-center text-white select-none touch-none
          transform-gpu will-change-transform
          ${isDragging 
            ? 'scale-110 shadow-2xl cursor-grabbing bg-gradient-to-br from-blue-700 to-purple-700' 
            : isHovered
            ? 'scale-105 shadow-xl cursor-grab bg-gradient-to-br from-blue-600 to-purple-600'
            : 'cursor-grab bg-gradient-to-br from-blue-500 to-purple-500 hover:from-blue-600 hover:to-purple-600'
          }
        `}
        style={{
          userSelect: 'none',
          WebkitUserSelect: 'none',
          touchAction: 'none'
        }}
      >
        {/* Background Animation */}
        <div className={`
          absolute inset-0 rounded-2xl opacity-20 transition-opacity duration-300
          ${memoryActive ? 'bg-gradient-to-br from-purple-400 to-pink-400 animate-pulse' : ''}
        `}></div>

        {/* Main Icon */}
        <div className="relative z-10">
          {isOpen ? (
            <div className="transform rotate-90 transition-transform duration-200">
              <Bot size={28} />
            </div>
          ) : (
            <Bot size={28} className="drop-shadow-sm" />
          )}
        </div>

        {/* Memory Active Indicator */}
        {memoryActive && !isOpen && (
          <div className="absolute -top-1 -right-1 w-5 h-5 bg-gradient-to-br from-purple-500 to-pink-500 rounded-full border-2 border-white shadow-lg flex items-center justify-center">
            <Sparkles size={10} className="text-white" />
          </div>
        )}

        {/* Unread Messages Badge */}
        {hasUnreadMessages && !isOpen && (
          <div className="absolute -top-1 -left-1 w-5 h-5 bg-red-500 rounded-full border-2 border-white shadow-lg flex items-center justify-center">
            <div className="w-2 h-2 bg-white rounded-full animate-pulse"></div>
          </div>
        )}

        {/* Drag Indicator */}
        {isDragging && (
          <div className="absolute -bottom-8 left-1/2 transform -translate-x-1/2 px-3 py-1 bg-slate-800 text-white text-xs rounded-md whitespace-nowrap">
            Drag to move
          </div>
        )}

        {/* Ripple Effect on Hover */}
        {isHovered && !isDragging && (
          <div className="absolute inset-0 rounded-2xl bg-white opacity-10 animate-ping"></div>
        )}
      </button>

      {/* Memory Status Hint (when hovered and memory active) */}
      {isHovered && !isDragging && !isOpen && memoryActive && (
        <div className="absolute bottom-full right-full mr-4 mb-2">
          <div className="px-3 py-2 bg-purple-600 text-white text-xs rounded-lg shadow-lg whitespace-nowrap flex items-center gap-2 animate-slide-in">
            <Zap size={12} />
            AI Memory Active
          </div>
        </div>
      )}

      <style jsx>{`
        @keyframes slide-in {
          from {
            opacity: 0;
            transform: translateX(10px);
          }
          to {
            opacity: 1;
            transform: translateX(0);
          }
        }
        .animate-slide-in {
          animation: slide-in 0.3s ease-out forwards;
        }
      `}</style>
    </div>
  )
}

export default FloatingButton
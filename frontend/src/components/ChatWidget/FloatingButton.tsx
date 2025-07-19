// components/ChatWidget/FloatingButton.tsx
'use client'

import React, { useState, useRef, useEffect } from 'react'

interface FloatingButtonProps {
  onClick: () => void
  isOpen: boolean
  position: { x: number; y: number }
  onDrag: (position: { x: number; y: number }) => void
}

const FloatingButton: React.FC<FloatingButtonProps> = ({ 
  onClick, 
  isOpen, 
  onDrag
}) => {
  const [isDragging, setIsDragging] = useState(false)
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 })
  const [hasMovedWhileDragging, setHasMovedWhileDragging] = useState(false)
  const buttonRef = useRef<HTMLButtonElement>(null)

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

  const handleMouseMove = (e: MouseEvent) => {
    if (!isDragging) return

    setHasMovedWhileDragging(true)
    
    // Calculate new position relative to viewport
    const newX = e.clientX - dragStart.x
    const newY = e.clientY - dragStart.y

    // More flexible boundary constraints
    const buttonSize = 56 // 14 * 4 = 56px (w-14 h-14)
    const padding = 10
    
    const maxX = window.innerWidth - buttonSize - padding
    const maxY = window.innerHeight - buttonSize - padding
    const minX = padding
    const minY = padding

    const constrainedX = Math.min(Math.max(newX, minX), maxX)
    const constrainedY = Math.min(Math.max(newY, minY), maxY)

    // Convert to relative position from bottom-right
    const relativeX = constrainedX - (window.innerWidth - 80) // 80 = 56 + 24 (original right position)
    const relativeY = constrainedY - (window.innerHeight - 80) // 80 = 56 + 24 (original bottom position)

    onDrag({ x: relativeX, y: relativeY })
  }

  const handleMouseUp = () => {
    setIsDragging(false)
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
  }, [isDragging, dragStart])

  return (
    <button
      ref={buttonRef}
      onMouseDown={handleMouseDown}
      onClick={handleClick}
      className={`
        w-14 h-14 bg-blue-500 hover:bg-blue-600 text-white rounded-full 
        shadow-lg transition-all duration-200 flex items-center justify-center 
        text-xl select-none touch-none
        ${isDragging ? 'scale-110 shadow-2xl cursor-grabbing bg-blue-600' : 'cursor-grab hover:scale-105'}
      `}
      style={{
        userSelect: 'none',
        WebkitUserSelect: 'none',
        touchAction: 'none'
      }}
    >
      {isOpen ? '✕' : '🤖'}
    </button>
  )
}

export default FloatingButton
// components/ChatWidget/hooks/useChatWidget.ts - Update
'use client'

import { useState, useEffect } from 'react'

export const useChatWidget = () => {
  const [isOpen, setIsOpen] = useState(false)
  const [position, setPosition] = useState({ x: 0, y: 0 })
  const [isDragging, setIsDragging] = useState(false)
  const [input, setInput] = useState('') // 👈 Add input state

  // Load saved position from localStorage
  useEffect(() => {
    const savedPosition = localStorage.getItem('chatWidgetPosition')
    if (savedPosition) {
      try {
        const parsed = JSON.parse(savedPosition)
        setPosition(parsed)
      } catch (error) {
        console.error('Error parsing saved position:', error)
      }
    }
  }, [])

  // Save position to localStorage
  useEffect(() => {
    if (position.x !== 0 || position.y !== 0) {
      localStorage.setItem('chatWidgetPosition', JSON.stringify(position))
    }
  }, [position])

  const toggleOpen = () => setIsOpen(!isOpen)
  const close = () => setIsOpen(false)
  const open = () => setIsOpen(true)

  const updatePosition = (newPosition: { x: number; y: number }) => {
    setPosition(newPosition)
  }

  return {
    isOpen,
    position,
    isDragging,
    input,
    setInput, // 👈 Add input controls
    setIsDragging,
    updatePosition,
    toggleOpen,
    close,
    open
  }
}
// components/ChatWidget/hooks/useChatWidget.ts - ENHANCED FEATURES (FIXED)
'use client'

import { useState, useEffect, useCallback, useRef } from 'react'

interface ChatWidgetState {
  isOpen: boolean
  position: { x: number; y: number }
  isDragging: boolean
  input: string
  lastInteraction: number
  isMinimized: boolean
}

interface ChatWidgetPreferences {
  position: { x: number; y: number }
  autoMinimize: boolean
  showNotifications: boolean
  theme: 'light' | 'dark' | 'auto'
}

export const useChatWidget = () => {
  // Core state
  const [state, setState] = useState<ChatWidgetState>({
    isOpen: false,
    position: { x: 0, y: 0 },
    isDragging: false,
    input: '',
    lastInteraction: Date.now(),
    isMinimized: false
  })

  // Preferences
  const [preferences, setPreferences] = useState<ChatWidgetPreferences>({
    position: { x: 0, y: 0 },
    autoMinimize: false,
    showNotifications: true,
    theme: 'auto'
  })

  // Refs for performance
  const timeoutRef = useRef<NodeJS.Timeout | null>(null)
  const lastSaveRef = useRef<number>(0)

  // Load saved state from localStorage
  useEffect(() => {
    // useEffect only runs on the client side, so localStorage is always available here
    try {
      // Load position
      const savedPosition = localStorage.getItem('chatWidgetPosition')
      if (savedPosition) {
        const position = JSON.parse(savedPosition)
        setState(prev => ({ ...prev, position }))
        setPreferences(prev => ({ ...prev, position }))
      }

      // Load preferences
      const savedPreferences = localStorage.getItem('chatWidgetPreferences')
      if (savedPreferences) {
        const prefs = JSON.parse(savedPreferences)
        setPreferences(prev => ({ ...prev, ...prefs }))
      }

      // Load last interaction time
      const lastInteraction = localStorage.getItem('chatWidgetLastInteraction')
      if (lastInteraction) {
        setState(prev => ({
          ...prev,
          lastInteraction: parseInt(lastInteraction, 10)
        }))
      }
    } catch (error) {
      console.warn('Error loading chat widget state:', error)
    }
  }, [])

  // Debounced save to localStorage
  const saveState = useCallback((key: string, value: unknown) => {
    const now = Date.now()
    if (now - lastSaveRef.current < 500) { // Debounce 500ms
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current)
      }
    }

    timeoutRef.current = setTimeout(() => {
      try {
        localStorage.setItem(key, JSON.stringify(value))
        lastSaveRef.current = Date.now()
      } catch (error) {
        console.warn('Error saving chat widget state:', error)
      }
    }, 500)
  }, [])

  // Save position when it changes
  useEffect(() => {
    if (state.position.x !== 0 || state.position.y !== 0) {
      saveState('chatWidgetPosition', state.position)
    }
  }, [state.position, saveState])

  // Save preferences when they change
  useEffect(() => {
    saveState('chatWidgetPreferences', preferences)
  }, [preferences, saveState])

  // Save last interaction time
  useEffect(() => {
    saveState('chatWidgetLastInteraction', state.lastInteraction.toString())
  }, [state.lastInteraction, saveState])

  // Auto-minimize after inactivity (if enabled)
  useEffect(() => {
    if (!preferences.autoMinimize || !state.isOpen) return

    const inactivityTimeout = setTimeout(() => {
      const timeSinceLastInteraction = Date.now() - state.lastInteraction
      if (timeSinceLastInteraction > 300000) { // 5 minutes
        setState(prev => ({ ...prev, isMinimized: true }))
      }
    }, 300000)

    return () => clearTimeout(inactivityTimeout)
  }, [state.isOpen, state.lastInteraction, preferences.autoMinimize])

  // Update last interaction time
  const updateInteraction = useCallback(() => {
    setState(prev => ({ ...prev, lastInteraction: Date.now() }))
  }, [])

  // Toggle open/close
  const toggleOpen = useCallback(() => {
    setState(prev => ({ 
      ...prev, 
      isOpen: !prev.isOpen,
      isMinimized: false
    }))
    updateInteraction()
  }, [updateInteraction])

  // Close widget
  const close = useCallback(() => {
    setState(prev => ({ 
      ...prev, 
      isOpen: false,
      isMinimized: false
    }))
    updateInteraction()
  }, [updateInteraction])

  // Open widget
  const open = useCallback(() => {
    setState(prev => ({ 
      ...prev, 
      isOpen: true,
      isMinimized: false
    }))
    updateInteraction()
  }, [updateInteraction])

  // Update position
  const updatePosition = useCallback((newPosition: { x: number; y: number }) => {
    setState(prev => ({ ...prev, position: newPosition }))
    updateInteraction()
  }, [updateInteraction])

  // Set dragging state
  const setIsDragging = useCallback((dragging: boolean) => {
    setState(prev => ({ ...prev, isDragging: dragging }))
    if (dragging) updateInteraction()
  }, [updateInteraction])

  // Input management
  const setInput = useCallback((input: string) => {
    setState(prev => ({ ...prev, input }))
    updateInteraction()
  }, [updateInteraction])

  // Minimize/maximize
  const toggleMinimize = useCallback(() => {
    setState(prev => ({ ...prev, isMinimized: !prev.isMinimized }))
    updateInteraction()
  }, [updateInteraction])

  // Update preferences
  const updatePreferences = useCallback((newPrefs: Partial<ChatWidgetPreferences>) => {
    setPreferences(prev => ({ ...prev, ...newPrefs }))
    updateInteraction()
  }, [updateInteraction])

  // Get current theme based on system preference if auto
  const getCurrentTheme = useCallback(() => {
    if (preferences.theme === 'auto') {
      return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
    }
    return preferences.theme
  }, [preferences.theme])

  // Keyboard shortcuts
  useEffect(() => {
    // useEffect only runs on the client side, so document is always available here
    const handleKeyboard = (e: KeyboardEvent) => {
      // Escape to close
      if (e.key === 'Escape' && state.isOpen) {
        close()
      }

      // Ctrl/Cmd + K to toggle (when not typing in inputs)
      if ((e.ctrlKey || e.metaKey) && e.key === 'k') {
        const activeElement = document.activeElement
        const isTyping = activeElement && (
          activeElement.tagName === 'INPUT' ||
          activeElement.tagName === 'TEXTAREA' ||
          activeElement.getAttribute('contenteditable') === 'true'
        )

        if (!isTyping) {
          e.preventDefault()
          toggleOpen()
        }
      }
    }

    document.addEventListener('keydown', handleKeyboard)
    return () => document.removeEventListener('keydown', handleKeyboard)
  }, [state.isOpen, close, toggleOpen])

  // Cleanup timeouts on unmount
  useEffect(() => {
    return () => {
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current)
      }
    }
  }, [])

  // Return enhanced API
  return {
    // Core state
    isOpen: state.isOpen,
    position: state.position,
    isDragging: state.isDragging,
    input: state.input,
    isMinimized: state.isMinimized,
    
    // Preferences
    preferences,
    currentTheme: getCurrentTheme(),
    
    // Actions
    toggleOpen,
    close,
    open,
    updatePosition,
    setIsDragging,
    setInput,
    toggleMinimize,
    updatePreferences,
    updateInteraction,
    
    // Computed values
    hasBeenActive: Date.now() - state.lastInteraction < 60000, // Active in last minute
    inactivityTime: Date.now() - state.lastInteraction,
  }
}
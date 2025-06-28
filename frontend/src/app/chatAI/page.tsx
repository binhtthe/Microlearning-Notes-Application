'use client'

import { useEffect, useRef, useState, useCallback } from "react"
import Sidebar from '@/components/Sidebar'
import { Send, Bot, User, Plus, MessageSquare, Clock, ChevronLeft, Search, BookOpen, Lightbulb, FileText, MessageCircle, Save, HelpCircle, Trash2} from 'lucide-react'
import { jwtDecode } from 'jwt-decode'
import axios from 'axios'

// ✅ JWT payload type definition
interface JwtPayload {
  sub: string;
}

// ✅ Smart suggestion interface for approval workflow
interface SmartSuggestion {
  text: string;
  action: string;
  icon: string;
}

// ✅ Approval request interface
interface ApprovalRequest {
  type: string;
  message: string;
  research_preview: string;
  full_research_content?: string;
  smart_suggestions: SmartSuggestion[];
  requires_user_input: boolean;
  query?: string;
  user_id?: string;
  sources_used?: unknown[];
  search_intent?: string;
  action?: string;
}

// ✅ Enhanced chat message with approval support
interface ChatMessage {
  role: 'user' | 'agent' | 'approval';
  content: string;
  timestamp?: Date;
  approval_data?: ApprovalRequest;
  message_id?: string;
}

// ✅ Chat session type from API
interface ChatSession {
  chatId: string;
  userId: string;
  userMessage: string;
  agentReply: string;
  timestamp: string;
  createdAt: string;
}

// ✅ Enhanced LangGraph Agent response interface with approval
interface LangGraphToolResults {
  response?: string;
  research_result?: string;
  summary_result?: string;
  examples_result?: string;
  search_result?: unknown[];
  external_answer?: string;
  chitchat_result?: string;
  error_message?: string;
  full_messages?: unknown[];
  requires_approval?: boolean;
  approval_request?: ApprovalRequest;
  action_taken?: string;
  context_notes_count?: number;
}

interface LangGraphResponse {
  user_input: string;
  user_id: string;
  confirmed: boolean;
  tool_results: LangGraphToolResults;
  error?: string;
  next_action: string;
  conversation_id?: string;
}

// ✅ Request payload interface
interface RequestPayload {
  query: string;
  user_id: string;
  conversation_id: string;
  confirmed: boolean;
  approval_context?: ApprovalRequest;
}

export default function ChatAIPage() {
  // ✅ Main states
  const [userId, setUserId] = useState<string | null>(null)
  const [currentChatId, setCurrentChatId] = useState<string>('')
  const [conversationId, setConversationId] = useState<string>('')
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [chatSessions, setChatSessions] = useState<ChatSession[]>([])
  const [input, setInput] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const [showChatHistory, setShowChatHistory] = useState(true)
  const [waitingForApproval, setWaitingForApproval] = useState(false)
  
  // ✅ UPDATED: Only keep isDeleting state - removed modal states
  const [isDeleting, setIsDeleting] = useState(false)
  
  const bottomRef = useRef<HTMLDivElement>(null)

  // ✅ Generate new GUID for chat session
  const generateChatId = (): string => {
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function(c) {
      const r = Math.random() * 16 | 0;
      const v = c === 'x' ? r : (r & 0x3 | 0x8);
      return v.toString(16);
    });
  }

  // ✅ Generate conversation ID for LangGraph
  const generateConversationId = (): string => {
    return 'conv_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);
  }

  // ✅ Enhanced greeting message
  const getGreetingMessage = (): ChatMessage => ({
    role: 'agent',
    content: `Hello! I'm your AI Assistant.

`,
    timestamp: new Date(),
    message_id: 'greeting'
  })

  // ✅ Start new chat session
  const startNewChat = useCallback(() => {
    const newChatId = generateChatId()
    const newConversationId = generateConversationId()
    setCurrentChatId(newChatId)
    setConversationId(newConversationId)
    setMessages([getGreetingMessage()])
    setWaitingForApproval(false)
  }, [])

  // ✅ Load chat sessions from API
  const loadChatSessions = useCallback(async () => {
    if (!userId) return
    
    try {
      const response = await axios.get(`https://2s042tnyea.execute-api.ap-southeast-1.amazonaws.com/chat/sessions/${userId}`)
      setChatSessions(response.data || [])
    } catch (error) {
      console.error('Error loading chat sessions:', error)
    }
  }, [userId])

  // ✅ Load specific chat history
  const loadChatHistory = async (chatId: string) => {
    try {
      const response = await axios.get(`https://2s042tnyea.execute-api.ap-southeast-1.amazonaws.com/chat/history/${chatId}`)
      const history = response.data || []
      
      const chatMessages: ChatMessage[] = [getGreetingMessage()]
      
      history.forEach((item: ChatSession) => {
        if (item.userMessage) {
          chatMessages.push({
            role: 'user',
            content: item.userMessage,
            timestamp: new Date(item.timestamp),
            message_id: `user_${item.timestamp}`
          })
        }
        if (item.agentReply) {
          chatMessages.push({
            role: 'agent',
            content: item.agentReply,
            timestamp: new Date(item.timestamp),
            message_id: `agent_${item.timestamp}`
          })
        }
      })
      
      setMessages(chatMessages)
      setCurrentChatId(chatId)
      setConversationId(generateConversationId())
      setWaitingForApproval(false)
    } catch (error) {
      console.error('Error loading chat history:', error)
    }
  }

  // ✅ UPDATED: Direct delete function without modal
  const deleteChat = async (chatId: string) => {
    if (!userId || isDeleting) return

    setIsDeleting(true)
    try {
      await axios.delete(`https://2s042tnyea.execute-api.ap-southeast-1.amazonaws.com/chat/delete/${chatId}`)
      
      // Remove from local state
      setChatSessions(prev => prev.filter(session => session.chatId !== chatId))
      
      // If deleting current chat, start new chat
      if (currentChatId === chatId) {
        startNewChat()
      }
      
      console.log(`Chat ${chatId} deleted successfully`)
    } catch (error) {
      console.error('Error deleting chat:', error)
      alert('Failed to delete chat. Please try again.')
    } finally {
      setIsDeleting(false)
    }
  }

  // ✅ UPDATED: Direct delete handler - no modal needed
  const handleDeleteClick = (chatId: string, event: React.MouseEvent) => {
    event.stopPropagation() // Prevent chat selection
    deleteChat(chatId) // Direct delete
  }

  // ✅ Save message to backend
  const saveMessageToBackend = async (userMessage: string, agentReply: string) => {
    if (!userId || !currentChatId) return

    try {
      const messageData = {
        chatId: currentChatId,
        userId: userId,
        userMessage: userMessage,
        agentReply: agentReply,
        timestamp: new Date().toISOString(),
        createdAt: new Date().toISOString()
      }

      await axios.post('https://2s042tnyea.execute-api.ap-southeast-1.amazonaws.com/chat/save', messageData)
      
      // Reload chat sessions to update sidebar
      await loadChatSessions()
    } catch (error) {
      console.error('Error saving message:', error)
    }
  }

  // ✅ Handle quick reply suggestions for approval workflow
  const handleQuickReply = async (suggestionText: string, action: string) => {
    if (!userId || !conversationId || isLoading) return

    console.log('Quick reply clicked:', { text: suggestionText, action })

    // Get the approval context from the last approval message
    const lastApprovalMessage = messages.findLast(msg => msg.role === 'approval')
    if (!lastApprovalMessage || !lastApprovalMessage.approval_data) {
      console.error('No approval context found')
      return
    }

    // Convert approval box to research preview message
    setWaitingForApproval(false)
    setMessages(prev => {
      // Remove approval message and replace with research preview
      const messagesWithoutApproval = prev.filter(msg => msg.role !== 'approval')
      
      // Add research preview as normal agent message
      // const _researchPreviewMessage: ChatMessage = {
      //   role: 'agent',
      //   content: `**Research Preview:**\n\n${lastApprovalMessage.approval_data?.research_preview || ''}`,
      //   timestamp: new Date(),
      //   message_id: `research_preview_${Date.now()}`
      // }
      
      // Add user choice
      const userChoiceMessage: ChatMessage = {
        role: 'user',
        content: suggestionText,
        timestamp: new Date(),
        message_id: `quickreply_${Date.now()}`
      }
      
      return [...messagesWithoutApproval, userChoiceMessage]
    })

    setIsLoading(true)

    try {
      // Send with approval context
      const requestPayload: RequestPayload = {
        query: suggestionText,
        user_id: userId,
        conversation_id: conversationId,
        confirmed: true,
        approval_context: {
          ...lastApprovalMessage.approval_data,
          action: action
        }
      }

      console.log('Sending approval response:', requestPayload)

      const response = await axios.post<LangGraphResponse>(
        'http://localhost:8000/agent/query',
        requestPayload,
        {
          timeout: 60000,
          headers: { 'Content-Type': 'application/json' }
        }
      )

      console.log('Quick reply response:', response.data)
      handleAgentResponse(response.data, suggestionText)

    } catch (error) {
      console.error('Error handling quick reply:', error)
      handleError(error)
    } finally {
      setIsLoading(false)
    }
  }

  // ✅ Enhanced agent response handler with approval support
  const handleAgentResponse = (responseData: LangGraphResponse, userMessage: string) => {
    const { tool_results } = responseData

    // Check if requires approval
    if (tool_results.requires_approval && tool_results.approval_request) {
      console.log('Approval required:', tool_results.approval_request)
      
      // ✅ ADD: Save research preview as regular agent message first
      const researchPreviewMessage: ChatMessage = {
        role: 'agent',
        content: `**Research Preview:**\n\n${tool_results.approval_request.research_preview}`,
        timestamp: new Date(),
        message_id: `research_preview_${Date.now()}`
      }
      
      const approvalMessage: ChatMessage = {
        role: 'approval',
        content: tool_results.approval_request.message,
        approval_data: tool_results.approval_request,
        timestamp: new Date(),
        message_id: `approval_${Date.now()}`
      }
      
      // ✅ ADD: Add both messages
      setMessages(prev => [...prev, researchPreviewMessage, approvalMessage])
      
      // ✅ ADD: Save research preview to backend immediately
      saveMessageToBackend(userMessage, researchPreviewMessage.content)
      
      setWaitingForApproval(true)
      return
    }

    // Normal response - parse and display
    const replyContent = parseResponse(tool_results)
    
    const agentMessage: ChatMessage = {
      role: 'agent',
      content: replyContent,
      timestamp: new Date(),
      message_id: `agent_${Date.now()}`
    }
    
    setMessages(prev => [...prev, agentMessage])
    
    // Save to backend for completed conversations
    if (userMessage && replyContent) {
      saveMessageToBackend(userMessage, replyContent)
    }
}

  // ✅ Enhanced error handler
  const handleError = (error: unknown) => {
    console.error('Error calling LangGraph Agent:', error)
    
    let errorMessage = '**Connection Error:** '
    
    if (error && typeof error === 'object' && 'response' in error) {
      const axiosError = error as { response?: { status?: number }; code?: string; message?: string }
      if (axiosError.response?.status === 500) {
        errorMessage += 'Server error. Please try again later.'
      } else if (axiosError.response?.status === 422) {
        errorMessage += 'Invalid data. Please check request format.'
      } else if (axiosError.code === 'ECONNREFUSED') {
        errorMessage += 'Cannot connect to server. Please check if server is running.'
      } else if (axiosError.code === 'ECONNABORTED') {
        errorMessage += 'Request timeout. Try again with a shorter question.'
      } else {
        errorMessage += axiosError.message || 'Unknown error.'
      }
    } else {
      errorMessage += 'Unknown error.'
    }

    const errorAgentMessage: ChatMessage = {
      role: 'agent',
      content: errorMessage,
      timestamp: new Date(),
      message_id: `error_${Date.now()}`
    }
    
    setMessages(prev => [...prev, errorAgentMessage])
  }

  // ✅ Decode token
  useEffect(() => {
    const token = localStorage.getItem('token')
    if (!token) {
      alert('Please login first.')
      return
    }
    try {
      const decoded: JwtPayload = jwtDecode(token)
      setUserId(decoded.sub)
    } catch (error) {
      console.error('Token decode error:', error)
      alert('Invalid token. Please login again.')
    }
  }, [])

  // ✅ Load chat sessions when userId is available
  useEffect(() => {
    if (userId) {
      const loadInitialData = async () => {
        await loadChatSessions()
        startNewChat()
      }
      loadInitialData()
    }
  }, [userId, loadChatSessions, startNewChat])

  // ✅ Auto scroll
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  // ✅ Enhanced response parser with action feedback
  const parseResponse = (toolResults: LangGraphToolResults): string => {
    // Priority 1: Main response from LangGraph
    if (toolResults.response) {
      return toolResults.response
    }

    // Priority 2: Action feedback (for approval responses)
    if (toolResults.action_taken) {
      const actionMessages = {
        'complete_success': '✅ Note created and atoms extracted successfully!',
        'note_created_atoms_failed': '✅ Note created but failed to extract atoms',
        'cancelled': '❌ Research cancelled by user',
        'modification_error': '❌ Error during content modification',
        'timeout_error': '⏱️ Request timeout during processing',
        'general_error': '❌ An error occurred during processing'
      }
      
      // If we have both action feedback and research result, show both
      if (toolResults.research_result) {
        return toolResults.research_result
      }
      
      const actionFeedback = actionMessages[toolResults.action_taken as keyof typeof actionMessages]
      if (actionFeedback) {
        return actionFeedback
      }
    }

    // Priority 3: Tool-specific results
    if (toolResults.research_result) {
      return `**Research Results:**\n\n${toolResults.research_result}`
    }
    
    if (toolResults.summary_result) {
      return `**Summary:**\n\n${toolResults.summary_result}`
    }
    
    if (toolResults.examples_result) {
      return `**Examples & Illustrations:**\n\n${toolResults.examples_result}`
    }
    
    if (toolResults.search_result && toolResults.search_result.length > 0) {
      const results = toolResults.search_result
        .slice(0, 3)
        .map((item: unknown, idx: number) => {
          const searchItem = item as { snippet?: string; content?: string }
          return `**${idx + 1}.** ${searchItem.snippet || searchItem.content || 'No content'}`
        })
        .join('\n\n')
      return `**Search Results:**\n\n${results}`
    }
    
    if (toolResults.chitchat_result) {
      return toolResults.chitchat_result
    }
    
    if (toolResults.external_answer) {
      return `**External Information:**\n\n${toolResults.external_answer}`
    }
    
    if (toolResults.error_message) {
      return `**Error:** ${toolResults.error_message}`
    }
    
    return 'Sorry, I couldn\'t process this request. Please try rephrasing!'
  }

  // ✅ Enhanced main send handler
  const handleSend = async () => {
    if (!input.trim() || !userId || isLoading || !currentChatId || !conversationId) return

    const userMessageContent = input.trim()
    const userMessage: ChatMessage = { 
      role: 'user', 
      content: userMessageContent,
      timestamp: new Date(),
      message_id: `user_${Date.now()}`
    }
    
    setMessages(prev => [...prev, userMessage])
    setInput('')
    setIsLoading(true)
    setWaitingForApproval(false)

    try {
      console.log('Sending request to LangGraph Agent...', {
        query: userMessageContent,
        user_id: userId,
        conversation_id: conversationId
      })

      // Check for approval context from previous approval messages
      const lastApprovalMessage = messages.findLast(msg => msg.role === 'approval')
      
      const requestPayload: RequestPayload = {
        query: userMessageContent,
        user_id: userId,
        conversation_id: conversationId,
        confirmed: true
      }

      // If this is a response to an approval request, include approval context
      if (lastApprovalMessage && lastApprovalMessage.approval_data && waitingForApproval) {
        requestPayload.approval_context = lastApprovalMessage.approval_data
        console.log('Including approval context:', lastApprovalMessage.approval_data.type)
      }

      const response = await axios.post<LangGraphResponse>(
        'http://localhost:8000/agent/query',
        requestPayload,
        {
          timeout: 60000,
          headers: { 'Content-Type': 'application/json' }
        }
      )

      console.log('LangGraph response:', response.data)

      // Handle response (could be approval request or normal response)
      if (response.data.error) {
        const errorMessage: ChatMessage = {
          role: 'agent',
          content: `**System Error:** ${response.data.error}`,
          timestamp: new Date(),
          message_id: `error_${Date.now()}`
        }
        setMessages(prev => [...prev, errorMessage])
      } else {
        handleAgentResponse(response.data, userMessageContent)
      }

    } catch (error: unknown) {
      handleError(error)
    } finally {
      setIsLoading(false)
    }
  }

  // ✅ Format timestamp
  const formatTime = (date: Date) => {
    return date.toLocaleTimeString('en-US', { 
      hour: '2-digit', 
      minute: '2-digit' 
    })
  }

  // ✅ Format date for chat sessions
  const formatDate = (dateString: string) => {
    const date = new Date(dateString)
    const now = new Date()
    const diffMs = now.getTime() - date.getTime()
    const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24))
    
    if (diffDays === 0) return 'Today'
    if (diffDays === 1) return 'Yesterday'
    if (diffDays < 7) return `${diffDays} days ago`
    return date.toLocaleDateString('en-US')
  }

  // ✅ Get unique chat sessions (group by chatId)
  const getUniqueChatSessions = () => {
    const uniqueSessions = new Map<string, ChatSession>()
    
    chatSessions.forEach(session => {
      if (!uniqueSessions.has(session.chatId) || 
          new Date(session.createdAt) > new Date(uniqueSessions.get(session.chatId)!.createdAt)) {
        uniqueSessions.set(session.chatId, session)
      }
    })
    
    return Array.from(uniqueSessions.values())
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
  }

  // ✅ Render icon for suggestions
  const renderSuggestionIcon = (iconName: string) => {
    switch(iconName) {
      case '💾': return <Save size={16} />
      case '📝': return <FileText size={16} />
      case '❓': return <HelpCircle size={16} />
      case '🔍': return <Search size={16} />
      case '✂️': return <FileText size={16} />
      case '🎯': return <Lightbulb size={16} />
      case '💡': return <Lightbulb size={16} />
      case '🔄': return <MessageCircle size={16} />
      case '↶': return <MessageCircle size={16} />
      default: return <MessageCircle size={16} />
    }
  }

  // ✅ Render approval message with smart buttons
  const renderApprovalMessage = (message: ChatMessage) => {
    if (!message.approval_data) return null

    const { approval_data } = message
    
    return (
      <div className="flex justify-start mb-6">
        <div className="flex items-start gap-3 max-w-[90%]">
          <div className="flex-shrink-0 w-10 h-10 rounded-lg bg-amber-100 text-amber-600 flex items-center justify-center">
            <Bot size={18} />
          </div>
          
          <div className="bg-amber-50 border border-amber-200 rounded-lg p-4">
            {/* Approval message */}
            <div className="text-sm text-gray-900 mb-3 font-medium">
              {approval_data.message}
            </div>
            
            {/* Research preview */}
            <div className="bg-white border border-amber-200 rounded-lg p-3 mb-4">
              <div className="text-xs font-medium text-amber-700 mb-2 flex items-center gap-1">
                <BookOpen size={11} />
                Research Preview:
              </div>
              <div className="text-sm text-gray-700 whitespace-pre-wrap max-h-96 overflow-y-auto">
                {approval_data.research_preview}
              </div>
            </div>
            
            {/* Smart suggestions */}
            <div className="mb-4">
              <div className="text-xs font-medium text-amber-700 mb-3 flex items-center gap-1">
                <Lightbulb size={12} />
                Quick Actions:
              </div>
              
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {approval_data.smart_suggestions.map((suggestion, idx) => (
                  <button
                    key={idx}
                    onClick={() => handleQuickReply(suggestion.text, suggestion.action)}
                    disabled={isLoading}
                    className="inline-flex items-center gap-2 bg-blue-600 hover:bg-blue-700 disabled:bg-gray-300 disabled:cursor-not-allowed text-white px-3 py-2 rounded-lg text-sm font-medium transition-colors text-left justify-start"
                  >
                    {renderSuggestionIcon(suggestion.icon)}
                    <span className="truncate">{suggestion.text}</span>
                  </button>
                ))}
              </div>
            </div>
            
            <div className="text-xs text-amber-600 flex items-center gap-1">
              <MessageCircle size={12} />
              You can also type a custom response below
            </div>
          </div>
        </div>
      </div>
    )
  }

  return (
    <>
      <div className="flex h-screen bg-gray-50 text-gray-900">
        {/* Main Sidebar - Fixed width */}
        <div className="w-64 flex-shrink-0">
          <Sidebar todayReviewCount={3} />
        </div>

        {/* Chat Area Container */}
        <div className="flex-1 flex">
          {/* Chat History Sidebar */}
          {showChatHistory && (
            <div className="w-80 bg-white border-r border-gray-200 flex flex-col">
              {/* Header */}
              <div className="p-6 border-b border-gray-200">
                <button
                  onClick={startNewChat}
                  className="w-full flex items-center justify-center gap-3 bg-blue-600 hover:bg-blue-700 text-white px-6 py-4 rounded-lg font-medium transition-colors"
                >
                  <Plus size={20} />
                  New Conversation
                </button>
              </div>

              {/* Chat Sessions List */}
              <div className="flex-1 overflow-y-auto">
                <div className="p-4">
                  <h3 className="text-sm font-semibold text-gray-700 mb-4 px-3 flex items-center gap-2">
                    <MessageSquare size={16} />
                    Chat History
                  </h3>
                  
                  {getUniqueChatSessions().length === 0 ? (
                    <div className="text-center text-gray-500 py-12 px-4">
                      <MessageSquare size={40} className="text-gray-300 mx-auto mb-4" />
                      <p className="font-medium text-gray-600 mb-2">No conversations yet</p>
                      <p className="text-sm text-gray-400">Start chatting to save your history</p>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {getUniqueChatSessions().map((session) => (
                        <div
                          key={session.chatId}
                          className={`group relative w-full text-left p-4 rounded-lg transition-colors ${
                            currentChatId === session.chatId 
                              ? 'bg-blue-50 border border-blue-200' 
                              : 'hover:bg-gray-50'
                          }`}
                        >
                          {/* ✅ Main chat item clickable area */}
                          <button
                            onClick={() => loadChatHistory(session.chatId)}
                            className="w-full text-left"
                          >
                            <div className="flex items-start gap-3">
                              <div className={`p-2 rounded-lg flex-shrink-0 ${
                                currentChatId === session.chatId 
                                  ? 'bg-blue-100 text-blue-600' 
                                  : 'bg-gray-100 text-gray-500'
                              }`}>
                                <MessageSquare size={16} />
                              </div>
                              <div className="flex-1 min-w-0">
                                <div className="text-sm font-medium text-gray-900 truncate mb-1">
                                  {session.userMessage || 'New conversation'}
                                </div>
                                <div className="flex items-center gap-2 text-xs text-gray-500">
                                  <Clock size={12} />
                                  {formatDate(session.createdAt)}
                                </div>
                              </div>
                            </div>
                          </button>

                          {/* ✅ UPDATED: Delete button with loading state */}
                          <button
                            onClick={(e) => handleDeleteClick(session.chatId, e)}
                            disabled={isDeleting}
                            className="absolute top-3 right-3 opacity-0 group-hover:opacity-100 transition-opacity p-2 hover:bg-red-100 rounded-lg text-gray-400 hover:text-red-600 disabled:opacity-50 disabled:cursor-not-allowed"
                            title="Delete conversation"
                          >
                            {isDeleting ? (
                              <div className="animate-spin rounded-full h-3 w-3 border-2 border-red-600 border-t-transparent"></div>
                            ) : (
                              <Trash2 size={14} />
                            )}
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* Toggle Button */}
              <div className="p-4 border-t border-gray-200">
                <button
                  onClick={() => setShowChatHistory(false)}
                  className="w-full flex items-center justify-center gap-2 text-gray-500 hover:text-gray-700 py-3 text-sm hover:bg-gray-50 rounded-lg transition-colors"
                >
                  <ChevronLeft size={18} />
                  Hide History
                </button>
              </div>
            </div>
          )}
          
          {/* ✅ REMOVED: Delete Confirmation Modal completely removed */}

          {/* Toggle Chat History Button - when sidebar is hidden */}
          {!showChatHistory && (
            <div className="w-16 bg-white border-r border-gray-200 flex flex-col items-center justify-start pt-8">
              <button
                onClick={() => setShowChatHistory(true)}
                className="p-3 text-gray-500 hover:text-gray-700 hover:bg-gray-50 rounded-lg transition-colors"
                title="Show chat history"
              >
                <MessageSquare size={20} />
              </button>
            </div>
          )}

          {/* Main Chat Area */}
          <div className="flex-1 flex flex-col bg-white">
            {/* Header */}
            <div className="border-b border-gray-200 bg-white px-8 py-8">
              <div className="text-center max-w-4xl mx-auto">
                <div className="flex items-center justify-center gap-3 mb-4">
                  <div className="p-3 bg-blue-600 rounded-lg">
                    <Bot size={24} className="text-white" />
                  </div>
                  <h1 className="text-3xl font-bold text-gray-900">
                    MicroNote AI
                  </h1>
                  {waitingForApproval && (
                    <div className="px-3 py-1 bg-amber-100 text-amber-700 rounded-full text-sm font-medium animate-pulse">
                      Waiting for approval
                    </div>
                  )}
                </div>
                
                <p className="text-lg text-gray-600 mb-8">
                  Powered by LangGraph Intelligence with Human-in-the-Loop
                </p>

                {/* Features Grid */}
                <div className="grid grid-cols-2 md:grid-cols-5 gap-4 max-w-4xl mx-auto">
                  {[
                    { icon: Search, title: 'Smart Search', desc: 'Intelligent search capabilities' },
                    { icon: BookOpen, title: 'Research', desc: 'Deep knowledge exploration' },
                    { icon: Lightbulb, title: 'Examples', desc: 'Concrete illustrations' },
                    { icon: FileText, title: 'Summarize', desc: 'Content summaries' },
                    { icon: MessageCircle, title: 'Chat', desc: 'Natural conversation' }
                  ].map((feature, idx) => (
                    <div key={idx} className="text-center p-4">
                      <div className="inline-flex p-3 rounded-lg bg-gray-100 mb-3">
                        <feature.icon size={20} className="text-gray-600" />
                      </div>
                      <div className="font-medium text-sm mb-1 text-gray-900">
                        {feature.title}
                      </div>
                      <div className="text-xs text-gray-500">
                        {feature.desc}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Chat messages */}
            <div className="flex-1 overflow-y-auto p-8">
              <div className="max-w-4xl mx-auto space-y-6">
                {messages.map((msg, idx) => {
                  // Handle approval messages specially
                  if (msg.role === 'approval') {
                    return <div key={msg.message_id || idx}>{renderApprovalMessage(msg)}</div>
                  }

                  // Normal messages
                  return (
                    <div key={msg.message_id || idx} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                      <div className={`flex items-start gap-3 max-w-[80%] ${msg.role === 'user' ? 'flex-row-reverse' : ''}`}>
                        {/* Avatar */}
                        <div className={`flex-shrink-0 w-10 h-10 rounded-lg flex items-center justify-center ${
                          msg.role === 'user' 
                            ? 'bg-blue-600 text-white' 
                            : 'bg-gray-100 text-gray-600'
                        }`}>
                          {msg.role === 'user' ? <User size={18} /> : <Bot size={18} />}
                        </div>
                        
                        {/* Message content */}
                        <div className={`px-4 py-3 rounded-lg ${
                          msg.role === 'user' 
                            ? 'bg-blue-600 text-white' 
                            : 'bg-gray-100 text-gray-900'
                        }`}>
                          <div className="whitespace-pre-wrap text-sm leading-relaxed">
                            {msg.content}
                          </div>
                          {msg.timestamp && (
                            <div className={`text-xs mt-2 opacity-75 ${
                              msg.role === 'user' ? 'text-blue-100' : 'text-gray-500'
                            }`}>
                              {formatTime(msg.timestamp)}
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  )
                })}

                {isLoading && (
                  <div className="flex justify-start">
                    <div className="flex items-start gap-3">
                      <div className="flex-shrink-0 w-10 h-10 rounded-lg bg-gray-100 text-gray-600 flex items-center justify-center">
                        <Bot size={18} />
                      </div>
                      <div className="bg-gray-100 px-4 py-3 rounded-lg">
                        <div className="flex items-center gap-3">
                          <div className="animate-spin rounded-full h-4 w-4 border-2 border-gray-600 border-t-transparent"></div>
                          <span className="text-sm text-gray-700">
                            {waitingForApproval ? 'Processing your choice...' : 'AI is thinking...'}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                <div ref={bottomRef}></div>
              </div>
            </div>

            {/* Input box */}
            <div className="border-t border-gray-200 bg-white p-6">
              <div className="max-w-4xl mx-auto">
                {waitingForApproval && (
                  <div className="mb-4 p-3 bg-amber-50 border border-amber-200 rounded-lg text-center">
                    <p className="text-sm text-amber-700 font-medium flex items-center justify-center gap-2">
                      <Clock size={16} />
                      Waiting for your approval above, or type a custom response below
                    </p>
                  </div>
                )}
                
                <div className="flex w-full border border-gray-300 rounded-lg overflow-hidden bg-white focus-within:border-blue-500 focus-within:ring-1 focus-within:ring-blue-500">
                  <input
                    type="text"
                    value={input}
                    onChange={(e) => setInput(e.target.value)}  
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && !e.shiftKey) {
                        e.preventDefault()
                        handleSend()
                      }
                    }}
                    placeholder={waitingForApproval ? "Type custom response or use buttons above..." : "Type your message... (Enter to send)"}
                    className="flex-1 px-4 py-3 text-gray-900 focus:outline-none placeholder-gray-500 text-sm"
                    disabled={isLoading || !currentChatId}
                  />
                  <button
                    onClick={handleSend}
                    disabled={isLoading || !input.trim() || !currentChatId}
                    className="bg-blue-600 hover:bg-blue-700 disabled:bg-gray-300 disabled:cursor-not-allowed text-white px-6 flex items-center gap-2 font-medium transition-colors"
                  >
                    <Send size={16} />
                    {isLoading ? 'Sending...' : 'Send'}
                  </button>
                </div>
                
                <div className="text-sm text-gray-500 mt-3 text-center">
                  Powered by LangGraph AI Agent with Human-in-the-loop approval
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </>
  )
}
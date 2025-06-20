'use client'

import { useEffect, useRef, useState, useCallback } from "react"
import Sidebar from '@/components/Sidebar'
import { Send, Bot, User, Plus, MessageSquare, Clock, ChevronLeft, Search, BookOpen, Lightbulb, FileText, MessageCircle } from 'lucide-react'
import { jwtDecode } from 'jwt-decode'
import axios from 'axios'

// ✅ JWT payload type definition
interface JwtPayload {
  sub: string;
}

// ✅ Chat message display type
interface ChatMessage {
  role: 'user' | 'agent';
  content: string;
  timestamp?: Date;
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

// ✅ Updated LangGraph Agent response interface
interface LangGraphToolResults {
  response?: string;           // Main response from LangGraph
  research_result?: string;    // Research tool
  summary_result?: string;     // Summarize tool  
  examples_result?: string;    // Examples tool
  search_result?: unknown[];   // Search tool
  external_answer?: string;    // Fallback external answer
  chitchat_result?: string;    // Chitchat tool
  error_message?: string;      // Error from LangGraph
  full_messages?: unknown[];   // Full message history
}

interface LangGraphResponse {
  user_input: string;
  user_id: string;
  confirmed: boolean;
  tool_results: LangGraphToolResults;
  error?: string;
  next_action: string;
}

export default function ChatAIPage() {
  const [userId, setUserId] = useState<string | null>(null)
  const [currentChatId, setCurrentChatId] = useState<string>('')
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [chatSessions, setChatSessions] = useState<ChatSession[]>([])
  const [input, setInput] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const [showChatHistory, setShowChatHistory] = useState(true)
  const bottomRef = useRef<HTMLDivElement>(null)

  // ✅ Generate new GUID for chat session
  const generateChatId = (): string => {
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function(c) {
      const r = Math.random() * 16 | 0;
      const v = c === 'x' ? r : (r & 0x3 | 0x8);
      return v.toString(16);
    });
  }

  // ✅ Clean greeting message
  const getGreetingMessage = (): ChatMessage => ({
    role: 'agent',
    content: `Hello! I'm your AI Assistant.

How can I help you today?`,
    timestamp: new Date()
  })

  // ✅ Start new chat session
  const startNewChat = useCallback(() => {
    const newChatId = generateChatId()
    setCurrentChatId(newChatId)
    setMessages([getGreetingMessage()])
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
            timestamp: new Date(item.timestamp)
          })
        }
        if (item.agentReply) {
          chatMessages.push({
            role: 'agent',
            content: item.agentReply,
            timestamp: new Date(item.timestamp)
          })
        }
      })
      
      setMessages(chatMessages)
      setCurrentChatId(chatId)
    } catch (error) {
      console.error('Error loading chat history:', error)
    }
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
        // Start new chat by default
        startNewChat()
      }
      loadInitialData()
    }
  }, [userId, loadChatSessions, startNewChat])

  // ✅ Auto scroll
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  // ✅ Enhanced response parser for LangGraph
  const parseResponse = (toolResults: LangGraphToolResults): string => {
    // Prioritize main response from LangGraph
    if (toolResults.response) {
      return toolResults.response
    }

    // Handle specific tool responses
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
        .slice(0, 3) // Show max 3 results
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

  const handleSend = async () => {
    if (!input.trim() || !userId || isLoading || !currentChatId) return

    const userMessageContent = input.trim()
    const userMessage: ChatMessage = { 
      role: 'user', 
      content: userMessageContent,
      timestamp: new Date()
    }
    
    setMessages(prev => [...prev, userMessage])
    setInput('')
    setIsLoading(true)

    try {
      console.log('Sending request to LangGraph Agent...', {
        query: userMessageContent,
        user_id: userId
      })

      const response = await axios.post<LangGraphResponse>(
        'http://localhost:8000/agent/query',
        {
          query: userMessageContent,
          user_id: userId,
          confirmed: true
        },
        {
          timeout: 30000, // 30 second timeout
          headers: {
            'Content-Type': 'application/json'
          }
        }
      )

      console.log('LangGraph response:', response.data)

      let replyContent = ''

      // Check for API errors
      if (response.data.error) {
        replyContent = `**System Error:** ${response.data.error}`
      } else {
        replyContent = parseResponse(response.data.tool_results)
      }

      const agentMessage: ChatMessage = { 
        role: 'agent', 
        content: replyContent,
        timestamp: new Date()
      }
      
      setMessages(prev => [...prev, agentMessage])

      // Save to backend
      await saveMessageToBackend(userMessageContent, replyContent)

    } catch (error: unknown) {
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
        timestamp: new Date()
      }
      
      setMessages(prev => [...prev, errorAgentMessage])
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
                        <button
                          key={session.chatId}
                          onClick={() => loadChatHistory(session.chatId)}
                          className={`w-full text-left p-4 rounded-lg transition-colors ${
                            currentChatId === session.chatId 
                              ? 'bg-blue-50 border border-blue-200' 
                              : 'hover:bg-gray-50'
                          }`}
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
                </div>
                
                <p className="text-lg text-gray-600 mb-8">
                  Powered by LangGraph Intelligence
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
                {messages.map((msg, idx) => (
                  <div key={idx} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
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
                ))}

                {isLoading && (
                  <div className="flex justify-start">
                    <div className="flex items-start gap-3">
                      <div className="flex-shrink-0 w-10 h-10 rounded-lg bg-gray-100 text-gray-600 flex items-center justify-center">
                        <Bot size={18} />
                      </div>
                      <div className="bg-gray-100 px-4 py-3 rounded-lg">
                        <div className="flex items-center gap-3">
                          <div className="animate-spin rounded-full h-4 w-4 border-2 border-gray-600 border-t-transparent"></div>
                          <span className="text-sm text-gray-700">AI is thinking...</span>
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
                    placeholder="Type your message... (Enter to send)"
                    className="flex-1 px-4 py-3 text-gray-900 focus:outline-none placeholder-gray-500 text-sm"
                    disabled={isLoading || !currentChatId}
                  />
                  <button
                    onClick={handleSend}
                    disabled={isLoading || !input.trim() || !currentChatId}
                    className="bg-blue-600 hover:bg-blue-700 disabled:bg-gray-300 text-white px-6 flex items-center gap-2 font-medium transition-colors"
                  >
                    <Send size={16} />
                    {isLoading ? 'Sending...' : 'Send'}
                  </button>
                </div>
                <div className="text-sm text-gray-500 mt-3 text-center">
                  Powered by LangGraph AI Agent
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </>
  )
}
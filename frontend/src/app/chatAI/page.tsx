'use client'

import { useEffect, useRef, useState, useCallback } from "react"
import Sidebar from '@/components/Sidebar'
import { Send, Bot, User, Plus, MessageSquare, Clock, ChevronLeft } from 'lucide-react'
import { jwtDecode } from 'jwt-decode'
import axios from 'axios'

// ✅ Define type cho JWT payload
interface JwtPayload {
  sub: string;
}

// ✅ Define type cho message hiển thị
interface ChatMessage {
  role: 'user' | 'agent';
  content: string;
  timestamp?: Date;
}

// ✅ Define type cho chat session từ API
interface ChatSession {
  chatId: string;
  userId: string;
  userMessage: string;
  agentReply: string;
  timestamp: string;
  createdAt: string;
}

// ✅ Updated interface cho LangGraph Agent response
interface LangGraphToolResults {
  response?: string;           // Main response từ LangGraph
  research_result?: string;    // Research tool
  summary_result?: string;     // Summarize tool  
  examples_result?: string;    // Examples tool
  search_result?: unknown[];       // Search tool
  external_answer?: string;    // Fallback external answer
  chitchat_result?: string;    // Chitchat tool
  error_message?: string;      // Error từ LangGraph
  full_messages?: unknown[];       // Full message history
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

  // ✅ Enhanced greeting message
  const getGreetingMessage = (): ChatMessage => ({
    role: 'agent',
    content: `🤖 Xin chào! Tôi là AI Agent mới được nâng cấp với LangGraph!

Tôi có thể giúp bạn:

🔍 **Tìm kiếm thông minh** - Tìm kiếm trong ghi chú đã lưu
📚 **Nghiên cứu sâu** - Tìm hiểu kiến thức mới hoặc từ ghi chú
📝 **Tóm tắt nội dung** - Tóm tắt ngắn gọn và đầy đủ  
💡 **Ví dụ minh hoạ** - Đưa ra ví dụ cụ thể cho khái niệm
⭐ **Đánh giá chất lượng** - Đánh giá ghi chú theo 5 tiêu chí
💬 **Trò chuyện** - Chào hỏi, hỏi đáp thông thường

✨ **Mới**: Tự động phân tích ý định và chọn tool phù hợp!

👉 Hãy thử hỏi tôi bất cứ điều gì!`,
    timestamp: new Date()
  })

  // ✅ Start new chat session
  const startNewChat = useCallback(() => {
    const newChatId = generateChatId()
    setCurrentChatId(newChatId)
    setMessages([getGreetingMessage()])
  }, [])

  // ✅ Load chat sessions từ API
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
      
      // Reload chat sessions để update sidebar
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

  // ✅ Enhanced response parser cho LangGraph
  const parseResponse = (toolResults: LangGraphToolResults): string => {
    // Ưu tiên response chính từ LangGraph
    if (toolResults.response) {
      return toolResults.response
    }

    // Xử lý các tool responses cụ thể
    if (toolResults.research_result) {
      return `📚 **Kết quả nghiên cứu:**\n\n${toolResults.research_result}`
    }
    
    if (toolResults.summary_result) {
      return `📝 **Tóm tắt:**\n\n${toolResults.summary_result}`
    }
    
    if (toolResults.examples_result) {
      return `💡 **Ví dụ minh hoạ:**\n\n${toolResults.examples_result}`
    }
    
    if (toolResults.search_result && toolResults.search_result.length > 0) {
      const results = toolResults.search_result
        .slice(0, 3) // Hiển thị tối đa 3 kết quả
        .map((item: unknown, idx: number) => {
          const searchItem = item as { snippet?: string; content?: string }
          return `**${idx + 1}.** ${searchItem.snippet || searchItem.content || 'No content'}`
        })
        .join('\n\n')
      return `🔍 **Kết quả tìm kiếm:**\n\n${results}`
    }
    
    if (toolResults.chitchat_result) {
      return toolResults.chitchat_result
    }
    
    if (toolResults.external_answer) {
      return `🌐 **Thông tin bên ngoài:**\n\n${toolResults.external_answer}`
    }
    
    if (toolResults.error_message) {
      return `❌ **Lỗi:** ${toolResults.error_message}`
    }
    
    return '🤔 Xin lỗi, tôi không thể xử lý yêu cầu này. Hãy thử cách diễn đạt khác!'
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

      // Kiểm tra lỗi từ API
      if (response.data.error) {
        replyContent = `❌ **Lỗi từ hệ thống:** ${response.data.error}`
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
      
      let errorMessage = '❌ **Lỗi kết nối:** '
      
      if (error && typeof error === 'object' && 'response' in error) {
        const axiosError = error as { response?: { status?: number }; code?: string; message?: string }
        if (axiosError.response?.status === 500) {
          errorMessage += 'Lỗi server. Vui lòng thử lại sau.'
        } else if (axiosError.response?.status === 422) {
          errorMessage += 'Dữ liệu không hợp lệ. Kiểm tra định dạng yêu cầu.'
        } else if (axiosError.code === 'ECONNREFUSED') {
          errorMessage += 'Không thể kết nối đến server. Kiểm tra server có đang chạy không.'
        } else if (axiosError.code === 'ECONNABORTED') {
          errorMessage += 'Yêu cầu quá thời gian. Thử lại với câu hỏi ngắn hơn.'
        } else {
          errorMessage += axiosError.message || 'Lỗi không xác định.'
        }
      } else {
        errorMessage += 'Lỗi không xác định.'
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
    return date.toLocaleTimeString('vi-VN', { 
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
    
    if (diffDays === 0) return 'Hôm nay'
    if (diffDays === 1) return 'Hôm qua'
    if (diffDays < 7) return `${diffDays} ngày trước`
    return date.toLocaleDateString('vi-VN')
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
      <div className="flex h-screen bg-gray-50 text-gray-900 font-sans">
        {/* Main Sidebar - Fixed width */}
        <div className="w-64 flex-shrink-0">
          <Sidebar todayReviewCount={3} />
        </div>

        {/* Chat Area Container */}
        <div className="flex-1 flex">
          {/* Chat History Sidebar */}
          {showChatHistory && (
            <div className="w-80 bg-white border-r border-gray-200 flex flex-col shadow-lg">
              {/* Header */}
              <div className="p-4 border-b border-gray-100 bg-gradient-to-r from-purple-50 to-blue-50">
                <button
                  onClick={startNewChat}
                  className="w-full flex items-center justify-center gap-2 bg-gradient-to-r from-purple-600 to-blue-600 hover:from-purple-700 hover:to-blue-700 text-white px-4 py-3 rounded-xl font-semibold transition-all transform hover:scale-[1.02] shadow-md hover:shadow-lg"
                >
                  <Plus size={18} />
                  Cuộc trò chuyện mới
                </button>
              </div>

              {/* Chat Sessions List */}
              <div className="flex-1 overflow-y-auto custom-scrollbar">
                <div className="p-3">
                  <h3 className="text-sm font-semibold text-gray-700 mb-4 px-2 flex items-center gap-2">
                    <MessageSquare size={16} className="text-purple-600" />
                    Lịch sử trò chuyện
                  </h3>
                  
                  {getUniqueChatSessions().length === 0 ? (
                    <div className="text-center text-gray-500 text-sm py-12">
                      <MessageSquare size={32} className="mx-auto mb-3 text-gray-300" />
                      <p>Chưa có cuộc trò chuyện nào</p>
                      <p className="text-xs mt-1">Bắt đầu chat để lưu lịch sử</p>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {getUniqueChatSessions().map((session) => (
                        <button
                          key={session.chatId}
                          onClick={() => loadChatHistory(session.chatId)}
                          className={`w-full text-left p-3 rounded-xl transition-all duration-200 hover:bg-gray-50 hover:shadow-sm group ${
                            currentChatId === session.chatId 
                              ? 'bg-gradient-to-r from-purple-50 to-blue-50 border border-purple-200 shadow-sm' 
                              : 'hover:bg-gray-50'
                          }`}
                        >
                          <div className="flex items-start gap-3">
                            <div className={`p-2 rounded-lg flex-shrink-0 ${
                              currentChatId === session.chatId 
                                ? 'bg-purple-100 text-purple-600' 
                                : 'bg-gray-100 text-gray-400 group-hover:bg-purple-50 group-hover:text-purple-500'
                            }`}>
                              <MessageSquare size={14} />
                            </div>
                            <div className="flex-1 min-w-0">
                              <div className="text-sm text-gray-900 truncate font-medium">
                                {session.userMessage || 'Cuộc trò chuyện mới'}
                              </div>
                              <div className="flex items-center gap-1 text-xs text-gray-500 mt-1">
                                <Clock size={11} />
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
              <div className="p-3 border-t border-gray-100">
                <button
                  onClick={() => setShowChatHistory(false)}
                  className="w-full flex items-center justify-center gap-2 text-gray-500 hover:text-gray-700 py-2 text-sm transition-colors"
                >
                  <ChevronLeft size={16} />
                  Thu gọn
                </button>
              </div>
            </div>
          )}
          
          {/* Toggle Chat History Button - khi sidebar bị ẩn */}
          {!showChatHistory && (
            <div className="w-16 bg-white border-r border-gray-200 flex flex-col items-center justify-start pt-6 shadow-sm">
              <button
                onClick={() => setShowChatHistory(true)}
                className="p-3 text-gray-500 hover:text-purple-600 hover:bg-purple-50 rounded-xl transition-all shadow-sm hover:shadow-md"
                title="Mở lịch sử chat"
              >
                <MessageSquare size={22} />
              </button>
              <div className="text-xs text-gray-400 mt-2 writing-mode-vertical-rl text-orientation-mixed">
                Chat History
              </div>
            </div>
          )}

          {/* Main Chat Area */}
          <div className="flex-1 flex flex-col bg-white">
            {/* Header */}
            <div className="border-b border-gray-100 bg-gradient-to-r from-white via-purple-50 to-blue-50 px-8 py-6">
              <div className="text-center max-w-6xl mx-auto">
                <h1 className="text-4xl font-bold bg-gradient-to-r from-purple-600 to-blue-600 bg-clip-text text-transparent mb-3">
                  MicroNote Chat
                </h1>
                <p className="text-sm text-gray-600 flex items-center justify-center gap-2 mb-6">
                  <Bot size={16} className="text-purple-600" />
                  Powered by LangGraph AI Agent
                </p>

                {/* Features grid - compact version */}
                <div className="grid grid-cols-6 gap-4 mt-8 max-w-5xl mx-auto">
                  {[
                    { icon: '🔍', title: 'Smart Search', desc: 'Tìm kiếm thông minh', color: 'blue' },
                    { icon: '📚', title: 'Research', desc: 'Nghiên cứu sâu', color: 'green' },
                    { icon: '💡', title: 'Examples', desc: 'Ví dụ minh hoạ', color: 'purple' },
                    { icon: '📝', title: 'Summary', desc: 'Tóm tắt nội dung', color: 'yellow' },
                    { icon: '⭐', title: 'Quality', desc: 'Đánh giá chất lượng', color: 'red' },
                    { icon: '💬', title: 'Chat', desc: 'Trò chuyện tự nhiên', color: 'gray' }
                  ].map((feature, idx) => (
                    <div key={idx} className={`bg-${feature.color}-50 hover:bg-${feature.color}-100 p-4 rounded-xl text-center transition-all transform hover:scale-105 cursor-pointer shadow-sm hover:shadow-md border border-${feature.color}-100`}>
                      <div className="text-2xl mb-2">{feature.icon}</div>
                      <div className={`text-${feature.color}-600 font-bold text-sm mb-1`}>{feature.title}</div>
                      <div className="text-gray-600 text-xs leading-tight">{feature.desc}</div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Chat messages */}
            <div className="flex-1 overflow-y-auto p-6 custom-scrollbar">
              <div className="max-w-4xl mx-auto space-y-6">
                {messages.map((msg, idx) => (
                  <div key={idx} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                    <div className={`flex items-start gap-4 max-w-[85%] ${msg.role === 'user' ? 'flex-row-reverse' : ''}`}>
                      {/* Avatar */}
                      <div className={`flex-shrink-0 w-10 h-10 rounded-full flex items-center justify-center shadow-sm ${
                        msg.role === 'user' 
                          ? 'bg-gradient-to-r from-purple-600 to-blue-600 text-white' 
                          : 'bg-gradient-to-r from-green-500 to-emerald-500 text-white'
                      }`}>
                        {msg.role === 'user' ? <User size={18} /> : <Bot size={18} />}
                      </div>
                      
                      {/* Message content */}
                      <div className={`px-5 py-4 rounded-2xl text-sm shadow-sm ${
                        msg.role === 'user' 
                          ? 'bg-gradient-to-r from-purple-600 to-blue-600 text-white rounded-tr-md' 
                          : 'bg-gray-50 text-gray-900 rounded-tl-md border border-gray-100'
                      }`}>
                        <div className="whitespace-pre-wrap leading-relaxed">
                          {msg.content}
                        </div>
                        {msg.timestamp && (
                          <div className={`text-xs mt-3 opacity-70 ${
                            msg.role === 'user' ? 'text-purple-100' : 'text-gray-500'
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
                    <div className="flex items-start gap-4">
                      <div className="flex-shrink-0 w-10 h-10 rounded-full bg-gradient-to-r from-green-500 to-emerald-500 text-white flex items-center justify-center shadow-sm">
                        <Bot size={18} />
                      </div>
                      <div className="bg-gray-50 px-5 py-4 rounded-2xl rounded-tl-md border border-gray-100">
                        <div className="flex items-center gap-3">
                          <div className="animate-spin rounded-full h-5 w-5 border-t-2 border-b-2 border-green-600"></div>
                          <span className="text-sm text-gray-600">AI đang suy nghĩ...</span>
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                <div ref={bottomRef}></div>
              </div>
            </div>

            {/* Input box */}
            <div className="border-t border-gray-100 bg-white p-6">
              <div className="max-w-4xl mx-auto">
                <div className="flex w-full shadow-lg rounded-2xl overflow-hidden border border-gray-200 bg-white">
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
                    placeholder="Hỏi tôi về bất cứ điều gì... (Enter để gửi, Shift+Enter để xuống dòng)"
                    className="flex-1 px-6 py-4 text-gray-800 focus:outline-none placeholder-gray-400 text-sm bg-transparent"
                    disabled={isLoading || !currentChatId}
                  />
                  <button
                    onClick={handleSend}
                    disabled={isLoading || !input.trim() || !currentChatId}
                    className="bg-gradient-to-r from-purple-600 to-blue-600 hover:from-purple-700 hover:to-blue-700 disabled:from-purple-300 disabled:to-blue-300 text-white px-6 flex items-center gap-2 font-semibold transition-all transform hover:scale-105"
                  >
                    <Send size={16} />
                    {isLoading ? 'Đang gửi...' : 'Gửi'}
                  </button>
                </div>
                <div className="text-xs text-gray-500 mt-3 text-center flex items-center justify-center gap-2">
                  <Bot size={14} className="text-purple-600" />
                  LangGraph AI Agent • Tự động chọn tool phù hợp
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <style jsx>{`
        .custom-scrollbar::-webkit-scrollbar {
          width: 6px;
        }
        .custom-scrollbar::-webkit-scrollbar-track {
          background: #f1f1f1;
          border-radius: 3px;
        }
        .custom-scrollbar::-webkit-scrollbar-thumb {
          background: #c1c1c1;
          border-radius: 3px;
        }
        .custom-scrollbar::-webkit-scrollbar-thumb:hover {
          background: #a8a8a8;
        }
      `}</style>
    </>
  )
}
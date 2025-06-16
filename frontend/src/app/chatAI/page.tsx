'use client'

import { useEffect, useRef, useState } from "react"
import Sidebar from '@/components/Sidebar'
import { Send } from 'lucide-react'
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
}

// ✅ Define type cho từng phần trong toolResults
interface SearchResultItem {
  content: string;
}

interface ToolResults {
  research_result?: string;
  atoms?: string[];
  summary_result?: string;
  examples_result?: string;
  search_result?: SearchResultItem[];
  external_answer?: string;
  chitchat_result?: string;
  error?: string;
}

interface AgentResponse {
  tool_results: ToolResults;
}

export default function ChatAIPage() {
  const [userId, setUserId] = useState<string | null>(null)
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [input, setInput] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const bottomRef = useRef<HTMLDivElement>(null)

  // ✅ Greeting message khi mở trang
  useEffect(() => {
    const greeting: ChatMessage = {
      role: 'agent',
      content: `👋 Xin chào! Tôi là trợ lý học tập AI của bạn.

Tôi có thể giúp bạn:

- 🔎 Tìm kiếm ghi chú trong kho kiến thức.
- ✨ Tóm tắt nội dung bài học.
- 📚 Lấy ví dụ minh họa cho khái niệm.
- 🔬 Nghiên cứu chuyên sâu chủ đề.
- 📝 Đánh giá chất lượng ghi chú.

👉 Hãy nhập yêu cầu của bạn!`
    }
    setMessages([greeting])
  }, [])

  // ✅ Decode token
  useEffect(() => {
    const token = localStorage.getItem('token')
    if (!token) {
      alert('Please login first.')
      return
    }
    const decoded: JwtPayload = jwtDecode(token)
    setUserId(decoded.sub)
  }, [])

  // ✅ Auto scroll
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  const handleSend = async () => {
    if (!input.trim() || !userId) return

    const newUserMessage: ChatMessage = { role: 'user', content: input }
    setMessages(prev => [...prev, newUserMessage])
    setInput('')
    setIsLoading(true)

    try {
      const res = await axios.post<AgentResponse>('http://localhost:8000/agent/query', {
        query: input,
        user_id: userId,
        confirmed: true
      })

      const toolResults = res.data.tool_results
      let reply = ''

      if (toolResults.research_result) {
        reply = toolResults.research_result
      } else if (toolResults.atoms) {
        reply = `Extracted ${toolResults.atoms.length} atoms.`
      } else if (toolResults.summary_result) {
        reply = toolResults.summary_result
      } else if (toolResults.examples_result) {
        reply = toolResults.examples_result
      } else if (toolResults.search_result && toolResults.search_result.length > 0) {
        reply = toolResults.search_result.map((item) => item.content).join('\n\n')
      } else if (toolResults.external_answer) {
        reply = toolResults.external_answer
      } else if (toolResults.chitchat_result) {
        reply = toolResults.chitchat_result
      } else if (toolResults.error) {
        reply = `Error: ${toolResults.error}`
      } else {
        reply = 'No result found.'
      }

      const agentMessage: ChatMessage = { role: 'agent', content: reply }
      setMessages(prev => [...prev, agentMessage])
    } catch (err) {
      console.error(err)
      setMessages(prev => [...prev, { role: 'agent', content: '❌ Error processing your request' }])
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <div className="flex h-screen bg-white text-gray-900 font-sans">
      <Sidebar todayReviewCount={3} />

      <div className="flex-1 flex flex-col items-center p-6 md:p-12 overflow-y-auto">
        <div className="w-full max-w-4xl flex flex-col h-full">

          <h1 className="text-4xl font-bold text-center mb-10 text-gray-800">MicroNote Chat</h1>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 text-center text-sm mb-12">
            {/* Bạn có thể thêm nội dung Features ở đây sau */}
            ...
          </div>

          {/* Chat messages */}
          <div className="flex-1 space-y-4 mb-10 overflow-y-auto">
            {messages.map((msg, idx) => (
              <div key={idx} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                <div className={`px-5 py-3 rounded-xl text-sm shadow-md max-w-[70%] ${
                  msg.role === 'user' ? 'bg-purple-100 text-gray-900' : 'bg-green-100 text-gray-900'
                }`}>
                  {msg.content}
                </div>
              </div>
            ))}

            {isLoading && (
              <div className="flex justify-center items-center py-3">
                <div className="animate-spin rounded-full h-6 w-6 border-t-2 border-b-2 border-purple-500"></div>
              </div>
            )}

            <div ref={bottomRef}></div>
          </div>

          {/* Input box */}
          <div className="flex justify-center sticky bottom-0 bg-white pt-4">
            <div className="flex w-full max-w-3xl shadow-md rounded-full overflow-hidden border border-gray-300">
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleSend()}
                placeholder="Type your question about MicroNote..."
                className="flex-1 px-6 py-3 text-gray-800 focus:outline-none placeholder-gray-400"
              />
              <button
                onClick={handleSend}
                className="bg-purple-600 hover:bg-purple-700 text-white px-6 flex items-center gap-2 font-semibold transition"
              >
                <Send size={16} />
                Send
              </button>
            </div>
          </div>

        </div>
      </div>
    </div>
  )
}

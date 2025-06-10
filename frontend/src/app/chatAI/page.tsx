'use client'

import { useState } from "react"
import NotionSidebar from '@/components/NotionSidebar'
import { Send } from 'lucide-react'

export default function ChatAIPage() {
  const [messages, setMessages] = useState([
    'How can I organize my notes for better microlearning?',
    'What are effective strategies to extract atoms from long notes?',
    'How do I identify knowledge gaps in my MicroNote system?'
  ])
  const [input, setInput] = useState('')

  const handleSend = () => {
    if (!input.trim()) return
    setMessages(prev => [...prev, input])
    setInput('')
  }

  return (
    <div className="flex h-screen bg-white text-gray-900 font-sans">
      <NotionSidebar todayReviewCount={3} />

      <div className="flex-1 p-8 md:p-12 overflow-y-auto flex flex-col">
        <h1 className="text-4xl font-bold text-center mb-10 text-gray-800">MicroNote Chat</h1>

        {/* Features Section */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 text-center text-sm mb-12">
          {[
            {
              title: 'Examples',
              items: [
                '"How can I break this note into smaller knowledge atoms?"',
                '"Give me tips to improve my spaced repetition schedule."',
                '"How do I review my notes more effectively?"'
              ]
            },
            {
              title: 'Capabilities',
              items: [
                'Helps you extract knowledge atoms from your notes',
                'Suggests review schedules based on your activity',
                'Identifies potential knowledge gaps in your learning'
              ]
            },
            {
              title: 'Limitations',
              items: [
                'Does not sync directly with external note apps',
                'May suggest general advice that needs customization',
                'Depends on quality of input notes to provide good feedback'
              ]
            }
          ].map((section, idx) => (
            <div key={idx}>
              <p className="font-semibold text-lg mb-3 text-gray-700">{section.title}</p>
              {section.items.map((item, i) => (
                <div
                  key={i}
                  className="bg-gray-100 hover:bg-gray-200 transition rounded-xl p-4 mb-2 shadow-sm cursor-pointer"
                >
                  {item}
                </div>
              ))}
            </div>
          ))}
        </div>

        {/* Chat Messages */}
        <div className="flex-1 space-y-4 mb-10 overflow-y-auto">
          {messages.map((msg, idx) => (
            <div
              key={idx}
              className="bg-purple-100 px-5 py-3 rounded-xl text-sm text-gray-800 shadow-sm w-fit max-w-xl"
            >
              {msg}
            </div>
          ))}
        </div>

        {/* Input Box */}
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
  )
}

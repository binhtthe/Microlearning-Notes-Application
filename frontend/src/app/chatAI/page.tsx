'use client'

import { useState } from "react"
import { Plus, MessageSquare, Sun, LogOut, User, Send } from 'lucide-react'

export default function SidebarLayout() {
  const [conversations] = useState([
    'Explain quantum computing in simple terms',
    "Got any creative ideas for a 10 year old's birthday?",
    'How do I make an HTTP request in Javascript?'
  ])

  return (
    <div className="flex h-screen bg-gray-900 text-white font-sans">
      {/* Sidebar */}
      <div className="w-64 bg-gray-800 flex flex-col justify-between p-4 border-r border-gray-700">
        <div>
          <button className="flex items-center gap-2 bg-gradient-to-r from-indigo-500 to-purple-600 hover:opacity-90 text-white px-4 py-2 rounded-xl w-full font-semibold transition">
            <Plus size={16} />
            New Thread
          </button>

          <div className="mt-6 space-y-2">
            {conversations.map((title, index) => (
              <div key={index} className="flex items-center gap-2 px-3 py-2 hover:bg-gray-700 rounded-lg cursor-pointer text-sm transition">
                <MessageSquare size={16} />
                <span className="truncate">{title}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="space-y-2 text-sm">
          <button className="flex items-center gap-2 px-3 py-2 hover:bg-gray-700 rounded-lg w-full transition">
            <Sun size={16} />
            Light Mode
          </button>

          <button className="flex items-center gap-2 px-3 py-2 hover:bg-gray-700 rounded-lg w-full transition">
            <User size={16} />
            Account
          </button>

          <button className="flex items-center gap-2 px-3 py-2 hover:bg-red-600 bg-gray-700 rounded-lg w-full transition">
            <LogOut size={16} />
            Log out
          </button>
        </div>
      </div>

      {/* Main Content */}
      <div className="flex-1 bg-gray-900 p-10 overflow-y-auto">
        <h1 className="text-4xl font-bold text-center mb-12">MicroNote Chat</h1>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 text-center text-sm">
          <div>
            <p className="font-semibold text-lg mb-3">Examples</p>
            <div className="bg-gray-700 hover:bg-gray-600 transition rounded-xl p-4 mb-2">
              &quot;Explain quantum computing in simple terms&quot;
            </div>
            <div className="bg-gray-700 hover:bg-gray-600 transition rounded-xl p-4 mb-2">
              Got any creative ideas for a 10 year old&apos;s birthday?
            </div>
            <div className="bg-gray-700 hover:bg-gray-600 transition rounded-xl p-4">
              &quot;How do I make an HTTP request in Javascript?&quot;
            </div>
          </div>

          <div>
            <p className="font-semibold text-lg mb-3">Capabilities</p>
            <div className="bg-gray-700 hover:bg-gray-600 transition rounded-xl p-4 mb-2">
              Remembers what user said earlier in the conversation
            </div>
            <div className="bg-gray-700 hover:bg-gray-600 transition rounded-xl p-4 mb-2">
              Allows user to provide follow-up corrections
            </div>
            <div className="bg-gray-700 hover:bg-gray-600 transition rounded-xl p-4">
              Trained to decline inappropriate requests
            </div>
          </div>

          <div>
            <p className="font-semibold text-lg mb-3">Limitations</p>
            <div className="bg-gray-700 hover:bg-gray-600 transition rounded-xl p-4 mb-2">
              May occasionally generate incorrect information
            </div>
            <div className="bg-gray-700 hover:bg-gray-600 transition rounded-xl p-4 mb-2">
              May produce harmful instructions or biased content
            </div>
            <div className="bg-gray-700 hover:bg-gray-600 transition rounded-xl p-4">
              Limited knowledge of world and events after 2021
            </div>
          </div>
        </div>

        <div className="mt-12 flex justify-center">
          <input 
            type="text" 
            placeholder="Send a message..."
            className="w-2/3 px-5 py-3 rounded-l-full bg-gray-800 border border-gray-600 text-white placeholder-gray-400 focus:outline-none"
          />
          <button className="px-6 py-3 rounded-r-full bg-indigo-600 hover:bg-indigo-700 text-white font-semibold flex items-center gap-2 transition">
            <Send size={16} />
            Send
          </button>
        </div>
      </div>
    </div>
  )
}

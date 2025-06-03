'use client'

import { useState } from 'react'
import { Eye, EyeOff } from 'lucide-react'

export default function ChangePassword() {
  const [showCurrent, setShowCurrent] = useState(false)
  const [showNew, setShowNew] = useState(false)
  const [showRepeat, setShowRepeat] = useState(false)

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-blue-100 via-purple-100 to-pink-100 px-4">
      <div className="backdrop-blur-xl bg-white/90 border border-white/60 rounded-2xl shadow-2xl w-full max-w-md p-8 transition-all duration-300">
        {/* Header */}
        <div className="flex justify-between items-center mb-6">
          <h2 className="text-3xl font-extrabold text-gray-800">Change Password</h2>
          <button className="text-gray-400 hover:text-gray-600 text-2xl font-bold">&times;</button>
        </div>

        {/* Form Fields */}
        <div className="space-y-5">
          {[
            { label: 'Current Password', shown: showCurrent, toggle: () => setShowCurrent(!showCurrent) },
            { label: 'New Password', shown: showNew, toggle: () => setShowNew(!showNew) },
            { label: 'Repeat Password', shown: showRepeat, toggle: () => setShowRepeat(!showRepeat) },
          ].map(({ label, shown, toggle }, idx) => (
            <div className="relative" key={idx}>
              <label className="block text-sm font-semibold text-gray-700 mb-1">{label}</label>
              <input
                type={shown ? 'text' : 'password'}
                placeholder="Enter password"
                className="w-full border border-gray-300 bg-white rounded-xl px-4 py-3 pr-10 text-sm focus:outline-none focus:ring-2 focus:ring-purple-500 transition-all shadow-sm"
              />
              <button
                type="button"
                onClick={toggle}
                className="absolute right-3 top-[38px] text-gray-500 hover:text-gray-700"
              >
                {shown ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
          ))}
        </div>

        {/* Buttons */}
        <div className="mt-8 flex justify-between items-center gap-4">
          <button className="w-full bg-gradient-to-r from-indigo-500 to-purple-500 text-white font-semibold px-6 py-3 rounded-full transition-all hover:shadow-lg">
            Save
          </button>
          <button className="w-full border border-gray-300 text-gray-700 font-medium px-6 py-3 rounded-full hover:bg-gray-100 transition-all">
            Cancel
          </button>
        </div>

        {/* Password Rules */}
       
      </div>
    </div>
  )
}

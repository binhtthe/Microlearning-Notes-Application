'use client'

import { useState } from 'react'
import Link from 'next/link'
import axios from 'axios'
import { toast } from 'react-toastify'
import { API_URL } from "@/API/URIB"

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('')
  const [loading, setLoading] = useState(false)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    if (!email) {
      toast.error('Please enter your email')
      return
    }

    try {
      setLoading(true)
      const res = await axios.post(
        `${API_URL}/auth/password-reset`,
        { email },
        {
          headers: {
            'Content-Type': 'application/json',
          },
        }
      )
      toast.success(res.data.message || 'New password sent to email.')
      setEmail('')
    } catch (error) {
      if (axios.isAxiosError(error)) {
        const msg = error.response?.data?.message || 'Reset failed'
        toast.error(msg)
      } else {
        toast.error('Something went wrong')
      }
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-blue-100 via-purple-100 to-pink-100 px-4">
      <div className="bg-white px-8 py-10 rounded-2xl shadow-2xl w-full max-w-md">
        <div className="flex flex-col items-center space-y-6">
          {/* Logo */}
          <div className="relative w-10 h-10 bg-gradient-to-br from-indigo-500 via-purple-500 to-pink-500 rounded-2xl flex items-center justify-center shadow-lg">
            <div className="relative">
              <div className="w-2 h-2 bg-white rounded-full absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2" />
              <div
                className="w-6 h-6 border border-white/60 rounded-full absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 animate-spin"
                style={{ animationDuration: '8s' }}
              />
              <div
                className="w-4 h-4 border border-white/40 rounded-full absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 rotate-45 animate-spin"
                style={{ animationDuration: '6s', animationDirection: 'reverse' }}
              />
            </div>
          </div>

          {/* Title */}
          <div className="text-center">
            <h2 className="text-2xl font-bold text-gray-800 mb-1">Forgot Password?</h2>
            <p className="text-sm text-gray-500">
              Enter the email associated with your account and we’ll send you a new password.
            </p>
          </div>

          {/* Form */}
          <form className="w-full space-y-4" onSubmit={handleSubmit}>
            <div>
              <label className="block text-sm font-medium text-gray-700">Email Address</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="mt-1 w-full border border-gray-300 rounded-lg px-4 py-2 focus:outline-none focus:ring-2 focus:ring-purple-500"
                required
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full bg-gradient-to-r from-purple-500 to-indigo-500 text-white font-semibold py-2 rounded-lg shadow-md hover:shadow-lg transition"
            >
              {loading ? 'Sending...' : 'Continue'}
            </button>
          </form>

          {/* Back to login */}
          <Link
            href="/login"
            className="text-sm text-gray-500 font-medium hover:underline transition"
          >
            Back to Login
          </Link>
        </div>
      </div>
    </div>
  )
}

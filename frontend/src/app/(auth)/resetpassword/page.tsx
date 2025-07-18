'use client'

import { useState } from 'react'
import Link from 'next/link'
import axios from 'axios'
import { toast } from 'react-toastify'
import { API_URL } from "@/API/URIB"

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('')
  const [loading, setLoading] = useState(false)
  const [emailError, setEmailError] = useState('')
  const [isEmailValid, setIsEmailValid] = useState(false)

  // Email validation function
  const validateEmail = (email: string): boolean => {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
    return emailRegex.test(email)
  }

  // Check if email exists in the system
  const checkEmailExists = async (email: string): Promise<boolean> => {
    try {
      const response = await axios.post(
        `${API_URL}/auth/check-email`,
        { email },
        {
          headers: {
            'Content-Type': 'application/json',
          },
        }
      )
      return response.data.exists
    } catch (error) {
      console.error('Error checking email:', error)
      return false
    }
  }

  // Handle email input change
  const handleEmailChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value
    setEmail(value)
    setEmailError('')
    setIsEmailValid(false)

    // Real-time validation
    if (value.length === 0) {
      setEmailError('')
      return
    }

    if (!validateEmail(value)) {
      setEmailError('Please enter a valid email address')
      return
    }

    // Check if email exists (debounced)
    const timeoutId = setTimeout(async () => {
      const exists = await checkEmailExists(value)
      if (!exists) {
        setEmailError('Email not found in our system')
      } else {
        setIsEmailValid(true)
      }
    }, 1000)

    return () => clearTimeout(timeoutId)
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    // Validate email
    if (!email.trim()) {
      setEmailError('Please enter your email address')
      toast.error('Please enter your email address')
      return
    }

    if (!validateEmail(email)) {
      setEmailError('Please enter a valid email address')
      toast.error('Please enter a valid email address')
      return
    }

    try {
      setLoading(true)
      
      // Check if email exists before sending reset request
      const emailExists = await checkEmailExists(email)
      if (!emailExists) {
        setEmailError('Email not found in our system')
        toast.error('Email not found in our system')
        return
      }

      // Send password reset request
      const res = await axios.post(
        `${API_URL}/auth/password-reset`,
        { email },
        {
          headers: {
            'Content-Type': 'application/json',
          },
        }
      )

      toast.success(res.data.message || 'Password reset instructions sent to your email.')
      setEmail('')
      setEmailError('')
      setIsEmailValid(false)
    } catch (error) {
      if (axios.isAxiosError(error)) {
        const msg = error.response?.data?.message || 'Reset failed'
        toast.error(msg)
        setEmailError(msg)
      } else {
        toast.error('Something went wrong')
        setEmailError('Something went wrong')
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
              Enter the email associated with your account and we&apos;ll send you password reset instructions.
            </p>
          </div>

          {/* Form */}
          <form className="w-full space-y-4" onSubmit={handleSubmit}>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Email Address
              </label>
              <div className="relative">
                <input
                  type="email"
                  value={email}
                  onChange={handleEmailChange}
                  placeholder="you@example.com"
                  className={`mt-1 w-full border rounded-lg px-4 py-2 pr-10 focus:outline-none focus:ring-2 transition ${
                    emailError
                      ? 'border-red-500 focus:ring-red-500'
                      : isEmailValid
                      ? 'border-green-500 focus:ring-green-500'
                      : 'border-gray-300 focus:ring-purple-500'
                  }`}
                  required
                />
                {/* Email validation icon */}
                {email && (
                  <div className="absolute inset-y-0 right-0 pr-3 flex items-center">
                    {emailError ? (
                      <svg className="h-5 w-5 text-red-500" fill="currentColor" viewBox="0 0 20 20">
                        <path
                          fillRule="evenodd"
                          d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7 4a1 1 0 11-2 0 1 1 0 012 0zm-1-9a1 1 0 00-1 1v4a1 1 0 102 0V6a1 1 0 00-1-1z"
                          clipRule="evenodd"
                        />
                      </svg>
                    ) : isEmailValid ? (
                      <svg className="h-5 w-5 text-green-500" fill="currentColor" viewBox="0 0 20 20">
                        <path
                          fillRule="evenodd"
                          d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z"
                          clipRule="evenodd"
                        />
                      </svg>
                    ) : null}
                  </div>
                )}
              </div>
              {/* Error message */}
              {emailError && (
                <p className="mt-1 text-sm text-red-600 flex items-center">
                  <svg className="w-4 h-4 mr-1" fill="currentColor" viewBox="0 0 20 20">
                    <path
                      fillRule="evenodd"
                      d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7 4a1 1 0 11-2 0 1 1 0 012 0zm-1-9a1 1 0 00-1 1v4a1 1 0 102 0V6a1 1 0 00-1-1z"
                      clipRule="evenodd"
                    />
                  </svg>
                  {emailError}
                </p>
              )}
            </div>

            <button
              type="submit"
              disabled={loading || !isEmailValid}
              className={`w-full font-semibold py-2 rounded-lg shadow-md transition ${
                loading || !isEmailValid
                  ? 'bg-gray-400 text-gray-600 cursor-not-allowed'
                  : 'bg-gradient-to-r from-purple-500 to-indigo-500 text-white hover:shadow-lg hover:from-purple-600 hover:to-indigo-600'
              }`}
            >
              {loading ? (
                <div className="flex items-center justify-center">
                  <svg className="animate-spin -ml-1 mr-2 h-4 w-4 text-white" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                  </svg>
                  Sending...
                </div>
              ) : (
                'Send Reset Instructions'
              )}
            </button>
          </form>

          {/* Back to login */}
          <Link
            href="/login"
            className="text-sm text-gray-500 font-medium hover:text-purple-600 hover:underline transition"
          >
            Back to Login
          </Link>
        </div>
      </div>
    </div>
  )
}
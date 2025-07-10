'use client'

import { Suspense } from "react"
import { useSearchParams, useRouter } from "next/navigation"
import { useState, useEffect } from "react"
import axios from "axios"
import { API_URL } from "@/API/URIB";

function VerifyCodeInner() {
  const searchParams = useSearchParams()
  const router = useRouter()

  const [email, setEmail] = useState("")
  const [code, setCode] = useState("")
  const [error, setError] = useState("")
  const [message, setMessage] = useState("")
  const [loading, setLoading] = useState(false)
  const [resendCooldown, setResendCooldown] = useState(0)

  useEffect(() => {
    // 🔄 Get email from multiple sources
    const emailFromUrl = searchParams.get("email")
    const emailFromSession = sessionStorage.getItem("verificationEmail")
    
    // Priority: URL params > sessionStorage
    const emailToUse = emailFromUrl || emailFromSession
    
    if (emailToUse) {
      setEmail(emailToUse)
      console.log("📧 Email loaded for verification:", emailToUse)
    } else {
      setError("Email is required for verification. Please go back to login.")
    }
  }, [searchParams])

  useEffect(() => {
    if (resendCooldown > 0) {
      const timer = setTimeout(() => setResendCooldown(resendCooldown - 1), 1000)
      return () => clearTimeout(timer)
    }
  }, [resendCooldown])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError("")
    setMessage("") 
    setLoading(true)

    if (!email) {
      setError("Email is required for verification")
      setLoading(false)
      return
    }

    if (!code || code.length !== 6) {
      setError("Please enter a valid 6-digit verification code")
      setLoading(false)
      return
    }

    try {
      const res = await axios.post(`${API_URL}/auth/verify`, {
        email: email.toLowerCase().trim(),
        code: code
      })
      const data = res.data
      setMessage(data.message)
      
      // 🧹 Clear sessionStorage after successful verification
      sessionStorage.removeItem("verificationEmail")
      
      setTimeout(() => router.push("/login"), 1500)
    } catch (err: unknown) {
      const axiosError = err as {
        response?: { data?: { message?: string } };
        message?: string;
      };

      const errorMessage =
        axiosError.response?.data?.message || axiosError.message || "Verification failed";
      
      setError(errorMessage);
    } finally {
      setLoading(false)
    }
  }

  const handleResend = async () => {
    if (!email || resendCooldown > 0) return
    setError("")
    setMessage("")
    
    try {
      await axios.post(`${API_URL}/auth/resend-code`, { 
        email: email.toLowerCase().trim() 
      })
      setMessage("Verification code resent to your email.")
      setResendCooldown(30)
    } catch (err: unknown) {
      const axiosError = err as {
        response?: { data?: { message?: string } };
        message?: string;
      };
      const errorMessage =
        axiosError.response?.data?.message || axiosError.message || "Failed to resend code";
      setError(errorMessage);
    }
  }

  const handleBackToLogin = () => {
    // 🧹 Clear sessionStorage when going back
    sessionStorage.removeItem("verificationEmail")
    router.push("/login")
  }

  const handleRegisterAgain = () => {
    // 🧹 Clear sessionStorage when going to register
    sessionStorage.removeItem("verificationEmail")
    router.push("/register")
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-blue-100 via-purple-100 to-pink-100 px-4">
      <div className="bg-white/90 backdrop-blur-md border border-white/50 shadow-2xl rounded-2xl p-8 w-full max-w-md">
        <h1 className="text-3xl font-bold text-gray-800 mb-2">Enter Verification Code</h1>
        <p className="text-sm text-gray-600 mb-4">
          We&apos;ve sent a verification code to your email address.
        </p>

        <div className="bg-gray-100 text-sm text-gray-700 p-4 rounded-lg mb-6">
          <p className="text-gray-500 mb-1">Recipient:</p>
          <p className="font-medium break-words">{email || "[Loading...]"}</p>
        </div>

        {error && (
          <div className="text-red-500 text-sm mb-3 p-3 bg-red-50 rounded-lg border border-red-200">
            {error}
          </div>
        )}
        
        {message && (
          <div className="text-green-600 text-sm mb-3 p-3 bg-green-50 rounded-lg border border-green-200">
            {message}
          </div>
        )}

        <form onSubmit={handleSubmit} className="flex flex-col gap-3 mb-5">
          <input
            type="text"
            placeholder="Enter 6-digit code"
            value={code}
            onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
            maxLength={6}
            required
            className="w-full border border-gray-300 rounded-xl px-4 py-3 bg-white text-sm shadow-sm text-center text-lg font-mono focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
          />
          <button
            type="submit"
            disabled={loading || code.length !== 6 || !email}
            className="bg-gradient-to-br from-indigo-500 to-purple-500 text-white font-medium px-6 py-3 rounded-xl hover:shadow-lg transition disabled:opacity-40 disabled:cursor-not-allowed"
          >
            {loading ? "Verifying..." : "Verify Email"}
          </button>
        </form>

        <div className="text-sm text-gray-600 text-center mb-4">
          <button
            onClick={handleResend}
            disabled={resendCooldown > 0 || !email}
            className="text-indigo-600 font-medium hover:underline disabled:opacity-40 disabled:cursor-not-allowed"
          >
            {resendCooldown > 0 ? `Resend in ${resendCooldown}s` : "Resend Code"}
          </button>
        </div>

        <div className="flex gap-2 text-center text-sm">
          <button
            onClick={handleBackToLogin}
            className="flex-1 text-indigo-600 hover:underline py-2"
          >
            Back to Login
          </button>
          <span className="text-gray-400">•</span>
          <button
            onClick={handleRegisterAgain}
            className="flex-1 text-gray-600 hover:underline py-2"
          >
            Register Again
          </button>
        </div>

        <div className="mt-6 p-3 bg-blue-50 rounded-lg border border-blue-200">
          <p className="text-xs text-blue-800">
            <strong>Note:</strong> Your verification code will remain valid for 30 minutes. 
            You can verify your email at any time using the code sent to your inbox.
          </p>
        </div>
      </div>
    </div>
  )
}

export default function VerifyPage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-blue-100 via-purple-100 to-pink-100">
        <div className="bg-white/90 backdrop-blur-md border border-white/50 shadow-2xl rounded-2xl p-8">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-indigo-600 mx-auto"></div>
          <p className="text-center text-gray-600 mt-4">Loading verification page...</p>
        </div>
      </div>
    }>
      <VerifyCodeInner />
    </Suspense>
  )
}
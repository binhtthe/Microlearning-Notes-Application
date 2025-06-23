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
  const [expirySeconds, setExpirySeconds] = useState(30 * 60) // 30 minutes in seconds
  const [isExpired, setIsExpired] = useState(false)

  useEffect(() => {
    const emailParam = searchParams.get("email")
    if (emailParam) setEmail(emailParam)
    else setError("Email is required.")
  }, [searchParams])

  useEffect(() => {
    if (resendCooldown > 0) {
      const timer = setTimeout(() => setResendCooldown(resendCooldown - 1), 1000)
      return () => clearTimeout(timer)
    }
  }, [resendCooldown])

  useEffect(() => {
    if (expirySeconds > 0) {
      const timer = setTimeout(() => setExpirySeconds(expirySeconds - 1), 1000)
      return () => clearTimeout(timer)
    } else if (expirySeconds === 0 && !isExpired) {
      setIsExpired(true)
      setError("Verification time expired. Your registration has been cancelled.")
    }
  }, [expirySeconds, isExpired])

  const formatTime = (seconds: number) => {
    const minutes = Math.floor(seconds / 60)
    const remainingSeconds = seconds % 60
    return `${minutes}:${remainingSeconds.toString().padStart(2, '0')}`
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError("")
    setMessage("") 
    setLoading(true)

    if (isExpired) {
      setError("Verification time expired. Please register again.")
      setLoading(false)
      return
    }

    try {
      const res = await axios.post(`${API_URL}/auth/verify`, {
        email: email,
        code: code
      })
      const data = res.data
      setMessage(data.message)
      setTimeout(() => router.push("/login"), 1500)
   } catch (err: unknown) {
  const axiosError = err as {
    response?: { data?: { message?: string } };
    message?: string;
  };

  const errorMessage =
    axiosError.response?.data?.message || axiosError.message || "Verification failed";

  // Check if the error indicates account was deleted due to expiration
  if (errorMessage.includes("expired") || errorMessage.includes("cancelled")) {
    setIsExpired(true);
    setError(errorMessage);
  } else {
    setError(errorMessage);
  }
} finally {
      setLoading(false)
    }
  }

  const handleResend = async () => {
    if (!email || resendCooldown > 0 || isExpired) return
    setError("")
    setMessage("")
    
    try {
      await axios.post(`${API_URL}/auth/resend-code`, { email: email })
      setMessage("Verification code resent to your email.")
      setResendCooldown(30)
      setExpirySeconds(30 * 60) // Reset to 30 minutes
      setIsExpired(false)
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

  const handleRegisterAgain = () => {
    router.push("/register")
  }

  if (isExpired) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-red-100 via-orange-100 to-yellow-100 px-4">
        <div className="bg-white/90 backdrop-blur-md border border-white/50 shadow-2xl rounded-2xl p-8 w-full max-w-md text-center">
          <div className="mb-6">
            <div className="mx-auto w-16 h-16 bg-red-100 rounded-full flex items-center justify-center mb-4">
              <svg className="w-8 h-8 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            </div>
            <h1 className="text-2xl font-bold text-gray-800 mb-2">Verification Expired</h1>
            <p className="text-sm text-gray-600 mb-4">
              Your verification time has expired and your registration has been cancelled for security reasons.
            </p>
          </div>

          {error && <p className="text-red-500 text-sm mb-4 p-3 bg-red-50 rounded-lg">{error}</p>}

          <button
            onClick={handleRegisterAgain}
            className="w-full bg-gradient-to-br from-indigo-500 to-purple-500 text-white font-medium px-6 py-3 rounded-xl hover:shadow-lg transition"
          >
            Register Again
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-blue-100 via-purple-100 to-pink-100 px-4">
      <div className="bg-white/90 backdrop-blur-md border border-white/50 shadow-2xl rounded-2xl p-8 w-full max-w-md">
        <h1 className="text-3xl font-bold text-gray-800 mb-2">Enter Verification Code</h1>
        <p className="text-sm text-gray-600 mb-4">
          We&apos;ve sent a code to your email. It will expire in{" "}
          <span className={`font-semibold ${expirySeconds < 300 ? 'text-red-600' : 'text-green-600'}`}>
            {formatTime(expirySeconds)}
          </span>.
        </p>

        <div className="bg-gray-100 text-sm text-gray-700 p-4 rounded-lg mb-6">
          <p className="text-gray-500 mb-1">Recipient:</p>
          <p className="font-medium break-words">{email || "[unknown]"}</p>
        </div>

        {expirySeconds < 300 && expirySeconds > 0 && (
          <div className="bg-orange-50 border border-orange-200 text-orange-800 text-sm p-3 rounded-lg mb-4">
            ⚠️ Warning: Your verification will expire soon! After expiration, your account will be deleted.
          </div>
        )}

        {error && <p className="text-red-500 text-sm mb-3 p-3 bg-red-50 rounded-lg">{error}</p>}
        {message && <p className="text-green-600 text-sm mb-3 p-3 bg-green-50 rounded-lg">{message}</p>}

        <form onSubmit={handleSubmit} className="flex flex-col gap-3 mb-5">
          <input
            type="text"
            placeholder="Enter 6-digit code"
            value={code}
            onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
            maxLength={6}
            required
            disabled={isExpired}
            className="w-full border border-gray-300 rounded-xl px-4 py-3 bg-white text-sm shadow-sm text-center text-lg font-mono disabled:bg-gray-100"
          />
          <button
            type="submit"
            disabled={loading || isExpired || expirySeconds <= 0 || code.length !== 6}
            className="bg-gradient-to-br from-indigo-500 to-purple-500 text-white font-medium px-6 py-3 rounded-xl hover:shadow-lg transition disabled:opacity-40 disabled:cursor-not-allowed"
          >
            {loading ? "Verifying..." : "Verify Email"}
          </button>
        </form>

        <div className="text-sm text-gray-600 text-center">
          <button
            onClick={handleResend}
            disabled={resendCooldown > 0 || isExpired}
            className="text-indigo-600 font-medium hover:underline disabled:opacity-40 disabled:cursor-not-allowed"
          >
            {resendCooldown > 0 ? `Resend in ${resendCooldown}s` : "Resend Code"}
          </button>
        </div>

        <div className="text-center mt-4">
          <button
            onClick={handleRegisterAgain}
            className="text-gray-600 text-sm hover:underline"
          >
            Back to Registration
          </button>
        </div>
      </div>
    </div>
  )
}

export default function VerifyPage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-indigo-600"></div>
      </div>
    }>
      <VerifyCodeInner />
    </Suspense>
  )
}
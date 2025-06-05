'use client'

import { Suspense } from "react"
import { useSearchParams, useRouter } from "next/navigation"
import { useState, useEffect } from "react"
import axios from "axios"
import { API_URL } from "../../../API/URlB"

function VerifyCodeInner() {
  const searchParams = useSearchParams()
  const router = useRouter()

  const [email, setEmail] = useState("")
  const [code, setCode] = useState("")
  const [error, setError] = useState("")
  const [message, setMessage] = useState("")
  const [loading, setLoading] = useState(false)
  const [resendCooldown, setResendCooldown] = useState(0)
  const [expirySeconds, setExpirySeconds] = useState(30)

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
    }
  }, [expirySeconds])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError("")
    setMessage("") 
    setLoading(true)

    try {
      const res = await axios.post(`${API_URL}/auth/verify`, {
        email: email,
        code: code
      })
      const data = res.data
      setMessage(data.message)
      setTimeout(() => router.push("/login"), 1500)
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed"
      setError(msg)
    } finally {
      setLoading(false)
    }
  }

  const handleResend = async () => {
    if (!email || resendCooldown > 0) return
    setError("")
    setMessage("")
    try {
      await axios.post(`${API_URL}/auth/resend-code`, { email: email })
      setMessage("Verification code resent to your email.")
      setResendCooldown(30)
      setExpirySeconds(30)
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed"
      setError(msg)
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-blue-100 via-purple-100 to-pink-100 px-4">
      <div className="bg-white/90 backdrop-blur-md border border-white/50 shadow-2xl rounded-2xl p-8 w-full max-w-md">
        <h1 className="text-3xl font-bold text-gray-800 mb-2">Enter Verification Code</h1>
        <p className="text-sm text-gray-600 mb-4">
          We&apos;ve sent a code to your email. It will expire in <span className="font-semibold">{expirySeconds}s</span>.
        </p>

        <div className="bg-gray-100 text-sm text-gray-700 p-4 rounded-lg mb-6">
          <p className="text-gray-500 mb-1">Recipient:</p>
          <p className="font-medium break-words">{email || "[unknown]"}</p>
        </div>

        {error && <p className="text-red-500 text-sm mb-3">{error}</p>}
        {message && <p className="text-green-600 text-sm mb-3">{message}</p>}

        <form onSubmit={handleSubmit} className="flex flex-col gap-3 mb-5">
          <input
            type="text"
            placeholder="Enter code"
            value={code}
            onChange={(e) => setCode(e.target.value)}
            maxLength={6}
            required
            className="w-full border border-gray-300 rounded-xl px-4 py-2 bg-white text-sm shadow-sm"
          />
          <button
            type="submit"
            disabled={loading || expirySeconds <= 0}
            className="bg-gradient-to-br from-indigo-500 to-purple-500 
 text-white font-medium px-6 py-2 rounded-xl hover:shadow-lg transition disabled:opacity-40"
          >
            {loading ? "Verifying..." : "Verify"}
          </button>
        </form>

        <div className="text-sm text-gray-600 text-center">
          <button
            onClick={handleResend}
            disabled={resendCooldown > 0}
            className="text-indigo-600 font-medium hover:underline disabled:opacity-40"
          >
            {resendCooldown > 0 ? `Resend in ${resendCooldown}s` : "Resend by mail"}
          </button>
        </div>
      </div>
    </div>
  )
}

// ✅ Dùng VerifyCodeInner tại đây
export default function VerifyPage() {
  return (
    <Suspense fallback={<p className="text-center">Loading...</p>}>
      <VerifyCodeInner />
    </Suspense>
  )
}

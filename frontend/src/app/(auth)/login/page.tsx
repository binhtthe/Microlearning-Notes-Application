'use client'

import { useState } from "react"
import { useRouter } from "next/navigation"
import { Eye, EyeOff } from 'lucide-react'
import Link from "next/link"
import Image from "next/image"

export default function LoginPage() {
  const router = useRouter()
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState("")

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setError("")

    try {
      const res = await fetch("http://localhost:3000/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      })

      const data = await res.json()

      if (!res.ok) {
        throw new Error(data.message || "Login failed")
      }

      localStorage.setItem("token", data.token)
      localStorage.setItem("refreshToken", data.refreshToken)
      router.push("/")
    } catch (err) {
      if (err instanceof Error) {
        setError(err.message)
      } else {
        setError("An unexpected error occurred.")
      }
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-blue-100 via-purple-100 to-pink-100">
      <div className="w-full max-w-md bg-white p-8 rounded-2xl shadow-xl">
        <h2 className="text-2xl font-bold text-center text-gray-900">Welcome To MicroNotes</h2>
        <br />

        <form className="space-y-4" onSubmit={handleSubmit}>
          <div>
            <label className="block text-sm font-medium text-gray-700">Email Address</label>
            <input
              type="email"
              placeholder="Enter your email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="mt-1 w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
              required
            />
          </div>

          <div className="relative">
            <label className="block text-sm font-medium text-gray-700">Password</label>
            <input
              type={showPassword ? "text" : "password"}
              placeholder="Enter your password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="mt-1 w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
              required
            />
            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              className="absolute right-3 bottom-2 text-gray-500"
            >
              {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
            </button>
          </div>

          {error && <p className="text-sm text-red-500">{error}</p>}

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-gradient-to-r from-indigo-500 to-purple-500 text-white py-2 rounded-xl shadow-lg hover:shadow-xl transition"
          >
            {loading ? "Signing In..." : "Sign In"}
          </button>
        </form>

        <div className="text-center mt-3 text-sm text-blue-600">
          <Link href="/resetpassword">🔒 Forget Password?</Link>
        </div>

        <br />

        <p className="mt-4 text-center text-sm text-gray-600">
          Don&apos;t have an account?{' '}
          <Link href="/register" className="text-indigo-600 font-medium hover:underline">
            Sign up
          </Link>
        </p>

        <div className="mt-6 flex items-center justify-center text-gray-400 text-sm">
          <span className="border-t border-gray-300 w-1/5"></span>
          <span className="px-2">Or continue with</span>
          <span className="border-t border-gray-300 w-1/5"></span>
        </div>

        <div className="mt-4 flex justify-center gap-6">
          <button className="flex items-center gap-2 border px-4 py-2 rounded-lg shadow-sm hover:shadow-md transition">
            <Image src="/google_logo.png" alt="Google" width={20} height={20} />
            <span className="text-sm text-gray-700">Google</span>
          </button>
          <button className="flex items-center gap-2 border px-4 py-2 rounded-lg shadow-sm hover:shadow-md transition">
            <Image src="/face-loo.png" alt="Facebook" width={20} height={20} />
            <span className="text-sm text-gray-700">Facebook</span>
          </button>
        </div>
      </div>
    </div>
  )
}

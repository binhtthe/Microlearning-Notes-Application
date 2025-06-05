'use client'

import { useState } from "react"
import { useRouter } from "next/navigation"
import axios from "axios"
import { Eye, EyeOff } from 'lucide-react'
import Link from "next/link"
import { GoogleLogin } from '@react-oauth/google'
import { CredentialResponse } from '@react-oauth/google'
import { API_URL } from "../../../API/URlB"

export default function LoginPage() {
  const router = useRouter()
  const [Email, setEmail] = useState("")
  const [Password, setPassword] = useState("")
  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState("")

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    setLoading(true)
    setError("")

    try {
      const res = await axios.post(`${API_URL}/auth/login`, {
        Email,
        Password,
      }, {
        headers: {
          "Content-Type": "application/json"
        }
      })

      const data = res.data
      localStorage.setItem("userRole", data.role)
      localStorage.setItem("token", data.token)
      localStorage.setItem("refreshToken", data.refreshToken)

      router.push(data.role === "vip" ? "/premium" : "/home")
    } catch (err: unknown) {
      if (axios.isAxiosError(err) && err.response) {
        setError(err.response.data.message || "Login failed")
      } else {
        setError("An unexpected error occurred.")
      }
    } finally {
      setLoading(false)
    }
  }

  const handleGoogleSuccess = async (credentialResponse: CredentialResponse) => {
    try {
      const res = await axios.post(`${API_URL}/auth/google-login`, {
        credential: credentialResponse.credential,
      })

      const data = res.data
      localStorage.setItem("userRole", data.role)
      localStorage.setItem("token", data.token)
      localStorage.setItem("refreshToken", data.refreshToken)

      router.push(data.role === "vip" ? "/premium" : "/home")
    } catch (error) {
      console.error("Google login failed", error)
      setError("Google login failed.")
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-blue-100 via-purple-100 to-pink-100 px-4 py-10">
      <div className="flex w-full max-w-6xl backdrop-blur-md bg-white/90 border border-white/60 rounded-3xl shadow-2xl overflow-hidden">
        
        {/* Left Side */}
        <div className="w-1/2 bg-gradient-to-br from-indigo-500 to-purple-600 text-white px-10 py-16 flex flex-col justify-center rounded-l-3xl">
          <h1 className="text-5xl lg:text-6xl font-bold leading-tight mb-6">
            Learn Faster with
            <span className="block bg-gradient-to-r from-yellow-300 via-pink-400 to-purple-500 bg-clip-text text-transparent">
              Knowledge Atoms
            </span>
          </h1>
          <p className="text-base leading-relaxed mb-8 text-white/90">
            Transform complex subjects into digestible knowledge atoms. Master any topic through spaced repetition and AI-powered personalization.
          </p>
          <Link href="/register">
            <button className="bg-white text-indigo-600 font-semibold px-8 py-3 rounded-full hover:bg-purple-100 transition duration-300">
              SIGN UP NOW
            </button>
          </Link>
        </div>

        {/* Right Side */}
        <div className="w-1/2 px-10 py-14">
    

          <h2 className="text-3xl font-bold text-center text-indigo-700 mb-2">Welcome Back!</h2>
          <p className="text-sm text-center text-gray-600 mb-6">Log in to your account to continue</p>

          <form className="space-y-6" onSubmit={handleSubmit}>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Email</label>
              <input
                type="email"
                placeholder="Enter your email"
                value={Email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-4 py-3 bg-white border border-gray-300 rounded-xl shadow-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 transition"
                required
              />
            </div>

            <div className="relative">
              <label className="block text-sm font-medium text-gray-700 mb-1">Password</label>
              <input
                type={showPassword ? "text" : "password"}
                placeholder="Enter your password"
                value={Password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full px-4 py-3 bg-white border border-gray-300 rounded-xl shadow-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 transition"
                required
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-4 bottom-3 text-gray-500"
              >
                {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>

            {error && <p className="text-sm text-red-500">{error}</p>}

            <div className="text-right text-sm">
              <Link href="/resetpassword" className="text-blue-600 hover:underline">
                Forgot your password?
              </Link>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full bg-gradient-to-br from-indigo-500 to-purple-500 
  text-white py-3 rounded-xl font-semibold hover:opacity-90 transition duration-300 shadow-md"
            >
              {loading ? "Signing In..." : "LOG IN"}
            </button>
          </form>

          <p className="mt-6 text-center text-sm text-gray-600">
            Don’t have an account?{" "}
            <Link href="/register" className="text-indigo-600 font-medium hover:underline">
              sign up
            </Link>
          </p>

          <div className="mt-6 flex items-center justify-center text-gray-400 text-sm">
            <span className="border-t border-gray-300 w-1/5"></span>
            <span className="px-2">Or continue with</span>
            <span className="border-t border-gray-300 w-1/5"></span>
          </div>

         <div className="mt-6 flex justify-center">
           <div style={{ transform: "scale(1.2)", transformOrigin: "center" }}>
             <GoogleLogin
                onSuccess={(credentialResponse) => handleGoogleSuccess(credentialResponse)}
                onError={() => setError("Google login failed.")}
                 locale="en"
             />
           </div>
            </div>




        </div>
      </div>
    </div>
  )
}

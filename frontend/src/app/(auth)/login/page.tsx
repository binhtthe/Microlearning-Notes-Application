'use client'
import { API_URL } from "../../../API/URlB"
import { useState } from "react"
import { useRouter } from "next/navigation"
import { Eye, EyeOff } from 'lucide-react'
import Link from "next/link"
import axios from "axios"
import { GoogleLogin } from '@react-oauth/google'
import { CredentialResponse } from '@react-oauth/google'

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

      // const rawData = res.data
      // const data = typeof rawData.body === "string" ? JSON.parse(rawData.body) : rawData.body
      const data = res.data; // ✅ Đây mới là object chứa token, role, v.v.
      console.log("Login response:", data);
      console.log("Login response:", res.data); 

      localStorage.setItem("userRole", data.role)
      localStorage.setItem("token", data.token)
      localStorage.setItem("refreshToken", data.refreshToken)

      router.push(data.role === "vip" ? "/premium" : "/home")
    } catch (err: unknown) {
  if (axios.isAxiosError(err) && err.response) {
    setError(err.response.data.message || "Login failed");
  } else {
    setError("An unexpected error occurred.");
  }
}
 finally {
      setLoading(false)
    }
  }

const handleGoogleSuccess = async (credentialResponse: CredentialResponse) => {
  try {
    const res = await axios.post(`${API_URL}/auth/google-login`, {
      credential: credentialResponse.credential,
    });

    console.log("Google login response:", res.data);

    const data = res.data;

    localStorage.setItem("userRole", data.role);
    localStorage.setItem("token", data.token);
    localStorage.setItem("refreshToken", data.refreshToken);

    router.push(data.role === "vip" ? "/premium" : "/home"); 
  } catch (error) {
    console.error("Google login failed", error);
    setError("Google login failed.");
  }
};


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
              value={Email}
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
              value={Password}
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

        <div className="mt-4 flex justify-center">
          <GoogleLogin
          onSuccess={(credentialResponse) => handleGoogleSuccess(credentialResponse)}
          onError={() => setError("Google login failed.")}
/>
        </div>
      </div>
    </div>
  )
}

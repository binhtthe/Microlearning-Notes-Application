'use client'
import { useState } from "react"
import { useRouter } from "next/navigation"
import axios from "axios"
import { API_URL } from "../../../API/URlB"
import Link from "next/link"
import { CredentialResponse } from '@react-oauth/google'
import { GoogleLogin } from '@react-oauth/google'
import { Eye, EyeOff } from 'lucide-react'


export default function RegisterPage() {
  const router = useRouter()

  const [form, setForm] = useState({
    email: "",
    password: "",
    confirmPassword: "",
    firstName: "",
    lastName: ""
  })

  const [error, setError] = useState("")
  const [loading, setLoading] = useState(false)
  const [showPassword, setShowPassword] = useState(false)
const [showConfirmPassword, setShowConfirmPassword] = useState(false)


  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target
    setForm(prev => ({ ...prev, [name]: value }))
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


  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    setError("")

    const { email, password, confirmPassword, firstName, lastName } = form

    if (password !== confirmPassword) {
      setError("Passwords do not match.")
      return
    }

    try {
      setLoading(true)
      const res = await axios.post(`${API_URL}/auth/register`, {
        Email: email,
        Password: password,
        FirstName: firstName,
        LastName: lastName
      })
      const data = res.data
      alert(data.message)
      router.push(`/verify?email=${email}`)
    } catch (err: unknown) {
  const msg = err instanceof Error ? err.message : "Registration failed"
  setError(msg)
} finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-blue-100 via-purple-100 to-pink-100 px-4 py-10">
      <div className="bg-white rounded-3xl shadow-xl w-full max-w-2xl p-8 md:p-12">
        <h2 className="text-4xl font-extrabold text-center text-gray-800 mb-2">Create Account</h2>
        <p className="text-center text-sm text-gray-500 mb-8">Join us and start your learning journey</p>

        {error && <p className="text-red-500 text-sm text-center mb-4">{error}</p>}

        <form className="space-y-6" onSubmit={handleSubmit}>
          <div>
            <label htmlFor="email" className="text-sm font-medium text-gray-700 block mb-1">Email address</label>
            <input
              id="email"
              name="email"
              type="email"
              value={form.email}
              onChange={handleChange}
              required
              placeholder="you@example.com"
              className="w-full border bg-gray-50 rounded-xl px-5 py-3 text-sm shadow-sm"
            />
          </div>

          <div className="flex flex-col md:flex-row gap-4">
            <div className="w-full">
              <label htmlFor="firstName" className="text-sm font-medium text-gray-700 block mb-1">First Name</label>
              <input
                id="firstName"
                name="firstName"
                type="text"
                value={form.firstName}
                onChange={handleChange}
                required
                placeholder="First Name"
                className="w-full border bg-gray-50 rounded-xl px-5 py-3 text-sm shadow-sm"
              />
            </div>

            <div className="w-full">
              <label htmlFor="lastName" className="text-sm font-medium text-gray-700 block mb-1">Last Name</label>
              <input
                id="lastName"
                name="lastName"
                type="text"
                value={form.lastName}
                onChange={handleChange}
                required
                placeholder="Last Name"
                className="w-full border bg-gray-50 rounded-xl px-5 py-3 text-sm shadow-sm"
              />
            </div>
          </div>

          <div className="flex flex-col md:flex-row gap-4">
  {/* Password */}
  <div className="w-full">
  <label htmlFor="password" className="text-sm font-medium text-gray-700 block mb-1">Password</label>

  <div className="relative">
    <input
      id="password"
      name="password"
      type={showPassword ? "text" : "password"}
      value={form.password}
      onChange={handleChange}
      required
      placeholder="Password"
      className="w-full border bg-blue-50 rounded-xl px-5 py-3 text-sm shadow-sm pr-12"
    />
    <button
      type="button"
      onClick={() => setShowPassword(!showPassword)}
      className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-500"
    >
      {showPassword ? <EyeOff size={20} /> : <Eye size={20} />}
    </button>
  </div>
</div>

{/* Confirm Password */}
<div className="w-full">
  <label htmlFor="confirmPassword" className="text-sm font-medium text-gray-700 block mb-1">Confirm Password</label>

  <div className="relative">
    <input
      id="confirmPassword"
      name="confirmPassword"
      type={showConfirmPassword ? "text" : "password"}
      value={form.confirmPassword}
      onChange={handleChange}
      required
      placeholder="Confirm Password"
      className="w-full border bg-blue-50 rounded-xl px-5 py-3 text-sm shadow-sm pr-12"
    />
    <button
      type="button"
      onClick={() => setShowConfirmPassword(!showConfirmPassword)}
      className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-500"
    >
      {showConfirmPassword ? <EyeOff size={20} /> : <Eye size={20} />}
    </button>
  </div>
</div>

</div>


          <p className="text-xs text-center text-gray-500">
            Password must be at least 8 characters and include letters, numbers, and symbols.
          </p>

          <button type="submit" disabled={loading}
            className="w-full bg-gradient-to-r from-indigo-500 to-purple-600 text-white text-lg font-semibold py-3 rounded-xl shadow-md transition duration-300">
            {loading ? "Registering..." : "Register"}
          </button>
        </form>

        <div className="text-center mt-6 text-sm text-gray-600">
          Already have an account?{" "}
          <Link href="/login" className="text-indigo-600 font-semibold hover:underline">
            Sign in
          </Link>
        </div>

        <div className="mt-8">
          <div className="flex items-center justify-center text-gray-400 text-sm mb-4">
            <span className="border-t border-gray-300 w-1/5"></span>
            <span className="px-3">Or continue with</span>
            <span className="border-t border-gray-300 w-1/5"></span>
          </div>

         <div className="mt-6 flex justify-center">
           <div style={{ transform: "scale(1.2)", transformOrigin: "center" }}>
             <GoogleLogin
                onSuccess={(credentialResponse) => handleGoogleSuccess(credentialResponse)}
                onError={() => setError("Google login failed.")}
             />
           </div>
            </div>

        </div>
      </div>
    </div>
  )
}

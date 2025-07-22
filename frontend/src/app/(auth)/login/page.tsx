'use client'

import { useState } from "react"
import { useRouter } from "next/navigation"
import axios from "axios"
import { Eye, EyeOff, AlertCircle, Mail } from 'lucide-react'
import Link from "next/link"
import { GoogleLogin } from '@react-oauth/google'
import { CredentialResponse } from '@react-oauth/google'
import { API_URL } from "@/API/URIB";

interface FormErrors {
  email?: string;
  password?: string;
}

export default function LoginPage() {
  const router = useRouter()
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState("")
  const [formErrors, setFormErrors] = useState<FormErrors>({})
  const [isEmailChecking, setIsEmailChecking] = useState(false)
  const [showVerificationPrompt, setShowVerificationPrompt] = useState(false)
  const [userEmail, setUserEmail] = useState("")

  // Validation functions
  const validateEmail = (email: string): string | null => {
    const emailRegex = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/
    
    const validTLDs = [
      'com', 'org', 'net', 'edu', 'gov', 'mil', 'int', 'co', 'io', 'ai',
      'us', 'uk', 'ca', 'au', 'de', 'fr', 'jp', 'cn', 'in', 'br', 'mx',
      'info', 'biz', 'name', 'pro', 'museum', 'coop', 'aero', 'jobs',
      'mobi', 'travel', 'tel', 'asia', 'cat', 'post', 'xxx', 'arpa',
      'vn', 'sg', 'my', 'th', 'ph', 'id', 'kr', 'tw', 'hk', 'mo'
    ]
    
    if (!email) return "Email is required"
    if (email.length > 254) return "Email address is too long"
    if (!emailRegex.test(email)) return "Please enter a valid email address"
    
    // Check TLD validity
    const domain = email.split('@')[1]
    if (domain) {
      const tld = domain.split('.').pop()?.toLowerCase()
      if (tld && !validTLDs.includes(tld)) {
        return "Please enter an email with a valid domain"
      }
    }
    
    return null
  }

  const validatePassword = (password: string): string | null => {
    if (!password) return "Password is required"
    if (password.length < 8) return "Password must be at least 8 characters long"
    if (password.length > 128) return "Password is too long"  
    return null
  }

  const validateForm = (): boolean => {
    const errors: FormErrors = {}

    const emailError = validateEmail(email)
    if (emailError) errors.email = emailError

    const passwordError = validatePassword(password)
    if (passwordError) errors.password = passwordError

    setFormErrors(errors)
    return Object.keys(errors).length === 0
  }

  const checkEmailExists = async (email: string) => {
    if (!email || validateEmail(email)) return

    try {
      setIsEmailChecking(true)
      const response = await axios.post(`${API_URL}/auth/check-email`, { email })
      
      if (!response.data.exists) {
        setFormErrors(prev => ({ 
          ...prev, 
          email: "No account found with this email address" 
        }))
      } else {
        // Email exists, clear error
        setFormErrors(prev => {
          const newErrors = { ...prev }
          delete newErrors.email
          return newErrors
        })
      }
    } catch (error) {
      console.error("Error checking email:", error)
      // Don't show error for email check failure, let user proceed
    } finally {
      setIsEmailChecking(false)
    }
  }

  const handleChange = (field: 'email' | 'password', value: string) => {
    if (field === 'email') {
      setEmail(value)
    } else {
      setPassword(value)
    }

    // Clear specific field error when user starts typing
    if (formErrors[field]) {
      setFormErrors(prev => {
        const newErrors = { ...prev }
        delete newErrors[field]
        return newErrors
      })
    }

    // Clear general error
    if (error) setError("")
  }

  const handleEmailBlur = () => {
    const emailError = validateEmail(email)
    if (emailError) {
      setFormErrors(prev => ({ ...prev, email: emailError }))
    } else {
      checkEmailExists(email)
    }
  }

  const handlePasswordBlur = () => {
    const passwordError = validatePassword(password)
    if (passwordError) {
      setFormErrors(prev => ({ ...prev, password: passwordError }))
    }
  }

  const handleGoToVerification = () => {
    // Store email in sessionStorage for verification page
    sessionStorage.setItem("verificationEmail", userEmail)
    router.push("/verify")
  }

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    setError("")
    setShowVerificationPrompt(false)

    if (!validateForm()) {
      return
    }

    setLoading(true)

    try {
      const res = await axios.post(`${API_URL}/auth/login`, {
        email: email.toLowerCase().trim(),
        password: password,
      }, {
        headers: {
          "Content-Type": "application/json"
        }
      })

      const data = res.data

      // ✅ Login successful - email verified
      if (!data.requiresVerification) {
        localStorage.setItem("userRole", data.role || "user")
        localStorage.setItem("token", data.token)
        localStorage.setItem("refreshToken", data.refreshToken)

        console.log("Login successful:", data.message)
        // Lấy redirect từ URL nếu có
        const params = typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null;
        const redirectUrl = params?.get('redirect');
        if (redirectUrl) {
          window.location.href = redirectUrl;
        } else {
          router.push(data.role === "vip" ? "/premium" : "/home");
        }
      }
    } catch (err: unknown) {
      if (axios.isAxiosError(err) && err.response) {
        const errorData = err.response.data
        
        // 🔐 Email verification required
        if (err.response.status === 403 && errorData.requiresVerification) {
          setUserEmail(errorData.email || email.toLowerCase().trim())
          setShowVerificationPrompt(true)
          setError("")
        } else {
          // Other errors
          const errorMessage = errorData.message || "Login failed"
          setError(errorMessage)
        }
      } else {
        setError("An unexpected error occurred. Please try again.")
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
      localStorage.setItem("userRole", data.role || "user")
      localStorage.setItem("token", data.token)
      localStorage.setItem("refreshToken", data.refreshToken)

      console.log("Google login successful")
      // Lấy redirect từ URL nếu có
      const params = typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null;
      const redirectUrl = params?.get('redirect');
      if (redirectUrl) {
        window.location.href = redirectUrl;
      } else {
        router.push(data.role === "vip" ? "/premium" : "/home");
      }
    } catch (error) {
      console.error("Google login failed", error)
      setError("Google login failed. Please try again.")
    }
  }

  // 🔐 Email Verification Prompt Component
  if (showVerificationPrompt) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-blue-100 via-purple-100 to-pink-100 px-4 py-10">
        <div className="w-full max-w-md backdrop-blur-md bg-white/90 border border-white/60 rounded-3xl shadow-2xl p-8">
          <div className="text-center">
            <div className="mx-auto flex items-center justify-center w-16 h-16 bg-yellow-100 rounded-full mb-4">
              <Mail className="w-8 h-8 text-yellow-600" />
            </div>
            <h2 className="text-2xl font-bold text-gray-900 mb-2">Email Verification Required</h2>
            <p className="text-gray-600 mb-6">
              Please verify your email address before logging in. We&apos;ve sent a verification code to:
            </p>
            <p className="font-semibold text-indigo-600 mb-6">{userEmail}</p>
            
            <div className="space-y-3">
              <button
                onClick={handleGoToVerification}
                className="w-full bg-gradient-to-br from-indigo-500 to-purple-500 text-white py-3 rounded-xl font-semibold hover:opacity-90 transition duration-300 shadow-md"
              >
                Verify Email Now
              </button>
              
              <button
                onClick={() => setShowVerificationPrompt(false)}
                className="w-full bg-gray-100 text-gray-700 py-3 rounded-xl font-semibold hover:bg-gray-200 transition duration-300"
              >
                Back to Login
              </button>
            </div>

            <p className="text-xs text-gray-500 mt-4">
              Didn&apos;t receive the email? Check your spam folder or you can request a new code on the verification page.
            </p>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-blue-100 via-purple-100 to-pink-100 px-4 py-10">
      <div className="flex w-full max-w-6xl backdrop-blur-md bg-white/90 border border-white/60 rounded-3xl shadow-2xl overflow-hidden">
        
        {/* Left Side */}
        <div className="w-1/2 bg-gradient-to-br from-indigo-500 to-purple-600 text-white px-10 py-16 flex flex-col justify-center rounded-l-3xl">
          <h1 className="!text-white text-5xl lg:text-6xl font-bold leading-tight mb-6">
            Learn Faster with
            <span className="block bg-gradient-to-r from-yellow-300 via-pink-400 to-purple-500 bg-clip-text text-transparent">
              Knowledge Atoms
            </span>
          </h1>
          <p className="text-base leading-relaxed mb-8 text-white/90">
            Transform complex subjects into digestible knowledge atoms. Master any topic through spaced repetition and AI-powered personalization.
          </p>
        </div>

        {/* Right Side */}
        <div className="w-1/2 px-10 py-14">
          <h2 className="text-3xl font-bold text-center text-indigo-700 mb-2">Welcome Back!</h2>
          <p className="text-sm text-center text-gray-600 mb-6">Log in to your account to continue</p>

          {error && (
            <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-lg flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-red-600 flex-shrink-0" />
              <p className="text-red-600 text-sm">{error}</p>
            </div>
          )}

          <form className="space-y-6" onSubmit={handleSubmit}>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Email Address <span className="text-red-500">*</span>
              </label>
              <input
                type="email"
                placeholder="Enter your email"
                value={email}
                onChange={(e) => handleChange('email', e.target.value)}
                onBlur={handleEmailBlur}
                className={`w-full px-4 py-3 bg-white rounded-xl shadow-sm focus:outline-none transition border-2 ${formErrors.email ? 'border-red-500 bg-red-50' : 'border-[var(--primary)]'}`}
                required
              />
              {formErrors.email && <p className="text-red-500 text-xs mt-1">{formErrors.email}</p>}
              {isEmailChecking && <p className="text-blue-500 text-xs mt-1">Checking email...</p>}
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Password <span className="text-red-500">*</span>
              </label>
              <div className="relative">
                <input
                  type={showPassword ? "text" : "password"}
                  placeholder="Enter your password"
                  value={password}
                  onChange={(e) => handleChange('password', e.target.value)}
                  onBlur={handlePasswordBlur}
                  className={`w-full px-4 py-3 bg-white rounded-xl shadow-sm focus:outline-none transition pr-12 border-2 ${formErrors.password ? 'border-red-500 bg-red-50' : 'border-[var(--primary)]'}`}
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-700"
                >
                  {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
              {formErrors.password && <p className="text-red-500 text-xs mt-1">{formErrors.password}</p>}
            </div>

            <div className="text-right text-sm">
              <Link href="/resetpassword" className="text-indigo-600 hover:underline">
                Forgot your password?
              </Link>
            </div>

            <button
              type="submit"
              disabled={loading || Object.keys(formErrors).length > 0}
              className="w-full bg-gradient-to-br from-indigo-500 to-purple-500 text-white py-3 rounded-xl font-semibold hover:opacity-90 transition duration-300 shadow-md disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {loading ? "Signing In..." : "LOG IN"}
            </button>
          </form>

          <p className="mt-6 text-center text-sm text-gray-600">
            Don&apos;t have an account?{" "}
            <Link href="/register" className="text-indigo-600 font-medium hover:underline">
              SIGN UP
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
                onError={() => setError("Google login failed. Please try again.")}
                locale="en"
                theme="outline"
                size="large"
                text="signin_with"
                shape="rectangular"
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
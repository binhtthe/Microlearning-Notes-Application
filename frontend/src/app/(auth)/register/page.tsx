'use client'
import { useState } from "react"
import { useRouter } from "next/navigation"
import axios from "axios"
import { API_URL } from "@/API/URIB";
import Link from "next/link"
import { CredentialResponse } from '@react-oauth/google'
import { GoogleLogin } from '@react-oauth/google'
import { Eye, EyeOff } from 'lucide-react'
import { toast } from 'react-toastify'

interface FormErrors {
  email?: string;
  password?: string;
  confirmPassword?: string;
  firstName?: string;
  lastName?: string;
}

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
  const [formErrors, setFormErrors] = useState<FormErrors>({})
  // Remove isEmailChecking state as it's no longer needed

  // Validation functions
  const validateEmail = (email: string): string | null => {
    const emailRegex = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/
    
    // List of valid top-level domains
    const validTLDs = [
      'com', 'org', 'net', 'edu', 'gov', 'mil', 'int', 'co', 'io', 'ai',
      'us', 'uk', 'ca', 'au', 'de', 'fr', 'jp', 'cn', 'in', 'br', 'mx',
      'info', 'biz', 'name', 'pro', 'museum', 'coop', 'aero', 'jobs',
      'mobi', 'travel', 'tel', 'asia', 'cat', 'post', 'xxx', 'arpa',
      'vn', 'sg', 'my', 'th', 'ph', 'id', 'kr', 'tw', 'hk', 'mo'
    ]
    
    if (!email) return "Email is required"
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
    if (!/(?=.*[a-z])/.test(password)) return "Password must contain at least one lowercase letter"
    if (!/(?=.*[A-Z])/.test(password)) return "Password must contain at least one uppercase letter"
    if (!/(?=.*\d)/.test(password)) return "Password must contain at least one number"
    if (!/(?=.*[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>?])/.test(password)) return "Password must contain at least one special character"
    return null
  }

  const validateName = (name: string, fieldName: string): string | null => {
    if (!name) return `${fieldName} is required`
    if (name.length < 2) return `${fieldName} must be at least 2 characters long`
    if (name.length > 50) return `${fieldName} must be less than 50 characters`
    if (!/^[a-zA-Z\s]+$/.test(name)) return `${fieldName} must contain only letters and spaces`
    return null
  }

  const validateForm = (): boolean => {
    const errors: FormErrors = {}

    // Validate email
    const emailError = validateEmail(form.email)
    if (emailError) errors.email = emailError

    // Validate password
    const passwordError = validatePassword(form.password)
    if (passwordError) errors.password = passwordError

    // Validate confirm password
    if (!form.confirmPassword) {
      errors.confirmPassword = "Please confirm your password"
    } else if (form.password !== form.confirmPassword) {
      errors.confirmPassword = "Passwords do not match"
    }

    // Validate first name
    const firstNameError = validateName(form.firstName, "First name")
    if (firstNameError) errors.firstName = firstNameError

    // Validate last name
    const lastNameError = validateName(form.lastName, "Last name")
    if (lastNameError) errors.lastName = lastNameError

    setFormErrors(errors)
    return Object.keys(errors).length === 0
  }

  // const checkEmailExists = async (email: string) => {
  //   // This function is now only called during form submission
  //   try {
  //     const response = await axios.post(`${API_URL}/auth/check-email`, { email })
  //     return response.data.exists
  //   } catch (error) {
  //     console.error("Error checking email:", error)
  //     throw error
  //   }
  // }

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target
    setForm(prev => ({ ...prev, [name]: value }))

    // Clear specific field error when user starts typing
    if (formErrors[name as keyof FormErrors]) {
      setFormErrors(prev => {
        const newErrors = { ...prev }
        delete newErrors[name as keyof FormErrors]
        return newErrors
      })
    }

    // Clear general error
    if (error) setError("")
  }

  const handleEmailBlur = () => {
    const emailError = validateEmail(form.email)
    if (emailError) {
      setFormErrors(prev => ({ ...prev, email: emailError }))
    }
    // Remove automatic email checking on blur
  }

  const handleGoogleSuccess = async (credentialResponse: CredentialResponse) => {
    try {
      toast.dismiss() // Dismiss all existing toasts
      toast.info("Processing Google login...", {
        position: "top-right",
        autoClose: 2000,
        hideProgressBar: false,
        closeOnClick: true,
        pauseOnHover: true,
        draggable: true,
      })

      const res = await axios.post(`${API_URL}/auth/google-login`, {
        credential: credentialResponse.credential,
      });

      console.log("Google login response:", res.data);

      const data = res.data;

      localStorage.setItem("userRole", data.role);
      localStorage.setItem("token", data.token);
      localStorage.setItem("refreshToken", data.refreshToken);

      toast.dismiss() // Dismiss previous toast
      toast.success("Google login successful! Redirecting...", {
        position: "top-right",
        autoClose: 2000,
        hideProgressBar: false,
        closeOnClick: true,
        pauseOnHover: true,
        draggable: true,
      })

      // Add slight delay for better UX
      setTimeout(() => {
        router.push(data.role === "vip" ? "/premium" : "/home");
      }, 1000)
    } catch (error) {
      console.error("Google login failed", error);
      toast.dismiss() // Dismiss previous toast
      toast.error("Google login failed. Please try again.", {
        position: "top-right",
        autoClose: 4000,
        hideProgressBar: false,
        closeOnClick: true,
        pauseOnHover: true,
        draggable: true,
      })
      setError("Google login failed.");
    }
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    setError("")

    if (!validateForm()) {
      toast.dismiss() // Dismiss all existing toasts
      toast.error("Please fix the errors in the form", {
        position: "top-right",
        autoClose: 3000,
        hideProgressBar: false,
        closeOnClick: true,
        pauseOnHover: true,
        draggable: true,
      })
      return
    }

    const { email, password, firstName, lastName } = form

    // Check email exists before proceeding with registration
    try {
      setLoading(true)
      
      // Remove the "Checking email availability..." toast
      // Just check directly without showing intermediate toast

      const emailCheckResponse = await axios.post(`${API_URL}/auth/check-email`, { email })
      
      if (emailCheckResponse.data.exists) {
        setFormErrors(prev => ({ ...prev, email: "This email is already registered" }))
        toast.dismiss() // Dismiss any existing toasts
        toast.error("This email is already registered", {
          position: "top-right",
          autoClose: 3000,
          hideProgressBar: false,
          closeOnClick: true,
          pauseOnHover: true,
          draggable: true,
        })
        setLoading(false)
        return
      }

      // If email is available, proceed with registration
      toast.dismiss() // Dismiss any existing toasts
      toast.info("Creating your account...", {
        position: "top-right",
        autoClose: 2000,
        hideProgressBar: false,
        closeOnClick: true,
        pauseOnHover: true,
        draggable: true,
      })

      const res = await axios.post(`${API_URL}/auth/register`, {
        email: email,
        password: password,
        firstName: firstName,
        lastName: lastName
      })
      
      const data = res.data
      
      toast.dismiss() // Dismiss previous toast
      toast.success(data.message || "Registration successful! Please check your email for verification.", {
        position: "top-right",
        autoClose: 5000,
        hideProgressBar: false,
        closeOnClick: true,
        pauseOnHover: true,
        draggable: true,
      })

      // Add slight delay for better UX
      setTimeout(() => {
        router.push(`/verify?email=${email}`)
      }, 1500)

    } catch (err: unknown) {
      const axiosError = err as { response?: { data?: { message?: string } }; message?: string };
      const msg = axiosError.response?.data?.message || axiosError.message || "Registration failed";
      
      toast.dismiss() // Dismiss previous toast
      toast.error(msg, {
        position: "top-right",
        autoClose: 5000,
        hideProgressBar: false,
        closeOnClick: true,
        pauseOnHover: true,
        draggable: true,
      })
      
      setError(msg);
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
            <label htmlFor="email" className="text-sm font-medium text-gray-700 block mb-1">
              Email address <span className="text-red-500">*</span>
            </label>
            <input
              id="email"
              name="email"
              type="email"
              value={form.email}
              onChange={handleChange}
              onBlur={handleEmailBlur}
              required
              placeholder="you@example.com"
              className={`w-full rounded-xl px-5 py-3 text-sm shadow-sm border-2 focus:outline-none transition ${formErrors.email ? 'border-red-500 bg-red-50' : 'border-[var(--primary)]'}`}
            />
            {formErrors.email && <p className="text-red-500 text-xs mt-1">{formErrors.email}</p>}
          </div>

          <div className="flex flex-col md:flex-row gap-4">
            <div className="w-full">
              <label htmlFor="firstName" className="text-sm font-medium text-gray-700 block mb-1">
                First Name <span className="text-red-500">*</span>
              </label>
              <input
                id="firstName"
                name="firstName"
                type="text"
                value={form.firstName}
                onChange={handleChange}
                required
                placeholder="First Name"
                className={`w-full rounded-xl px-5 py-3 text-sm shadow-sm border-2 focus:outline-none transition ${formErrors.firstName ? 'border-red-500 bg-red-50' : 'border-[var(--primary)]'}`}
              />
              {formErrors.firstName && <p className="text-red-500 text-xs mt-1">{formErrors.firstName}</p>}
            </div>

            <div className="w-full">
              <label htmlFor="lastName" className="text-sm font-medium text-gray-700 block mb-1">
                Last Name <span className="text-red-500">*</span>
              </label>
              <input
                id="lastName"
                name="lastName"
                type="text"
                value={form.lastName}
                onChange={handleChange}
                required
                placeholder="Last Name"
                className={`w-full rounded-xl px-5 py-3 text-sm shadow-sm border-2 focus:outline-none transition ${formErrors.lastName ? 'border-red-500 bg-red-50' : 'border-[var(--primary)]'}`}
              />
              {formErrors.lastName && <p className="text-red-500 text-xs mt-1">{formErrors.lastName}</p>}
            </div>
          </div>

          <div className="flex flex-col md:flex-row gap-4">
            {/* Password */}
            <div className="w-full">
              <label htmlFor="password" className="text-sm font-medium text-gray-700 block mb-1">
                Password <span className="text-red-500">*</span>
              </label>
              <div className="relative">
                <input
                  id="password"
                  name="password"
                  type={showPassword ? "text" : "password"}
                  value={form.password}
                  onChange={handleChange}
                  required
                  placeholder="Password"
                  className={`w-full rounded-xl px-5 py-3 text-sm shadow-sm pr-12 border-2 focus:outline-none transition ${formErrors.password ? 'border-red-500 bg-red-50' : 'border-[var(--primary)]'}`}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-500"
                >
                  {showPassword ? <EyeOff size={20} /> : <Eye size={20} />}
                </button>
              </div>
              {formErrors.password && <p className="text-red-500 text-xs mt-1">{formErrors.password}</p>}
            </div>

            {/* Confirm Password */}
            <div className="w-full">
              <label htmlFor="confirmPassword" className="text-sm font-medium text-gray-700 block mb-1">
                Confirm Password <span className="text-red-500">*</span>
              </label>
              <div className="relative">
                <input
                  id="confirmPassword"
                  name="confirmPassword"
                  type={showConfirmPassword ? "text" : "password"}
                  value={form.confirmPassword}
                  onChange={handleChange}
                  required
                  placeholder="Confirm Password"
                  className={`w-full rounded-xl px-5 py-3 text-sm shadow-sm pr-12 border-2 focus:outline-none transition ${formErrors.confirmPassword ? 'border-red-500 bg-red-50' : 'border-[var(--primary)]'}`}
                />
                <button
                  type="button"
                  onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                  className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-500"
                >
                  {showConfirmPassword ? <EyeOff size={20} /> : <Eye size={20} />}
                </button>
              </div>
              {formErrors.confirmPassword && <p className="text-red-500 text-xs mt-1">{formErrors.confirmPassword}</p>}
            </div>
          </div>

          <button 
            type="submit" 
            disabled={loading || Object.keys(formErrors).length > 0}
            className="w-full bg-gradient-to-r from-indigo-500 to-purple-600 text-white text-lg font-semibold py-3 rounded-xl shadow-md transition duration-300 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {loading ? "Creating Account..." : "Create Account"}
          </button>
        </form>

        <div className="text-center mt-6 text-sm text-gray-600">
          Already have an account?{" "}
          <Link href="/login" className="text-indigo-600 font-semibold hover:underline">
            SIGN IN
          </Link>
        </div>

        <div className="mt-4">
          <div className="flex items-center justify-center text-gray-400 text-sm mb-4">
            <span className="border-t border-gray-300 w-1/5"></span>
            <span className="px-3">Or continue with</span>
            <span className="border-t border-gray-300 w-1/5"></span>
          </div>

          <div className="mt-6 flex justify-center">
            <div style={{ transform: "scale(1.2)", transformOrigin: "center" }}>
              <GoogleLogin
                onSuccess={(credentialResponse) => handleGoogleSuccess(credentialResponse)}
                onError={() => {
                  toast.dismiss() // Dismiss any existing toasts
                  toast.error("Google login failed. Please try again.", {
                    position: "top-right",
                    autoClose: 4000,
                    hideProgressBar: false,
                    closeOnClick: true,
                    pauseOnHover: true,
                    draggable: true,
                  })
                  setError("Google login failed.")
                }}
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
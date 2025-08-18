'use client'

import { useState, useEffect } from 'react'
import { Eye, EyeOff } from 'lucide-react'
import axios from 'axios'
import { useRouter } from 'next/navigation'
import { API_URL } from "@/API/URIB"
import { useNotifications, NotificationSystem } from '../../notes/NotificationSystem'

export default function ChangePasswordSection() {
  const [showCurrent, setShowCurrent] = useState(false)
  const [showNew, setShowNew] = useState(false)
  const [showRepeat, setShowRepeat] = useState(false)

  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [repeatPassword, setRepeatPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [isClient, setIsClient] = useState(false)

  const router = useRouter()
  const { showNotification, notifications, removeNotification } = useNotifications()

  // Ensure we're on the client side before accessing localStorage
  useEffect(() => {
    setIsClient(true)
  }, [])

  const getToken = () => {
    if (!isClient || typeof window === 'undefined') return null
    return localStorage.getItem('token')
  }

  // const clearStorage = () => {
  //   if (!isClient || typeof window === 'undefined') return
  //   localStorage.clear()
  // }

  const validatePassword = (password: string): string | null => {
    if (!password) return "Password is required"
    if (password.length < 8) return "Password must be at least 8 characters long"
    if (!/(?=.*[a-z])/.test(password)) return "Password must contain at least one lowercase letter"
    if (!/(?=.*[A-Z])/.test(password)) return "Password must contain at least one uppercase letter"
    if (!/(?=.*\d)/.test(password)) return "Password must contain at least one number"
    if (!/(?=.*[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>?])/.test(password)) return "Password must contain at least one special character"
    return null
  }

  const validateInputs = () => {
    if (!currentPassword.trim() || !newPassword.trim() || !repeatPassword.trim()) {
      showNotification(
        'Validation Error',
        'Please fill in all fields',
        'error'
      )
      return false
    }

    // Validate new password strength
    const passwordError = validatePassword(newPassword)
    if (passwordError) {
      showNotification(
        'Password Requirements',
        passwordError,
        'error'
      )
      return false
    }

    if (newPassword !== repeatPassword) {
      showNotification(
        'Password Mismatch',
        'New passwords do not match',
        'error'
      )
      return false
    }

    if (currentPassword === newPassword) {
      showNotification(
        'Invalid Password',
        'New password must be different from current password',
        'error'
      )
      return false
    }

    return true
  }

  const handleChangePassword = async () => {
    if (!validateInputs()) return

    try {
      setLoading(true)
      const token = getToken()
      
      if (!token) {
        showNotification(
          'Authentication Required',
          'Please log in again to continue',
          'error'
        )
        router.push('/login')
        return
      }

       await axios.put(
        `${API_URL}/auth/password-change`,
        {
          oldPassword: currentPassword,
          newPassword: newPassword,
        },
        {
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
          timeout: 10000, // 10 second timeout
        }
      )

      showNotification(
        'Password Changed Successfully!',
        'Your password has been updated successfully.',
        'success'
      )
      
      // Clear form
      setCurrentPassword('')
      setNewPassword('')
      setRepeatPassword('')
      
      // Redirect to home page after successful password change
      setTimeout(() => {
        router.push('/home')
      }, 2000)

    } catch (error) {
      console.error('Password change error:', error)
      
      if (axios.isAxiosError(error)) {
        if (error.code === 'ECONNABORTED') {
          showNotification(
            'Request Timeout',
            'Request timeout. Please try again.',
            'error'
          )
        } else if (error.response?.status === 401) {
          showNotification(
            'Incorrect Password',
            'Current password is incorrect. Please try again.',
            'error'
          )
        } else if (error.response?.status === 422) {
          showNotification(
            'Invalid Password Format',
            'Invalid password format. Please check requirements.',
            'error'
          )
        } else {
          const msg = error.response?.data?.message || 'Failed to change password'
          showNotification(
            'Password Change Failed',
            msg,
            'error'
          )
        }
      } else {
        showNotification(
          'Network Error',
          'Network error. Please check your connection.',
          'error'
        )
      }
    } finally {
      setLoading(false)
    }
  }

  const handleCancel = () => {
    setCurrentPassword('')
    setNewPassword('')
    setRepeatPassword('')
  }

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !loading) {
      handleChangePassword()
    }
  }

  return (
    <div className="space-y-8">
      {/* <div className="space-y-2">
        <h2 className="text-2xl font-bold text-gray-900">Change Password</h2>
        <p className="text-gray-600">Update your account password</p>
      </div> */}

      <div className="bg-white p-6 rounded-xl border border-gray-200 shadow-sm">
        <div className="space-y-6">
          {/* Current Password */}
          <div className="relative">
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Current Password
            </label>
            <input
              type={showCurrent ? 'text' : 'password'}
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              onKeyPress={handleKeyPress}
              disabled={loading}
              className="w-full px-4 py-3 pr-10 border border-gray-300 rounded-lg focus:ring-blue-500 focus:outline-none disabled:opacity-50 disabled:cursor-not-allowed"
              placeholder="Enter current password"
              autoComplete="current-password"
            />
            <button
              type="button"
              onClick={() => setShowCurrent(!showCurrent)}
              disabled={loading}
              className="absolute right-3 top-10 text-gray-500 hover:text-gray-700 disabled:opacity-50"
              aria-label={showCurrent ? 'Hide password' : 'Show password'}
            >
              {showCurrent ? <EyeOff size={18} /> : <Eye size={18} />}
            </button>
          </div>

          {/* New Password */}
          <div className="relative">
            <label className="block text-sm font-medium text-gray-700 mb-2">
              New Password
              <span className="text-red-500 ml-1">*</span>
            </label>
            <input
              type={showNew ? 'text' : 'password'}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              onKeyPress={handleKeyPress}
              disabled={loading}
              className="w-full px-4 py-3 pr-10 border border-gray-300 rounded-lg focus:ring-blue-500 focus:outline-none disabled:opacity-50 disabled:cursor-not-allowed"
              placeholder="Enter new password"
              autoComplete="new-password"
            />
            <button
              type="button"
              onClick={() => setShowNew(!showNew)}
              disabled={loading}
              className="absolute right-3 top-10 text-gray-500 hover:text-gray-700 disabled:opacity-50"
              aria-label={showNew ? 'Hide password' : 'Show password'}
            >
              {showNew ? <EyeOff size={18} /> : <Eye size={18} />}
            </button>
          </div>

          {/* Confirm New Password */}
          <div className="relative">
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Confirm New Password
            </label>
            <input
              type={showRepeat ? 'text' : 'password'}
              value={repeatPassword}
              onChange={(e) => setRepeatPassword(e.target.value)}
              onKeyPress={handleKeyPress}
              disabled={loading}
              className="w-full px-4 py-3 pr-10 border border-gray-300 rounded-lg focus:ring-blue-500 focus:outline-none disabled:opacity-50 disabled:cursor-not-allowed"
              placeholder="Confirm new password"
              autoComplete="new-password"
            />
            <button
              type="button"
              onClick={() => setShowRepeat(!showRepeat)}
              disabled={loading}
              className="absolute right-3 top-10 text-gray-500 hover:text-gray-700 disabled:opacity-50"
              aria-label={showRepeat ? 'Hide password' : 'Show password'}
            >
              {showRepeat ? <EyeOff size={18} /> : <Eye size={18} />}
            </button>
          </div>

       

          {/* Action Buttons */}
          <div className="flex justify-end space-x-3 pt-4 border-t border-gray-200">
            <button
              onClick={handleCancel}
              disabled={loading}
              className="px-6 py-2 text-sm font-medium text-gray-700 bg-gray-100 rounded-lg hover:bg-gray-200 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              Cancel
            </button>
            <button
              onClick={handleChangePassword}
              disabled={loading || !isClient}
              className="px-6 py-2 text-sm font-medium text-white bg-[var(--primary)] rounded-lg hover:bg-[var(--primary)]/80 transition-colors"
            >
              {loading ? 'Updating...' : 'Update Password'}
            </button>
          </div>
        </div>
      </div>

      {/* Notification System */}
      <NotificationSystem 
        notifications={notifications}
        onRemoveNotification={removeNotification}
      />
    </div>
  )
}
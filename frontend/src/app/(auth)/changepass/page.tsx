'use client'

import { useState } from 'react'
import { Eye, EyeOff } from 'lucide-react'
import axios from 'axios'
import { toast } from 'react-toastify'
import { useRouter } from 'next/navigation'
import { API_URL } from '../../../API/URlB'

export default function ChangePassword() {
  const [showCurrent, setShowCurrent] = useState(false)
  const [showNew, setShowNew] = useState(false)
  const [showRepeat, setShowRepeat] = useState(false)

  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [repeatPassword, setRepeatPassword] = useState('')
  const [loading, setLoading] = useState(false)

  const router = useRouter()

  const handleChangePassword = async () => {
    if (!currentPassword || !newPassword || !repeatPassword) {
      toast.error('Please fill in all fields')
      return
    }

    if (newPassword !== repeatPassword) {
      toast.error('New passwords do not match')
      return
    }

    try {
  setLoading(true)
  const token = localStorage.getItem('token')
  if (!token) {
    toast.error('Token not found. Please log in again.')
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
    }
  )

  toast.success('Password changed successfully. Please log in again.')
  localStorage.clear()
  router.push('/login')
} catch (error) {
  if (axios.isAxiosError(error)) {
    const msg = error.response?.data?.message || 'Failed to change password'
    toast.error(msg)
  } else {
    toast.error('Something went wrong')
  }
} finally {
  setLoading(false)
}

  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-blue-100 via-purple-100 to-pink-100 px-4">
      <div className="backdrop-blur-xl bg-white/90 border border-white/60 rounded-2xl shadow-2xl w-full max-w-md p-8 transition-all duration-300">
        <div className="flex justify-between items-center mb-6">
          <h2 className="text-3xl font-extrabold text-gray-800">Change Password</h2>
        </div>

        <div className="space-y-5">
          {[{
            label: 'Current Password',
            shown: showCurrent,
            toggle: () => setShowCurrent(!showCurrent),
            value: currentPassword,
            setValue: setCurrentPassword
          },
          {
            label: 'New Password',
            shown: showNew,
            toggle: () => setShowNew(!showNew),
            value: newPassword,
            setValue: setNewPassword
          },
          {
            label: 'Repeat New Password',
            shown: showRepeat,
            toggle: () => setShowRepeat(!showRepeat),
            value: repeatPassword,
            setValue: setRepeatPassword
          }].map(({ label, shown, toggle, value, setValue }, idx) => (
            <div className="relative" key={idx}>
              <label className="block text-sm font-semibold text-gray-700 mb-1">{label}</label>
              <input
                type={shown ? 'text' : 'password'}
                placeholder="Enter password"
                value={value}
                onChange={(e) => setValue(e.target.value)}
                className="w-full border border-gray-300 bg-white rounded-xl px-4 py-3 pr-10 text-sm focus:outline-none focus:ring-2 focus:ring-purple-500 transition-all shadow-sm"
              />
              <button
                type="button"
                onClick={toggle}
                className="absolute right-3 top-[38px] text-gray-500 hover:text-gray-700"
              >
                {shown ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
          ))}
        </div>

        <div className="mt-8 flex justify-between items-center gap-4">
          <button
            onClick={handleChangePassword}
            disabled={loading}
            className="w-full bg-gradient-to-r from-indigo-500 to-purple-500 text-white font-semibold px-6 py-3 rounded-full transition-all hover:shadow-lg"
          >
            {loading ? 'Saving...' : 'Save'}
          </button>
          <button
            className="w-full border border-gray-300 text-gray-700 font-medium px-6 py-3 rounded-full hover:bg-gray-100 transition-all"
            onClick={() => {
              setCurrentPassword('')
              setNewPassword('')
              setRepeatPassword('')
            }}
          >
            Cancel
          </button>
        </div>
      </div>
    </div>
  )
}

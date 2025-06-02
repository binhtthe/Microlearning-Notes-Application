'use client'
import Image from "next/image"
import Link from "next/link"

export default function RegisterPage() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-blue-100 via-purple-100 to-pink-100 px-4">
      <div className="bg-white rounded-3xl shadow-2xl w-full max-w-2xl p-10 transition-all">
        <h2 className="text-4xl font-bold text-center text-gray-800 mb-3">Create Account</h2>
        <br />
        <form className="space-y-5">
          <input
            type="text"
            placeholder="Username"
            className="w-full border border-gray-300 bg-gray-50 rounded-xl px-5 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-purple-500 transition shadow-sm"
            required
          />

          <div className="flex gap-4">
            <input
              type="text"
              placeholder="First Name"
              className="w-full border border-gray-300 bg-gray-50 rounded-xl px-5 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-purple-500 transition shadow-sm"
              required
            />
            <input
              type="text"
              placeholder="Last Name"
              className="w-full border border-gray-300 bg-gray-50 rounded-xl px-5 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-purple-500 transition shadow-sm"
              required
            />
          </div>

          <div className="flex gap-4">
            <input
              type="tel"
              placeholder="Phone Number"
              className="w-full border border-gray-300 bg-gray-50 rounded-xl px-5 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-purple-500 transition shadow-sm"
              required
            />
            <select
              className="w-full border border-gray-300 bg-gray-50 rounded-xl px-5 py-3 text-sm text-gray-500 focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-purple-500 transition shadow-sm"
              required
            >
              <option value="">Gender</option>
              <option value="Male">Male</option>
              <option value="Female">Female</option>
              <option value="Other">Other</option>
            </select>
          </div>

          <div className="flex gap-4">
            <input
              type="password"
              placeholder="Password"
              className="w-full border border-gray-300 bg-gray-50 rounded-xl px-5 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-purple-500 transition shadow-sm"
              required
            />
            <input
              type="password"
              placeholder="Confirm Password"
              className="w-full border border-gray-300 bg-gray-50 rounded-xl px-5 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-purple-500 transition shadow-sm"
              required
            />
          </div>

          <p className="text-xs text-center text-gray-500">
            Password must be at least 8 characters long and include letters, numbers, and symbols.
          </p>

          <button
            type="submit"
            className="w-full bg-gradient-to-r from-indigo-500 to-purple-500 text-white text-lg font-semibold py-3 rounded-xl shadow-md hover:shadow-lg transition"
          >
            Register
          </button>
        </form>

        <div className="text-center mt-6 text-sm text-gray-600">
          Already have an account?{" "}
          <Link href="/login" className="text-purple-600 font-semibold hover:underline">
            Sign in
          </Link>
        </div>

        <div className="mt-8">
          <div className="flex items-center justify-center text-gray-400 text-sm mb-4">
            <span className="border-t border-gray-300 w-1/5"></span>
            <span className="px-2">Or continue with</span>
            <span className="border-t border-gray-300 w-1/5"></span>
          </div>

          <div className="flex justify-center gap-4 flex-wrap">
            <button className="flex items-center gap-3 border border-gray-200 px-6 py-2.5 rounded-xl shadow hover:shadow-md transition bg-white">
              <Image src="/google_logo.png" alt="Google" className="w-5 h-5" />
              <span className="text-sm font-medium text-gray-700">Google</span>
            </button>
            <button className="flex items-center gap-3 border border-gray-200 px-6 py-2.5 rounded-xl shadow hover:shadow-md transition bg-white">
              <Image src="/face-loo.png" alt="Facebook" className="w-5 h-5" />
              <span className="text-sm font-medium text-gray-700">Facebook</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}

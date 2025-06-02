'use client'

export default function VerifyCodePage() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-blue-100 via-purple-100 to-pink-100 px-4">
      <div className="bg-white/90 backdrop-blur-md border border-white/50 shadow-2xl rounded-2xl p-8 w-full max-w-md transition-all duration-300">
        {/* Title */}
        <h1 className="text-3xl font-bold text-gray-800 mb-2">Enter Verification Code</h1>

        {/* Description */}
        <p className="text-sm text-gray-600 mb-4">
          We’ve sent a 5-digit code to your address. It may take up to <span className="font-semibold">30 seconds</span> to arrive.
        </p>

        {/* Recipient Box */}
        <div className="bg-gray-100 text-sm text-gray-700 p-4 rounded-lg mb-6">
          <p className="text-gray-500 mb-1">Recipient:</p>
          <p className="font-medium">[Your Name or Address Info]</p>
        </div>

        {/* Form Input */}
        <form className="flex items-center gap-3 mb-5">
          <input
            type="text"
            placeholder="Enter code"
            maxLength={5}
            className="w-full border border-gray-300 rounded-xl px-4 py-2 bg-white text-sm shadow-sm focus:outline-none focus:ring-2 focus:ring-blue-400 transition"
            required
          />
          <button
            type="submit"
            className="bg-gradient-to-r from-blue-500 to-blue-600 text-white font-medium px-6 py-2 rounded-xl hover:shadow-lg transition"
          >
            Verify
          </button>
        </form>

        {/* Help Links */}
        <div className="text-sm text-gray-600">
          <a href="#" className="text-blue-600 hover:underline">Resend by mail</a>
        </div>
      </div>
    </div>
  )
}

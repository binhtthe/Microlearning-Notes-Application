'use client'

import { useEffect, useRef, useState } from 'react'
import { ArrowRight, Play, Sparkles } from 'lucide-react'
import Link from 'next/link'
interface HeroSectionProps {
  isVisible: boolean
  isLogin: boolean
  setIsLogin: (value: boolean) => void
}

export default function HeroSection({ isVisible, isLogin: _isLogin, setIsLogin: _setIsLogin }: HeroSectionProps) {
  const [isPlaying, setIsPlaying] = useState(false)
  const [duration, setDuration] = useState(0)
  const [currentTime, setCurrentTime] = useState(0)
  const videoRef = useRef<HTMLVideoElement | null>(null)

  useEffect(() => {
    if (isPlaying && videoRef.current) {
      videoRef.current.play().catch(() => {})
    }
  }, [isPlaying])

  const togglePlay = () => {
    const video = videoRef.current
    if (!video) return
    if (video.paused) {
      video.play()
      setIsPlaying(true)
    } else {
      video.pause()
      setIsPlaying(false)
    }
  }

  const handleTimeUpdate = () => {
    const video = videoRef.current
    if (!video) return
    setCurrentTime(video.currentTime)
  }

  const handleLoadedMetadata = () => {
    const video = videoRef.current
    if (!video) return
    setDuration(video.duration)
  }

  const handleSeek = (e: React.MouseEvent<HTMLDivElement>) => {
    const video = videoRef.current
    if (!video) return
    const rect = (e.currentTarget as HTMLDivElement).getBoundingClientRect()
    const clickX = e.clientX - rect.left
    const percentage = clickX / rect.width
    const newTime = percentage * duration
    video.currentTime = newTime
    setCurrentTime(newTime)
  }

  const toggleFullscreen = () => {
    const wrapper = document.getElementById('demo-wrapper')
    if (!wrapper) return
    if (!document.fullscreenElement) {
      wrapper.requestFullscreen?.().catch(() => {})
    } else {
      document.exitFullscreen?.()
    }
  }

  const formatTime = (secs: number) => {
    if (!Number.isFinite(secs)) return '0:00'
    const minutes = Math.floor(secs / 60)
    const seconds = Math.floor(secs % 60)
    return `${minutes}:${seconds.toString().padStart(2, '0')}`
  }

  const stats = [
    { number: "50K+", label: "Active Learners" },
    { number: "2M+", label: "Knowledge Atoms" },
    { number: "95%", label: "Retention Rate" },
    { number: "500+", label: "Universities" }
  ]

  return (
    <section className="relative overflow-hidden pt-20 pb-32">
      {/* Background Elements */}
      <div className="absolute inset-0 overflow-hidden">
        <div className="absolute -top-40 -right-32 w-96 h-96 bg-gradient-to-br from-indigo-400/20 to-purple-600/20 rounded-full blur-3xl"></div>
        <div className="absolute -bottom-40 -left-32 w-96 h-96 bg-gradient-to-tr from-pink-400/20 to-indigo-600/20 rounded-full blur-3xl"></div>
      </div>

      <div className="relative max-w-7xl mx-auto px-6">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 items-center">
          {/* Left Column - Content */}
          <div className={`transition-all duration-1000 ${isVisible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-8'}`}>
            <div className="inline-flex items-center space-x-2 bg-indigo-100 text-indigo-700 px-4 py-2 rounded-full text-sm font-medium mb-6">
              <Sparkles className="w-4 h-4" />
              <span>AI-Powered Microlearning Platform</span>
            </div>
            
            <h1 className="text-5xl lg:text-6xl font-bold text-gray-900 leading-tight mb-6">
              Learn Faster with
              <span className="block bg-gradient-to-r from-indigo-600 via-purple-600 to-pink-600 bg-clip-text text-transparent">
                Knowledge Atoms
              </span>
            </h1>
            
            <p className="text-xl text-gray-600 leading-relaxed mb-8 max-w-lg">
              Transform complex subjects into digestible knowledge atoms. Master any topic through 
              scientifically-proven spaced repetition and AI-powered personalization.
            </p>

            <div className="flex flex-col sm:flex-row gap-4 mb-12">
              <Link href="/login" className="group bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-700 hover:to-purple-700 text-white px-8 py-4 rounded-xl font-semibold transition-all duration-200 shadow-lg hover:shadow-xl flex items-center justify-center space-x-2">
                <span>Start Learning Now</span>
                <ArrowRight className="w-5 h-5 group-hover:translate-x-1 transition-transform" />
              </Link>
              <button
                onClick={() => {
                  setIsPlaying(true)
                  const el = document.getElementById('demo-section')
                  if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' })
                }}
                className="group bg-white hover:bg-gray-50 text-gray-900 px-8 py-4 rounded-xl font-semibold border border-gray-200 hover:border-gray-300 transition-all duration-200 flex items-center justify-center space-x-2"
              >
                {/* <Play className="w-5 h-5" /> */}
                {/* <span>Watch Demo</span> */}
              </button>
            </div>

            {/* Stats */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-6">
              {stats.map((stat, index) => (
                <div key={index} className="text-center">
                  <div className="text-2xl font-bold text-gray-900 mb-1">{stat.number}</div>
                  <div className="text-sm text-gray-500">{stat.label}</div>
                </div>
              ))}
            </div>
          </div>

          {/* Right Column - Demo Video */}
          <div id="demo-section" className={`transition-all duration-1000 delay-300 ${isVisible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-8'}`}>
            {isPlaying ? (
              <div id="demo-wrapper" className="group relative rounded-2xl shadow-2xl border border-indigo-200/40 overflow-hidden bg-black">
                <video
                  id="demo-video"
                  ref={videoRef}
                  className="w-full h-full aspect-video"
                  autoPlay
                  playsInline
                  onTimeUpdate={handleTimeUpdate}
                  onLoadedMetadata={handleLoadedMetadata}
                  poster="/images/demo-poster.jpg"
                >
                  <source src="/videos/demo.mp4" type="video/mp4" />
                </video>

                {/* Custom controls */}
                <div className="absolute bottom-0 left-0 right-0 translate-y-full group-hover:translate-y-0 transition-all duration-300 bg-black/80 backdrop-blur-md px-5 py-4 flex items-center gap-4">
                  <button
                    onClick={togglePlay}
                    className="w-10 h-10 rounded-full bg-white/20 hover:bg-indigo-600 text-white flex items-center justify-center transition transform hover:scale-110"
                    aria-label="Play/Pause"
                  >
                    {isPlaying ? (
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path d="M6 19h4V5H6v14zm8-14v14h4V5h-4z"/></svg>
                    ) : (
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path d="M8 5.14v14.72L19 12 8 5.14z"/></svg>
                    )}
                  </button>

                  <div className="flex-1 h-1.5 bg-white/20 rounded cursor-pointer relative overflow-hidden" onClick={handleSeek}>
                    <div
                      className="h-full bg-gradient-to-r from-indigo-500 to-purple-500 rounded relative"
                      style={{ width: `${duration ? (currentTime / duration) * 100 : 0}%` }}
                    >
                      <div className="absolute top-1/2 -right-1 w-3 h-3 bg-white rounded-full shadow translate-x-1/2 -translate-y-1/2"></div>
                    </div>
                  </div>

                  <div className="text-white text-sm font-medium min-w-[80px] text-right">
                    {formatTime(currentTime)} / {formatTime(duration)}
                  </div>

                  <button
                    onClick={toggleFullscreen}
                    className="w-10 h-10 rounded-full bg-white/20 hover:bg-indigo-600 text-white flex items-center justify-center transition transform hover:scale-110"
                    aria-label="Fullscreen"
                  >
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path d="M7 14H5v5h5v-2H7v-3zm-2-4h2V7h3V5H5v5zm12 7h-3v2h5v-5h-2v3zM14 5v2h3v3h2V5h-5z"/></svg>
                  </button>
                </div>

                {/* Decorative atoms */}
                <div className="absolute top-5 right-5 flex gap-2 pointer-events-none">
                  <span className="w-3 h-3 rounded-full bg-gradient-to-br from-purple-500 to-indigo-500 animate-pulse"></span>
                  <span className="w-3 h-3 rounded-full bg-gradient-to-br from-purple-500 to-indigo-500 animate-ping"></span>
                  <span className="w-3 h-3 rounded-full bg-gradient-to-br from-purple-500 to-indigo-500 animate-bounce"></span>
                </div>
              </div>
            ) : (
              <div
                role="button"
                tabIndex={0}
                onClick={() => setIsPlaying(true)}
                onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') setIsPlaying(true) }}
                className="relative rounded-2xl shadow-2xl border border-indigo-200/40 overflow-hidden bg-gradient-to-br from-indigo-900 via-indigo-700 to-gray-900 aspect-video flex flex-col items-center justify-center cursor-pointer"
              >
                <div className="w-24 h-24 rounded-full bg-gradient-to-br from-purple-500 to-indigo-500 flex items-center justify-center shadow-lg mb-6 relative overflow-hidden animate-pulse">
                  <Play className="w-10 h-10 text-white" />
                </div>
                <div className="text-center">
                  <div className="text-white font-semibold text-lg">Watch Demo</div>
                  <div className="text-indigo-200 mt-2">Discover how Knowledge Atoms work</div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  )
}

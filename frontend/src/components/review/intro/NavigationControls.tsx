import { ChevronLeft, ChevronRight, Play } from 'lucide-react'

interface NavigationControlsProps {
  currentSlide: number
  totalSlides: number
  onPrevious: () => void
  onNext: () => void
  onStartReview: () => void
  isStarting: boolean
  isLastSlide: boolean
}

export default function NavigationControls({
  currentSlide,
  totalSlides,
  onPrevious,
  onNext,
  onStartReview,
  isStarting,
  isLastSlide
}: NavigationControlsProps) {
  return (
    <div className="flex items-center justify-between">
      {/* Previous Button */}
      <button
        onClick={onPrevious}
        disabled={currentSlide === 0}
        className="flex items-center space-x-2 px-6 py-3 bg-white border border-gray-200 rounded-xl hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-200 shadow-sm hover:shadow-md"
      >
        <ChevronLeft className="w-5 h-5" />
        <span className="font-medium">Previous</span>
      </button>

      {/* Slide Indicators */}
      <div className="flex items-center space-x-3">
        {Array.from({ length: totalSlides }, (_, i) => (
          <div
            key={i}
            className={`w-3 h-3 rounded-full transition-all duration-300 ${
              i === currentSlide
                ? 'bg-gradient-to-r from-purple-500 to-pink-500 scale-125'
                : i < currentSlide
                ? 'bg-green-400'
                : 'bg-gray-300'
            }`}
          />
        ))}
      </div>

      {/* Next/Start Button */}
      {isLastSlide ? (
        <button
          onClick={onStartReview}
          disabled={isStarting}
          className="flex items-center space-x-2 px-6 py-3 bg-gradient-to-r from-purple-600 to-pink-600 hover:from-purple-700 hover:to-pink-700 disabled:opacity-50 disabled:cursor-not-allowed text-white rounded-xl transition-all duration-200 shadow-lg hover:shadow-xl font-medium"
        >
          {isStarting ? (
            <>
              <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-white"></div>
              <span>Starting...</span>
            </>
          ) : (
            <>
              <Play className="w-5 h-5" />
              <span>Start Review</span>
            </>
          )}
        </button>
      ) : (
        <button
          onClick={onNext}
          className="flex items-center space-x-2 px-6 py-3 bg-gradient-to-r from-purple-600 to-pink-600 hover:from-purple-700 hover:to-pink-700 text-white rounded-xl transition-all duration-200 shadow-lg hover:shadow-xl font-medium"
        >
          <span>Next</span>
          <ChevronRight className="w-5 h-5" />
        </button>
      )}
    </div>
  )
}

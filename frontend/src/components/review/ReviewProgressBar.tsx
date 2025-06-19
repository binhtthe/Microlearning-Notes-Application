interface ReviewProgressBarProps {
  learnedToday: number
  totalAtoms: number
}

export default function ReviewProgressBar({ learnedToday, totalAtoms }: ReviewProgressBarProps) {
  const progressPercentage = totalAtoms > 0 ? (learnedToday / totalAtoms) * 100 : 0

  return (
    <div className="relative w-full bg-gray-200 rounded-full h-1.5">
      <div
        className="bg-gradient-to-r from-purple-400 via-pink-400 to-purple-500 h-1.5 rounded-full transition-all duration-500 relative"
        style={{ width: `${progressPercentage}%` }}
      >
        {/* Progress text on the bar */}
        <span className="absolute right-2 top-0 transform -translate-y-6 text-xs text-purple-600 font-medium">
          {learnedToday}
        </span>
      </div>
    </div>
  )
}

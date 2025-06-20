import { Eye, Lightbulb, CheckCircle, Target, MessageSquare, Brain, Star } from 'lucide-react'

export default function Level1Slide() {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 items-center animate-slide-up">
      {/* Left: Instructions */}
      <div className="space-y-6">
        <div className="relative">
          <div className="absolute -inset-1 bg-gradient-to-r from-purple-400 to-purple-500 rounded-xl blur opacity-25 animate-pulse"></div>
          <div className="relative bg-gradient-to-r from-purple-400 to-purple-500 text-white p-5 rounded-xl">
            <div className="flex items-center space-x-3 mb-3">
              <Eye className="w-5 h-5" />
              <h4 className="font-semibold text-base">Recognition Challenge</h4>
            </div>
            <p className="text-purple-100 text-sm leading-relaxed">
              &ldquo;Test your understanding with interactive questions: multiple choice, true/false, flashcards, and more!&rdquo;
            </p>
          </div>
        </div>

        <div className="space-y-3">
          <h4 className="font-semibold text-lg text-[var(--foreground)] flex items-center space-x-2">
            <Lightbulb className="w-4 h-4 text-yellow-500" />
            <span>5 Question Types:</span>
          </h4>
          <div className="space-y-2">
            {[
              { icon: CheckCircle, text: "Multiple Choice - Select the best answer", delay: "0ms", color: "bg-blue-100 text-blue-600" },
              { icon: Target, text: "True/False - Verify statements", delay: "200ms", color: "bg-green-100 text-green-600" },
              { icon: MessageSquare, text: "Fill in Blanks - Complete sentences", delay: "400ms", color: "bg-orange-100 text-orange-600" },
              { icon: Brain, text: "Flashcards - Quick recall practice", delay: "600ms", color: "bg-pink-100 text-pink-600" },
              { icon: Star, text: "Matching - Connect related concepts", delay: "800ms", color: "bg-purple-100 text-purple-600" }
            ].map((item, index) => (
              <div
                key={index}
                className="flex items-center space-x-2 p-2.5 rounded-lg hover:bg-gray-50 transition-all duration-300 animate-slide-in"
                style={{ animationDelay: item.delay }}
              >
                <div className={`w-7 h-7 ${item.color} rounded-full flex items-center justify-center`}>
                  <item.icon className="w-3.5 h-3.5" />
                </div>
                <span className="text-[var(--foreground-secondary)] text-sm">{item.text}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Right: Interactive Demo */}
      <div className="relative">
        <div className="absolute -inset-1 bg-gradient-to-r from-blue-400 to-purple-500 rounded-xl blur opacity-25 animate-pulse"></div>
        <div className="relative bg-white rounded-xl p-5 border border-gray-100 shadow-2xl overflow-hidden">
          <div className="space-y-4">
            <div className="text-center">
              <div className="w-14 h-14 bg-gradient-to-r from-purple-100 to-purple-200 rounded-full flex items-center justify-center mx-auto animate-bounce-gentle">
                <Lightbulb className="w-7 h-7 text-purple-600" />
              </div>
              <h5 className="font-bold text-base text-gray-900 mt-2">Interactive Question Demo</h5>
            </div>

            {/* Question Demo */}
            <div className="bg-gray-50 rounded-lg p-3">
              <div className="mb-2">
                <div className="flex items-center justify-between mb-1">
                  <h6 className="font-semibold text-gray-800 text-xs">What does the useState Hook do in React?</h6>
                  <span className="text-xs text-gray-500">1/5</span>
                </div>
                <span className="text-xs bg-blue-100 text-blue-700 px-2 py-1 rounded-full">Multiple Choice</span>
              </div>

              <div className="space-y-1.5">
                {[
                  { text: "Adds state to functional components", correct: true },
                  { text: "Handles HTTP requests", correct: false },
                  { text: "Manages CSS styling", correct: false },
                  { text: "Controls page routing", correct: false }
                ].map((option, index) => (
                  <button
                    key={index}
                    className={`w-full text-left p-2 rounded-lg border transition-all duration-200 ${
                      option.correct
                        ? 'border-green-300 bg-green-50 text-green-800'
                        : 'border-gray-200 bg-white hover:border-purple-300 hover:bg-purple-50'
                    }`}
                  >
                    <div className="flex items-center space-x-2">
                      <div className={`w-3.5 h-3.5 rounded-full border-2 flex items-center justify-center ${
                        option.correct ? 'border-green-500 bg-green-500' : 'border-gray-300'
                      }`}>
                        {option.correct && <CheckCircle className="w-2 h-2 text-white" />}
                      </div>
                      <span className="text-xs">{option.text}</span>
                    </div>
                  </button>
                ))}
              </div>

              <div className="mt-2 p-2 bg-green-50 border border-green-200 rounded-lg">
                <div className="flex items-center space-x-2 text-green-700 text-xs">
                  <CheckCircle className="w-3 h-3" />
                  <span className="font-medium">✨ Correct! useState adds state management.</span>
                </div>
              </div>
            </div>

            {/* Quick Stats */}
            <div className="grid grid-cols-3 gap-2">
              <div className="text-center p-1.5 bg-blue-50 rounded-lg">
                <div className="text-sm font-bold text-blue-600">5</div>
                <div className="text-xs text-blue-700">Questions</div>
              </div>
              <div className="text-center p-1.5 bg-green-50 rounded-lg">
                <div className="text-sm font-bold text-green-600">2min</div>
                <div className="text-xs text-green-700">Average</div>
              </div>
              <div className="text-center p-1.5 bg-purple-50 rounded-lg">
                <div className="text-sm font-bold text-purple-600">85%</div>
                <div className="text-xs text-purple-700">Pass Rate</div>
              </div>
            </div>

            {/* Tips */}
            <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-2">
              <div className="flex items-start space-x-2">
                <div className="w-3 h-3 bg-yellow-400 rounded-full flex items-center justify-center mt-0.5">
                  <span className="text-white text-xs">💡</span>
                </div>
                <div>
                  <h6 className="font-semibold text-yellow-800 text-xs">Pro Tip</h6>
                  <p className="text-yellow-700 text-xs">Read each option carefully for best results.</p>
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between pt-2 border-t border-gray-100">
              <span className="text-xs text-purple-600 font-semibold bg-purple-50 px-2 py-1 rounded-full">
                Level 1: Recognition
              </span>
              <div className="flex items-center space-x-1">
                <div className="w-1.5 h-1.5 bg-purple-400 rounded-full animate-pulse"></div>
                <div className="w-1.5 h-1.5 bg-purple-300 rounded-full animate-pulse" style={{animationDelay: '0.2s'}}></div>
                <div className="w-1.5 h-1.5 bg-purple-200 rounded-full animate-pulse" style={{animationDelay: '0.4s'}}></div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

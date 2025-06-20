import { MessageSquare, Star, Brain, Target, Sparkles, User, Clock } from 'lucide-react'

interface Level2SlideProps {
  showTypingDemo: boolean
  typedText: string
  onStartTypingDemo: () => void
}

export default function Level2Slide({ showTypingDemo, typedText, onStartTypingDemo }: Level2SlideProps) {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 items-center animate-slide-up">
      {/* Left: Instructions */}
      <div className="space-y-8">
        <div className="relative">
          <div className="absolute -inset-1 bg-gradient-to-r from-purple-500 to-pink-500 rounded-xl blur opacity-25 animate-pulse"></div>
          <div className="relative bg-gradient-to-r from-purple-500 to-pink-500 text-white p-6 rounded-xl">
            <div className="flex items-center space-x-3 mb-4">
              <MessageSquare className="w-6 h-6" />
              <h4 className="font-semibold text-lg">Expression Challenge</h4>
            </div>
            <p className="text-purple-100 leading-relaxed">
              &ldquo;Explain how useState works and why it&rsquo;s useful in your own words.&rdquo;
            </p>
          </div>
        </div>

        <div className="space-y-4">
          <h4 className="font-semibold text-xl text-[var(--foreground)] flex items-center space-x-2">
            <Star className="w-5 h-5 text-yellow-500" />
            <span>Your Turn:</span>
          </h4>
          <div className="space-y-3">
            {[
              { icon: MessageSquare, text: "Explain in your own words", delay: "0ms" },
              { icon: Brain, text: "AI evaluates your understanding", delay: "200ms" },
              { icon: Target, text: "Receive personalized feedback", delay: "400ms" },
              { icon: Sparkles, text: "Deepen your comprehension", delay: "600ms" }
            ].map((item, index) => (
              <div 
                key={index}
                className="flex items-center space-x-3 p-3 rounded-lg hover:bg-gray-50 transition-all duration-300 animate-slide-in"
                style={{ animationDelay: item.delay }}
              >
                <div className="w-8 h-8 bg-gradient-to-r from-pink-100 to-pink-200 rounded-full flex items-center justify-center">
                  <item.icon className="w-4 h-4 text-pink-600" />
                </div>
                <span className="text-[var(--foreground-secondary)]">{item.text}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Right: Interactive Demo */}
      <div className="relative">
        <div className="absolute -inset-1 bg-gradient-to-r from-pink-400 to-purple-500 rounded-xl blur opacity-25 animate-pulse"></div>
        <div className="relative bg-white rounded-xl p-8 border border-gray-100 shadow-2xl">
          <div className="space-y-6">
            <div className="text-center">
              <div className="w-20 h-20 bg-gradient-to-r from-pink-100 to-purple-200 rounded-full flex items-center justify-center mx-auto animate-bounce-gentle">
                <User className="w-10 h-10 text-pink-600" />
              </div>
              <h5 className="font-bold text-xl text-gray-900 mt-4">Your Explanation</h5>
            </div>

            <div className="bg-gray-50 rounded-lg p-6">
              <div className="flex items-center space-x-2 mb-3">
                <div className="w-3 h-3 bg-green-400 rounded-full animate-pulse"></div>
                <span className="text-xs text-gray-500 font-medium">Typing...</span>
              </div>
              
              <div className="min-h-[100px] bg-white rounded border-2 border-dashed border-gray-200 p-4">
                {!showTypingDemo ? (
                  <button
                    onClick={onStartTypingDemo}
                    className="w-full h-full flex items-center justify-center text-gray-400 hover:text-gray-600 transition-colors"
                  >
                    <div className="text-center">
                      <MessageSquare className="w-8 h-8 mx-auto mb-2" />
                      <span className="text-sm">Click to see typing demo</span>
                    </div>
                  </button>
                ) : (
                  <p className="text-gray-700 leading-relaxed">
                    {typedText}
                    <span className="inline-block w-0.5 h-5 bg-purple-500 ml-1 animate-blink"></span>
                  </p>
                )}
              </div>
            </div>

            <div className="flex items-center justify-between pt-4 border-t border-gray-100">
              <span className="text-xs text-pink-600 font-semibold bg-pink-50 px-3 py-1 rounded-full">
                Level 2: Expression
              </span>
              <div className="flex items-center space-x-2 text-xs text-gray-500">
                <Clock className="w-3 h-3" />
                <span>AI Analysis in progress...</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

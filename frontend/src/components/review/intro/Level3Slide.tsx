import { Code, Trophy, Target, Brain, Sparkles } from 'lucide-react'

export default function Level3Slide() {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 items-center animate-slide-up">
      {/* Left: Instructions */}
      <div className="space-y-5">
        <div className="relative">
          <div className="absolute -inset-1 bg-gradient-to-r from-pink-500 to-red-500 rounded-xl blur opacity-25 animate-pulse"></div>
          <div className="relative bg-gradient-to-r from-pink-500 to-red-500 text-white p-4 rounded-xl">
            <div className="flex items-center space-x-2 mb-3">
              <Code className="w-5 h-5" />
              <h4 className="font-semibold text-base">Application Challenge</h4>
            </div>
            <p className="text-pink-100 leading-snug text-sm">
              &ldquo;Build a counter component using useState. Show the increment and decrement functionality.&rdquo;
            </p>
          </div>
        </div>

        <div className="space-y-3">
          <h4 className="font-semibold text-lg text-[var(--foreground)] flex items-center space-x-2">
            <Trophy className="w-4 h-4 text-yellow-500" />
            <span>Master Level:</span>
          </h4>
          <div className="space-y-2">
            {[
              { icon: Code, text: "Solve real-world problems", delay: "0ms" },
              { icon: Target, text: "Apply knowledge practically", delay: "200ms" },
              { icon: Brain, text: "Think like a developer", delay: "400ms" },
              { icon: Trophy, text: "Achieve true mastery", delay: "600ms" }
            ].map((item, index) => (
              <div
                key={index}
                className="flex items-center space-x-2 p-2 rounded-lg hover:bg-gray-50 transition-all duration-300 animate-slide-in"
                style={{ animationDelay: item.delay }}
              >
                <div className="w-6 h-6 bg-gradient-to-r from-red-100 to-pink-200 rounded-full flex items-center justify-center">
                  <item.icon className="w-3 h-3 text-red-600" />
                </div>
                <span className="text-[var(--foreground-secondary)] text-sm">{item.text}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Right: Code Demo */}
      <div className="relative">
        <div className="absolute -inset-1 bg-gradient-to-r from-red-400 to-pink-500 rounded-xl blur opacity-25 animate-pulse"></div>
        <div className="relative bg-white rounded-xl p-5 border border-gray-100 shadow-2xl">
          <div className="space-y-4">
            <div className="text-center">
              <div className="w-14 h-14 bg-gradient-to-r from-red-100 to-pink-200 rounded-full flex items-center justify-center mx-auto animate-bounce-gentle">
                <Trophy className="w-7 h-7 text-red-600" />
              </div>
              <h5 className="font-bold text-lg text-gray-900 mt-2">Code Challenge</h5>
            </div>

            <div className="bg-gray-900 rounded-lg overflow-hidden">
              <div className="bg-gray-800 px-3 py-1.5 flex items-center space-x-2">
                <div className="w-2.5 h-2.5 bg-red-400 rounded-full"></div>
                <div className="w-2.5 h-2.5 bg-yellow-400 rounded-full"></div>
                <div className="w-2.5 h-2.5 bg-green-400 rounded-full"></div>
                <span className="text-gray-400 text-xs ml-2">Counter.jsx</span>
              </div>
              <div className="p-4">
                <pre className="text-xs">
                  <code className="text-green-400">
                    <span className="text-blue-400">const</span> <span className="text-yellow-300">[count, setCount]</span> = <span className="text-purple-400">useState</span>(<span className="text-orange-400">0</span>)
                  </code>
                </pre>
                <pre className="text-xs mt-1">
                  <code className="text-gray-300">
                    <span className="text-gray-500">{/* Your solution here... */}</span>
                  </code>
                </pre>
              </div>
            </div>

            <div className="bg-blue-50 rounded-lg p-3">
              <div className="flex items-center space-x-2 mb-2">
                <Sparkles className="w-3 h-3 text-blue-600" />
                <span className="text-xs font-semibold text-blue-800">Live Preview</span>
              </div>
              <div className="bg-white rounded border p-3 text-center">
                <div className="text-lg font-bold text-gray-800 mb-2">Counter: 5</div>
                <div className="flex items-center justify-center space-x-2">
                  <button className="px-3 py-1.5 bg-red-500 text-white rounded hover:bg-red-600 transition-colors text-sm">
                    -
                  </button>
                  <button className="px-3 py-1.5 bg-green-500 text-white rounded hover:bg-green-600 transition-colors text-sm">
                    +
                  </button>
                </div>
              </div>
            </div>

            <div className="relative">
              <div className="absolute -inset-0.5 bg-gradient-to-r from-green-400 to-emerald-500 rounded-lg blur-sm opacity-30"></div>
              <div className="relative bg-green-50 border border-green-200 rounded-lg p-2.5">
                <div className="flex items-center space-x-2 text-green-700 text-xs">
                  <Trophy className="w-3 h-3" />
                  <span className="font-medium">Perfect! You&apos;ve mastered useState implementation.</span>
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between pt-3 border-t border-gray-100">
              <span className="text-xs text-red-600 font-semibold bg-red-50 px-2 py-1 rounded-full">
                Level 3: Application
              </span>
              <div className="flex items-center space-x-1">
                <div className="w-1.5 h-1.5 bg-red-400 rounded-full animate-pulse"></div>
                <div className="w-1.5 h-1.5 bg-pink-400 rounded-full animate-pulse" style={{animationDelay: '0.2s'}}></div>
                <div className="w-1.5 h-1.5 bg-red-300 rounded-full animate-pulse" style={{animationDelay: '0.4s'}}></div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

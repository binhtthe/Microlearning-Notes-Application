import { TrendingUp, Target, Network } from 'lucide-react'

export default function LearningInsightsSection() {
  return (
    <div className="mt-8">
      <div className="bg-[var(--card)] rounded-xl border border-[var(--border)] overflow-hidden">
        <div className="p-6 border-b border-[var(--border)]">
          <h3 className="text-lg font-semibold">Learning Insights</h3>
          <p className="text-sm text-[var(--foreground-secondary)] mt-1">
            AI-powered recommendations to optimize your learning
          </p>
        </div>
        <div className="p-6">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="text-center">
              <div className="w-12 h-12 bg-[var(--success-light)] rounded-lg flex items-center justify-center mx-auto mb-3">
                <TrendingUp className="w-6 h-6 text-[var(--success)]" />
              </div>
              <h4 className="font-semibold mb-2">Optimal Study Time</h4>
              <p className="text-sm text-[var(--foreground-secondary)]">
                Your peak learning performance is between 9-11 AM
              </p>
            </div>

            <div className="text-center">
              <div className="w-12 h-12 bg-[var(--warning-light)] rounded-lg flex items-center justify-center mx-auto mb-3">
                <Target className="w-6 h-6 text-[var(--warning)]" />
              </div>
              <h4 className="font-semibold mb-2">Focus Areas</h4>
              <p className="text-sm text-[var(--foreground-secondary)]">
                Strengthen connections in Machine Learning concepts
              </p>
            </div>

            <div className="text-center">
              <div className="w-12 h-12 bg-[var(--primary-light)] rounded-lg flex items-center justify-center mx-auto mb-3">
                <Network className="w-6 h-6 text-[var(--primary)]" />
              </div>
              <h4 className="font-semibold mb-2">Knowledge Gaps</h4>
              <p className="text-sm text-[var(--foreground-secondary)]">
                3 unconnected atoms detected in your knowledge graph
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

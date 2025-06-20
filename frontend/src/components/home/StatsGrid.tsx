import { Brain, Zap, Calendar, TrendingUp } from 'lucide-react'

interface StatsGridProps {
  stats: {
    knowledgeHealth: number
    totalAtoms: number
    reviewStreak: number
    weeklyProgress: number
  }
}

export default function StatsGrid({ stats }: StatsGridProps) {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
      <div className="bg-[var(--card)] p-6 rounded-xl border border-[var(--border)] hover:shadow-md transition-shadow">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm text-[var(--foreground-secondary)] mb-1">Knowledge Health</p>
            <p className="text-2xl font-semibold text-[var(--success)]">{stats.knowledgeHealth}%</p>
          </div>
          <div className="p-3 bg-[var(--success-light)] rounded-lg">
            <Brain className="w-6 h-6 text-[var(--success)]" />
          </div>
        </div>
      </div>

      <div className="bg-[var(--card)] p-6 rounded-xl border border-[var(--border)] hover:shadow-md transition-shadow">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm text-[var(--foreground-secondary)] mb-1">Total Atoms</p>
            <p className="text-2xl font-semibold">{stats.totalAtoms}</p>
          </div>
          <div className="p-3 bg-[var(--primary-light)] rounded-lg">
            <Zap className="w-6 h-6 text-[var(--primary)]" />
          </div>
        </div>
      </div>

      <div className="bg-[var(--card)] p-6 rounded-xl border border-[var(--border)] hover:shadow-md transition-shadow">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm text-[var(--foreground-secondary)] mb-1">Review Streak</p>
            <p className="text-2xl font-semibold text-[var(--warning)]">{stats.reviewStreak} days</p>
          </div>
          <div className="p-3 bg-[var(--warning-light)] rounded-lg">
            <Calendar className="w-6 h-6 text-[var(--warning)]" />
          </div>
        </div>
      </div>

      <div className="bg-[var(--card)] p-6 rounded-xl border border-[var(--border)] hover:shadow-md transition-shadow">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm text-[var(--foreground-secondary)] mb-1">Weekly Progress</p>
            <p className="text-2xl font-semibold text-[var(--primary)]">{stats.weeklyProgress}%</p>
          </div>
          <div className="p-3 bg-[var(--primary-light)] rounded-lg">
            <TrendingUp className="w-6 h-6 text-[var(--primary)]" />
          </div>
        </div>
      </div>
    </div>
  )
}

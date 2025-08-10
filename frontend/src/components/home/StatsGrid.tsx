import { Brain, BookOpen, Calendar, FileText } from 'lucide-react'

interface StatsGridProps {
  stats: {
    knowledgeHealth: number
    totalAtoms: number
    reviewStreak: number
    totalNotes: number
  }
}

export default function StatsGrid({ stats }: StatsGridProps) {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
      {/* 1. Knowledge Health */}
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

      {/* 2. Total Notes */}
      <div className="bg-[var(--card)] p-6 rounded-xl border border-[var(--border)] hover:shadow-md transition-shadow">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm text-[var(--foreground-secondary)] mb-1">Total Notes</p>
            <p className="text-2xl font-semibold text-blue-600">{stats.totalNotes}</p>
          </div>
          <div className="p-3 bg-blue-100 rounded-lg">
            <FileText className="w-6 h-6 text-blue-600" />
          </div>
        </div>
      </div>

      {/* 3. Total Atoms */}
      <div className="bg-[var(--card)] p-6 rounded-xl border border-[var(--border)] hover:shadow-md transition-shadow">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm text-[var(--foreground-secondary)] mb-1">Total Atoms</p>
            <p className="text-2xl font-semibold text-[var(--primary)]">{stats.totalAtoms}</p>
          </div>
          <div className="p-3 bg-[var(--primary-light)] rounded-lg">
            <BookOpen className="w-6 h-6 text-[var(--primary)]" />
          </div>
        </div>
      </div>

      {/* 4. Review Streak */}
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
    </div>
  )
}

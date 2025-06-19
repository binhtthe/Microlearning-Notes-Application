import Link from 'next/link'
import { Plus, Network, Target, BarChart3 } from 'lucide-react'

export default function QuickActionsSection() {
  return (
    <div className="bg-[var(--card)] rounded-xl border border-[var(--border)] overflow-hidden">
      <div className="p-4 border-b border-[var(--border)]">
        <h3 className="font-semibold">Quick Actions</h3>
      </div>
      <div className="p-4 space-y-2">
        <Link href="/notes/create">
          <button className="w-full flex items-center space-x-3 p-3 hover:bg-[var(--accent)] rounded-lg transition-colors text-left">
            <Plus className="w-4 h-4 text-[var(--primary)]" />
            <span className="text-sm">Create New Note</span>
          </button>
        </Link>
        <button className="w-full flex items-center space-x-3 p-3 hover:bg-[var(--accent)] rounded-lg transition-colors text-left">
          <Network className="w-4 h-4 text-[var(--primary)]" />
          <span className="text-sm">Explore Knowledge Graph</span>
        </button>
        <button className="w-full flex items-center space-x-3 p-3 hover:bg-[var(--accent)] rounded-lg transition-colors text-left">
          <Target className="w-4 h-4 text-[var(--primary)]" />
          <span className="text-sm">Practice Recall</span>
        </button>
        <button className="w-full flex items-center space-x-3 p-3 hover:bg-[var(--accent)] rounded-lg transition-colors text-left">
          <BarChart3 className="w-4 h-4 text-[var(--primary)]" />
          <span className="text-sm">View Analytics</span>
        </button>
      </div>
    </div>
  )
}

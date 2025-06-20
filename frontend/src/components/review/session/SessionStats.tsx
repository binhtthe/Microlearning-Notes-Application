interface SessionStatsProps {
  atomsCount: number
}

export default function SessionStats({ atomsCount }: SessionStatsProps) {
  return (
    <div className="grid grid-cols-3 gap-4 mb-8">
      <div className="bg-[var(--card)] border border-[var(--border)] rounded-lg p-4">
        <div className="text-2xl font-bold text-emerald-500">{atomsCount}</div>
        <div className="text-sm text-[var(--foreground-secondary)]">Atoms to Review</div>
      </div>
      <div className="bg-[var(--card)] border border-[var(--border)] rounded-lg p-4">
        <div className="text-2xl font-bold text-blue-500">3</div>
        <div className="text-sm text-[var(--foreground-secondary)]">Levels per Atom</div>
      </div>
      <div className="bg-[var(--card)] border border-[var(--border)] rounded-lg p-4">
        <div className="text-2xl font-bold text-purple-500">
          {Math.round(atomsCount * 2.5)}
        </div>
        <div className="text-sm text-[var(--foreground-secondary)]">Est. Minutes</div>
      </div>
    </div>
  )
}

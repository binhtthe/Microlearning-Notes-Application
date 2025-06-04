import { Tag } from 'lucide-react';

interface TagBadgeProps {
  tag: string;
  selected: boolean;
  onClick: () => void;
}

export default function TagBadge({ tag, selected, onClick }: TagBadgeProps) {
  return (
    <button
      onClick={onClick}
      className={`flex items-center gap-1 text-sm px-3 py-1 rounded-full border border-[var(--border)] transition-colors ${
        selected ? 'bg-[var(--primary)] text-white' : 'hover:bg-[var(--accent)] text-[var(--foreground-secondary)]'
      }`}
    >
      <Tag className="w-3 h-3" /> {tag}
    </button>
  );
}

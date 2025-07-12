import { ChevronLeft, ChevronRight } from 'lucide-react'

interface PaginationControlsProps {
  currentPage: number
  totalPages: number
  startIndex: number
  endIndex: number
  totalAtoms: number
  onPageChange: (page: number) => void
}

export default function PaginationControls({
  currentPage,
  totalPages,
  startIndex,
  endIndex,
  totalAtoms,
  onPageChange
}: PaginationControlsProps) {
  return (
    <div className="flex items-center justify-between mt-2.5">
      <div className="text-sm text-[var(--foreground-secondary)]">
        Showing {startIndex + 1}-{Math.min(endIndex, totalAtoms)} of {totalAtoms} atoms
      </div>
      <div className="flex items-center space-x-2">
        <button
          onClick={() => onPageChange(Math.max(currentPage - 1, 1))}
          disabled={currentPage === 1}
          className="p-2 rounded-md border border-[var(--border)] hover:bg-[var(--accent)] disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
        >
          <ChevronLeft className="w-4 h-4" />
        </button>

        <div className="flex items-center space-x-1">
          {(() => {
            let pages = [];
            if (totalPages <= 1) {
              pages = [1];
            } else if (totalPages <= 3) {
              for (let i = 1; i <= totalPages; i++) pages.push(i);
            } else if (currentPage === 1) {
              pages = [1, 2, 3];
            } else if (currentPage === totalPages) {
              pages = [totalPages - 2, totalPages - 1, totalPages];
            } else {
              pages = [currentPage - 1, currentPage, currentPage + 1];
            }
            return pages.map((page) => (
              <button
                key={page}
                onClick={() => onPageChange(page)}
                className={`px-3 py-1 rounded-md text-sm transition-colors ${
                  currentPage === page
                    ? 'bg-[var(--primary)] text-white'
                    : 'hover:bg-[var(--accent)] text-[var(--foreground-secondary)]'
                }`}
                style={{ minWidth: 36, textAlign: 'center' }}
              >
                {page}
              </button>
            ));
          })()}
        </div>

        <button
          onClick={() => onPageChange(Math.min(currentPage + 1, totalPages))}
          disabled={currentPage === totalPages}
          className="p-2 rounded-md border border-[var(--border)] hover:bg-[var(--accent)] disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
        >
          <ChevronRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  )
}

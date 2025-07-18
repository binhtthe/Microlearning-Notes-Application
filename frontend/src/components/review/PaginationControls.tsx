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
            const pages = [];
            let startPage = Math.max(1, currentPage - 1);
            const endPage = Math.min(totalPages, startPage + 2);
            
            // Adjust if we're near the end
            if (endPage - startPage < 2) {
              startPage = Math.max(1, endPage - 2);
            }
            
            for (let i = startPage; i <= endPage; i++) {
              pages.push(i);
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

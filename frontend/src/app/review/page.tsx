"use client";

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import DashboardLayout from '../../components/DashboardLayout';
import ReviewSummary from '../../components/review/ReviewSummary';
import ReviewAtomCard from '../../components/review/ReviewAtomCard';
import { Button } from '../../components/ui/Button';
import { ExtractedAtom } from '../../types/atom';
import { reviewService } from '../../services/reviewService';
import { 
  Filter, 
  SortAsc, 
  Search, 
  RefreshCw,
  Calendar,
  Clock,
  Target
} from 'lucide-react';

type SortOption = 'dueDate' | 'difficulty' | 'mastery' | 'lastReview';
type FilterOption = 'all' | 'overdue' | 'easy' | 'medium' | 'hard';

export default function ReviewPage() {
  const router = useRouter();
  const [atoms, setAtoms] = useState<ExtractedAtom[]>([]);
  const [filteredAtoms, setFilteredAtoms] = useState<ExtractedAtom[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<SortOption>('dueDate');
  const [filterBy, setFilterBy] = useState<FilterOption>('all');

  useEffect(() => {
    loadScheduledAtoms();
  }, []);

  useEffect(() => {
    applyFiltersAndSort();
  }, [atoms, searchQuery, sortBy, filterBy]);

  const loadScheduledAtoms = async () => {
    try {
      setLoading(true);
      setError(null);
      const scheduledAtoms = await reviewService.getScheduledAtoms();
      setAtoms(scheduledAtoms);
    } catch (err) {
      setError('Failed to load scheduled atoms. Please try again.');
      console.error('Error loading atoms:', err);
    } finally {
      setLoading(false);
    }
  };

  const applyFiltersAndSort = () => {
    let filtered = [...atoms];

    // Apply search filter
    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase();
      filtered = filtered.filter(atom => 
        atom.title.toLowerCase().includes(query) ||
        atom.content.toLowerCase().includes(query) ||
        atom.tags.some(tag => tag.toLowerCase().includes(query))
      );
    }

    // Apply category filter
    if (filterBy !== 'all') {
      const now = new Date();
      filtered = filtered.filter(atom => {
        switch (filterBy) {
          case 'overdue':
            return new Date(atom.nextReviewDate!) < now;
          case 'easy':
            return (atom.difficultyScore || 0) < 0.4;
          case 'medium':
            return (atom.difficultyScore || 0) >= 0.4 && (atom.difficultyScore || 0) < 0.7;
          case 'hard':
            return (atom.difficultyScore || 0) >= 0.7;
          default:
            return true;
        }
      });
    }

    // Apply sorting
    filtered.sort((a, b) => {
      switch (sortBy) {
        case 'dueDate':
          const aOverdue = new Date(a.nextReviewDate!) < new Date();
          const bOverdue = new Date(b.nextReviewDate!) < new Date();
          if (aOverdue && !bOverdue) return -1;
          if (!aOverdue && bOverdue) return 1;
          return new Date(a.nextReviewDate!).getTime() - new Date(b.nextReviewDate!).getTime();
        
        case 'difficulty':
          return (b.difficultyScore || 0) - (a.difficultyScore || 0);
        
        case 'mastery':
          const aMastery = Math.min(100, Math.round(((a.easeFactor || 2.5) - 1.3) * 50));
          const bMastery = Math.min(100, Math.round(((b.easeFactor || 2.5) - 1.3) * 50));
          return aMastery - bMastery; // Lower mastery first
        
        case 'lastReview':
          const aDate = a.lastReviewDate ? new Date(a.lastReviewDate).getTime() : 0;
          const bDate = b.lastReviewDate ? new Date(b.lastReviewDate).getTime() : 0;
          return aDate - bDate; // Oldest first
        
        default:
          return 0;
      }
    });

    setFilteredAtoms(filtered);
  };

  const handleStartReviewSession = () => {
    router.push('/review/session');
  };

  const handleStartSingleReview = (atomId: string) => {
    router.push(`/review/session?atomId=${atomId}`);
  };

  const getSortLabel = (option: SortOption) => {
    switch (option) {
      case 'dueDate': return 'Due Date';
      case 'difficulty': return 'Difficulty';
      case 'mastery': return 'Mastery Level';
      case 'lastReview': return 'Last Review';
    }
  };

  const getFilterLabel = (option: FilterOption) => {
    switch (option) {
      case 'all': return 'All Atoms';
      case 'overdue': return 'Overdue';
      case 'easy': return 'Easy';
      case 'medium': return 'Medium';
      case 'hard': return 'Hard';
    }
  };

  if (loading) {
    return (
      <DashboardLayout>
        <div className="flex items-center justify-center min-h-[400px]">
          <div className="text-center">
            <RefreshCw className="w-8 h-8 animate-spin text-[var(--primary)] mx-auto mb-4" />
            <p className="text-[var(--muted)]">Loading your review session...</p>
          </div>
        </div>
      </DashboardLayout>
    );
  }

  if (error) {
    return (
      <DashboardLayout>
        <div className="flex items-center justify-center min-h-[400px]">
          <div className="text-center">
            <div className="w-12 h-12 bg-[var(--error)]/10 rounded-full flex items-center justify-center mx-auto mb-4">
              <Target className="w-6 h-6 text-[var(--error)]" />
            </div>
            <h3 className="text-lg font-medium text-[var(--foreground)] mb-2">
              Failed to Load Review Session
            </h3>
            <p className="text-[var(--muted)] mb-4">{error}</p>
            <Button onClick={loadScheduledAtoms}>
              <RefreshCw className="w-4 h-4 mr-2" />
              Try Again
            </Button>
          </div>
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout>
      <div className="max-w-6xl mx-auto space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-[var(--foreground)]">Review Session</h1>
            <p className="text-[var(--muted)] mt-1">
              Review your scheduled atoms to strengthen your memory
            </p>
          </div>
          
          <Button onClick={loadScheduledAtoms} variant="outline" size="sm">
            <RefreshCw className="w-4 h-4 mr-2" />
            Refresh
          </Button>
        </div>

        {/* Review Summary */}
        <ReviewSummary 
          atoms={atoms}
          onStartReviewSession={atoms.length > 0 ? handleStartReviewSession : undefined}
        />

        {/* Controls */}
        {atoms.length > 0 && (
          <div className="flex flex-col sm:flex-row gap-4 items-start sm:items-center justify-between">
            {/* Search */}
            <div className="relative flex-1 max-w-md">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-[var(--muted)]" />
              <input
                type="text"
                placeholder="Search atoms..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-10 pr-4 py-2 bg-[var(--accent)] border border-[var(--border)] rounded-lg text-sm placeholder:text-[var(--muted)]"
              />
            </div>

            {/* Filters and Sort */}
            <div className="flex items-center space-x-3">
              <select
                value={filterBy}
                onChange={(e) => setFilterBy(e.target.value as FilterOption)}
                className="px-3 py-2 bg-[var(--accent)] border border-[var(--border)] rounded-lg text-sm"
              >
                {(['all', 'overdue', 'easy', 'medium', 'hard'] as FilterOption[]).map(option => (
                  <option key={option} value={option}>
                    {getFilterLabel(option)}
                  </option>
                ))}
              </select>

              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as SortOption)}
                className="px-3 py-2 bg-[var(--accent)] border border-[var(--border)] rounded-lg text-sm"
              >
                {(['dueDate', 'difficulty', 'mastery', 'lastReview'] as SortOption[]).map(option => (
                  <option key={option} value={option}>
                    Sort by {getSortLabel(option)}
                  </option>
                ))}
              </select>
            </div>
          </div>
        )}

        {/* Atoms List */}
        {filteredAtoms.length > 0 ? (
          <div className="grid gap-4">
            {filteredAtoms.map((atom) => (
              <ReviewAtomCard
                key={atom.atomId}
                atom={atom}
                onStartReview={handleStartSingleReview}
              />
            ))}
          </div>
        ) : atoms.length > 0 ? (
          <div className="text-center py-12">
            <Search className="w-12 h-12 text-[var(--muted)] mx-auto mb-4" />
            <h3 className="text-lg font-medium text-[var(--foreground)] mb-2">
              No atoms found
            </h3>
            <p className="text-[var(--muted)]">
              Try adjusting your search or filter criteria.
            </p>
          </div>
        ) : null}
      </div>
    </DashboardLayout>
  );
}

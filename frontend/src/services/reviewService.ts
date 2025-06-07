import { ExtractedAtom } from '../types/atom';

export interface ReviewResult {
  atomId: string;
  quality: number; // 1-5 scale (1=complete blackout, 5=perfect recall)
  responseTime: number; // in seconds
  wasCorrect: boolean;
}

export interface ReviewStats {
  totalAtoms: number;
  dueToday: number;
  overdue: number;
  reviewStreak: number;
  averageMastery: number;
}

export const reviewService = {
  /**
   * Get atoms scheduled for review today
   */
  async getScheduledAtoms(userId?: string): Promise<ExtractedAtom[]> {
    try {
      // For now, return mock data since we don't have the backend endpoint yet
      // In production, this would be: const response = await fetch(`${API_URL}/review/scheduled/${userId}`);
      
      const mockAtoms: ExtractedAtom[] = [
        {
          atomId: "atom-1",
          userId: userId || "user-1",
          title: "React Hooks Fundamentals",
          content: "React hooks allow functional components to use state and other React features without writing a class component. The most commonly used hooks are useState for managing component state and useEffect for handling side effects like API calls, subscriptions, or manually changing the DOM.",
          type: "concept",
          importanceScore: 0.8,
          difficultyScore: 0.6,
          currentInterval: 3,
          easeFactor: 2.5,
          reviewCount: 5,
          nextReviewDate: new Date().toISOString(),
          lastReviewDate: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000).toISOString(),
          tags: ["react", "hooks", "frontend"],
          createdAt: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString(),
          updatedAt: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000).toISOString()
        },
        {
          atomId: "atom-2",
          userId: userId || "user-1",
          title: "Spaced Repetition Algorithm",
          content: "Spaced repetition is a learning technique that incorporates increasing intervals of time between subsequent review of previously learned material. The SM-2 algorithm uses an ease factor that adjusts based on how well you remember the information.",
          type: "concept",
          importanceScore: 0.9,
          difficultyScore: 0.7,
          currentInterval: 1,
          easeFactor: 2.3,
          reviewCount: 2,
          nextReviewDate: new Date(Date.now() - 1 * 24 * 60 * 60 * 1000).toISOString(), // Overdue
          lastReviewDate: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000).toISOString(),
          tags: ["learning", "memory", "algorithm"],
          createdAt: new Date(Date.now() - 10 * 24 * 60 * 60 * 1000).toISOString(),
          updatedAt: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000).toISOString()
        },
        {
          atomId: "atom-3",
          userId: userId || "user-1",
          title: "TypeScript Generics",
          content: "TypeScript generics provide a way to create reusable components that can work with multiple types while maintaining type safety. They allow you to define functions, classes, and interfaces that work with various types without losing type information.",
          type: "concept",
          importanceScore: 0.7,
          difficultyScore: 0.8,
          currentInterval: 7,
          easeFactor: 2.8,
          reviewCount: 8,
          nextReviewDate: new Date().toISOString(),
          lastReviewDate: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString(),
          tags: ["typescript", "generics", "types"],
          createdAt: new Date(Date.now() - 14 * 24 * 60 * 60 * 1000).toISOString(),
          updatedAt: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString()
        },
        {
          atomId: "atom-4",
          userId: userId || "user-1",
          title: "Database Indexing",
          content: "Database indexes are data structures that improve the speed of data retrieval operations on a database table. They work like an index in a book, providing a fast path to locate specific rows without scanning the entire table.",
          type: "concept",
          importanceScore: 0.8,
          difficultyScore: 0.6,
          currentInterval: 14,
          easeFactor: 2.6,
          reviewCount: 12,
          nextReviewDate: new Date(Date.now() + 1 * 24 * 60 * 60 * 1000).toISOString(), // Due tomorrow
          lastReviewDate: new Date(Date.now() - 14 * 24 * 60 * 60 * 1000).toISOString(),
          tags: ["database", "performance", "indexing"],
          createdAt: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString(),
          updatedAt: new Date(Date.now() - 14 * 24 * 60 * 60 * 1000).toISOString()
        }
      ];

      // Filter atoms that are due today or overdue
      const today = new Date();
      today.setHours(23, 59, 59, 999); // End of today
      
      const dueAtoms = mockAtoms.filter(atom => {
        const dueDate = new Date(atom.nextReviewDate!);
        return dueDate <= today;
      });

      return dueAtoms;
    } catch (error) {
      console.error('Error fetching scheduled atoms:', error);
      throw error;
    }
  },

  /**
   * Submit review result for an atom
   */
  async submitReviewResult(result: ReviewResult): Promise<void> {
    try {
      // For now, just log the result since we don't have the backend endpoint yet
      // In production, this would be: await fetch(`${API_URL}/review/submit`, { method: 'POST', body: JSON.stringify(result) });
      
      console.log('Review result submitted:', result);
      
      // Simulate API delay
      await new Promise(resolve => setTimeout(resolve, 500));
    } catch (error) {
      console.error('Error submitting review result:', error);
      throw error;
    }
  },

  /**
   * Get review statistics for the user
   */
  async getReviewStats(userId?: string): Promise<ReviewStats> {
    try {
      // Calculate stats from mock data
      const allAtoms = await this.getScheduledAtoms(userId);
      const now = new Date();
      
      const dueToday = allAtoms.filter(atom => {
        const dueDate = new Date(atom.nextReviewDate!);
        return dueDate.toDateString() === now.toDateString();
      }).length;
      
      const overdue = allAtoms.filter(atom => new Date(atom.nextReviewDate!) < now).length;
      
      const totalMastery = allAtoms.reduce((sum, atom) => sum + (atom.easeFactor || 0), 0);
      const averageMastery = allAtoms.length > 0 ? Math.round((totalMastery / allAtoms.length) * 20) : 0; // Convert to percentage
      
      return {
        totalAtoms: 347, // Mock total
        dueToday: allAtoms.length,
        overdue,
        reviewStreak: 15, // Mock streak
        averageMastery
      };
    } catch (error) {
      console.error('Error fetching review stats:', error);
      throw error;
    }
  }
};

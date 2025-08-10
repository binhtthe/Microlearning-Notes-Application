import { ReviewAtom } from '@/services/unifiedReviewService'
import { QuestionType, QuestionTypeOption } from '@/types/unifiedReviewSession'

// UI-friendly atom interface for the dashboard
export interface UIReviewAtom {
  id: string
  title: string
  content: string
  difficulty: number
  importance: number
  // Legacy review fields removed - will be calculated by backend when needed:
  // - lastReview, reviewCount
  masteryLevel: number
  category: string
  tags: string[]
  nextReview: string
  reviewLevel: number
  // Enhanced with level statistics for consistent next review level display
  levelStatistics?: Record<string, unknown> // Level statistics from backend
}

// Helper function to format relative time
export const formatRelativeTime = (date: Date): string => {
  const now = new Date()
  const diffMs = now.getTime() - date.getTime()
  const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24))

  if (diffDays === 0) return 'Today'
  if (diffDays === 1) return '1 day ago'
  if (diffDays < 7) return `${diffDays} days ago`
  if (diffDays < 14) return '1 week ago'
  if (diffDays < 30) return `${Math.floor(diffDays / 7)} weeks ago`
  return `${Math.floor(diffDays / 30)} months ago`
}

// Helper function to convert ReviewAtom to UIReviewAtom
export const convertToUIAtom = (atom: ReviewAtom): UIReviewAtom => {
  // Legacy easeFactor field removed - using default mastery level
  const masteryLevel = 50; // Default mastery level until backend provides calculated value

  // Legacy lastReviewDate field removed - will be calculated by backend when needed

  // Using priority-based algorithm - atoms are already filtered to be due for review
  const isOverdue = false // All atoms in due review list are ready for review

  // Extract category from type, prioritizing the type field from database
  const category = atom.type || 'General'

  // Ensure tags is always an array
  let tags = Array.isArray(atom.tags) ? atom.tags : []

  // TEMPORARY: Add fallback tags while backend is being fixed
  if (tags.length === 0) {
    const atomTagsMap: { [key: string]: string[] } = {
      'atom-001': ['biology', 'plants', 'photosynthesis', 'biochemistry', 'energy'],
      'atom-002': ['biology', 'genetics', 'DNA', 'molecular-biology', 'structure'],
      'atom-003': ['biology', 'cell-biology', 'mitochondria', 'ATP', 'cellular-respiration', 'metabolism'],
      'atom-004': ['chemistry', 'periodic-table', 'elements', 'atomic-number', 'chemical-properties'],
      'atom-005': ['physics', 'electromagnetic', 'spectrum', 'waves', 'radiation', 'frequency'],
      'atom-006': ['biology', 'cell-division', 'mitosis', 'reproduction', 'growth'],
      'atom-007': ['chemistry', 'atomic-structure', 'atoms', 'electrons', 'nucleus', 'physics'],
      'atom-008': ['biology', 'genetics', 'gene-editing', 'CRISPR', 'biotechnology', 'DNA']
    }

    if (atomTagsMap[atom.atomId]) {
      tags = atomTagsMap[atom.atomId]
    }
  }

  return {
    id: atom.atomId,
    title: atom.title || atom.content?.substring(0, 60) + '...' || 'Untitled Atom',
    content: atom.content || 'No content available',
    difficulty: (atom.difficultyScore && atom.difficultyScore >= 1) ? atom.difficultyScore : (atom.difficultyScore || 0.5) * 5, // Preserve decimal values
    importance: (atom.importanceScore && atom.importanceScore >= 1) ? atom.importanceScore : (atom.importanceScore || 0.5) * 5, // Preserve decimal values
    // Legacy lastReview field removed
    masteryLevel: Math.max(0, masteryLevel),
    category,
    tags: tags,
    // Legacy reviewCount field removed - will be calculated by backend when needed
    nextReview: isOverdue ? 'Overdue' : 'Today',
    reviewLevel: atom.reviewLevel || 1 // Default to Level 1 if not specified
  }
}

// Enhanced helper function to get tag colors with subject-specific colors
export const getTagColor = (tag: string, index: number): string => {
  // Specific colors for common subject areas based on the DynamoDB data
  const tagColors: { [key: string]: string } = {
    // Biology & Life Sciences
    'biology': 'bg-green-100 text-green-700 border-green-200',
    'genetics': 'bg-emerald-100 text-emerald-700 border-emerald-200',
    'DNA': 'bg-teal-100 text-teal-700 border-teal-200',
    'molecular-biology': 'bg-lime-100 text-lime-700 border-lime-200',
    'biotechnology': 'bg-green-100 text-green-700 border-green-200',
    'cell-biology': 'bg-emerald-100 text-emerald-700 border-emerald-200',
    'cell-division': 'bg-green-100 text-green-700 border-green-200',
    'mitosis': 'bg-teal-100 text-teal-700 border-teal-200',
    'mitochondria': 'bg-emerald-100 text-emerald-700 border-emerald-200',
    'photosynthesis': 'bg-green-100 text-green-700 border-green-200',
    'plants': 'bg-lime-100 text-lime-700 border-lime-200',
    'biochemistry': 'bg-green-100 text-green-700 border-green-200',
    'cellular-respiration': 'bg-emerald-100 text-emerald-700 border-emerald-200',
    'metabolism': 'bg-teal-100 text-teal-700 border-teal-200',
    'ATP': 'bg-green-100 text-green-700 border-green-200',
    'reproduction': 'bg-emerald-100 text-emerald-700 border-emerald-200',
    'growth': 'bg-lime-100 text-lime-700 border-lime-200',
    'gene-editing': 'bg-teal-100 text-teal-700 border-teal-200',
    'CRISPR': 'bg-green-100 text-green-700 border-green-200',

    // Chemistry
    'chemistry': 'bg-blue-100 text-blue-700 border-blue-200',
    'atomic-structure': 'bg-indigo-100 text-indigo-700 border-indigo-200',
    'atoms': 'bg-blue-100 text-blue-700 border-blue-200',
    'electrons': 'bg-cyan-100 text-cyan-700 border-cyan-200',
    'nucleus': 'bg-indigo-100 text-indigo-700 border-indigo-200',
    'periodic-table': 'bg-blue-100 text-blue-700 border-blue-200',
    'elements': 'bg-cyan-100 text-cyan-700 border-cyan-200',
    'atomic-number': 'bg-indigo-100 text-indigo-700 border-indigo-200',
    'chemical-properties': 'bg-blue-100 text-blue-700 border-blue-200',

    // Physics
    'physics': 'bg-purple-100 text-purple-700 border-purple-200',
    'electromagnetic': 'bg-violet-100 text-violet-700 border-violet-200',
    'spectrum': 'bg-purple-100 text-purple-700 border-purple-200',
    'waves': 'bg-indigo-100 text-indigo-700 border-indigo-200',
    'radiation': 'bg-violet-100 text-violet-700 border-violet-200',
    'frequency': 'bg-purple-100 text-purple-700 border-purple-200',

    // General/Other
    'structure': 'bg-gray-100 text-gray-700 border-gray-200',
    'energy': 'bg-yellow-100 text-yellow-700 border-yellow-200',
    'concept': 'bg-slate-100 text-slate-700 border-slate-200'
  }

  // Return specific color if exists, otherwise use default rotation
  if (tagColors[tag]) {
    return tagColors[tag]
  }

  // Fallback color rotation for unknown tags
  const defaultColors = [
    'bg-purple-100 text-purple-700 border-purple-200',
    'bg-blue-100 text-blue-700 border-blue-200',
    'bg-green-100 text-green-700 border-green-200',
    'bg-pink-100 text-pink-700 border-pink-200',
    'bg-orange-100 text-orange-700 border-orange-200',
    'bg-cyan-100 text-cyan-700 border-cyan-200',
    'bg-indigo-100 text-indigo-700 border-indigo-200',
    'bg-emerald-100 text-emerald-700 border-emerald-200'
  ]
  return defaultColors[index % defaultColors.length]
}

// Helper function to get mastery level color class
export const getMasteryColorClass = (level: number): string => {
  if (level >= 80) return 'text-green-600 bg-green-50'
  if (level >= 60) return 'text-amber-600 bg-amber-50'
  if (level >= 40) return 'text-indigo-600 bg-indigo-50'
  return 'text-red-600 bg-red-50'
}

// Helper function to get category colors
export const getCategoryColor = (category: string): string => {
  const colors = {
    'React': 'bg-blue-100 text-blue-700 border-blue-200',
    'Learning Theory': 'bg-green-100 text-green-700 border-green-200',
    'Data Visualization': 'bg-purple-100 text-purple-700 border-purple-200',
    'CSS': 'bg-pink-100 text-pink-700 border-pink-200',
    'Algorithms': 'bg-orange-100 text-orange-700 border-orange-200',
    'Web Development': 'bg-cyan-100 text-cyan-700 border-cyan-200',
    'Machine Learning': 'bg-indigo-100 text-indigo-700 border-indigo-200',
    'Database': 'bg-emerald-100 text-emerald-700 border-emerald-200',
    'Architecture': 'bg-violet-100 text-violet-700 border-violet-200',
    'JavaScript': 'bg-yellow-100 text-yellow-700 border-yellow-200',
    'DevOps': 'bg-slate-100 text-slate-700 border-slate-200',
    'Design Patterns': 'bg-rose-100 text-rose-700 border-rose-200',
    'Version Control': 'bg-teal-100 text-teal-700 border-teal-200'
  }
  return colors[category as keyof typeof colors] || 'bg-gray-100 text-gray-700 border-gray-200'
}

// Helper function to get review level colors
export const getReviewLevelColor = (level: number): string => {
  switch (level) {
    case 1:
      return 'bg-emerald-100 text-emerald-700 border-emerald-200'
    case 2:
      return 'bg-amber-100 text-amber-700 border-amber-200'
    case 3:
      return 'bg-purple-100 text-purple-700 border-purple-200'
    default:
      return 'bg-gray-100 text-gray-700 border-gray-200'
  }
}

// =============================================================================
// LEVEL 1 QUESTION TYPE UTILITIES (Integrated from level1Utils.ts)
// =============================================================================

// Question type options for Level 1 (Recognition) questions
export const questionTypeOptions: QuestionTypeOption[] = [
  {
    id: 'multiple_choice',
    name: 'Multiple Choice',
    description: 'Select the best answer from four options',
    icon: 'Target',
    color: 'bg-[var(--primary)]'
  },
  {
    id: 'true_false',
    name: 'True/False',
    description: 'Determine if the statement is correct',
    icon: 'CheckCircle',
    color: 'bg-[var(--primary)]'
  },
  {
    id: 'fill_in_blank',
    name: 'Fill in Blank',
    description: 'Complete the sentence with the right word',
    icon: 'MessageSquare',
    color: 'bg-[var(--primary)]'
  },
  {
    id: 'flashcard',
    name: 'Flashcard',
    description: 'Test your memory with card review',
    icon: 'Brain',
    color: 'bg-[var(--primary)]'
  },
  {
    id: 'matching',
    name: 'Matching',
    description: 'Connect related terms and definitions',
    icon: 'Star',
    color: 'bg-[var(--primary)]'
  }
];

// Get question type option by type
export const getQuestionTypeOption = (type: QuestionType): QuestionTypeOption | undefined => {
  return questionTypeOptions.find(option => option.id === type);
};

// Get display name for question type
export const getQuestionTypeDisplayName = (type: QuestionType): string => {
  const option = getQuestionTypeOption(type);
  return option?.name || type;
};

import { ReviewAtom } from '../services/api/unifiedReviewService'
import { QuestionType, QuestionTypeOption } from '../types/unifiedReviewSession'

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

// Helper function to get mastery level color class
export const getMasteryColorClass = (level: number): string => {
  if (level >= 80) return 'text-green-600 bg-green-50'
  if (level >= 60) return 'text-amber-600 bg-amber-50'
  if (level >= 40) return 'text-indigo-600 bg-indigo-50'
  return 'text-red-600 bg-red-50'
}

// Helper function to get mastery level color (for React Native)
export const getMasteryColor = (level: number): string => {
  if (level >= 80) return '#10B981'; // Green
  if (level >= 60) return '#F59E0B'; // Amber
  if (level >= 40) return '#6366F1'; // Indigo
  return '#EF4444'; // Red
};

// Helper function to get category colors
export const getCategoryColor = (category: string): string => {
  const colors = {
    'React': '#3B82F6',
    'Learning Theory': '#10B981',
    'Data Visualization': '#8B5CF6',
    'CSS': '#EC4899',
    'Algorithms': '#F97316',
    'Web Development': '#06B6D4',
    'Machine Learning': '#6366F1',
    'Database': '#059669',
    'Architecture': '#7C3AED',
    'JavaScript': '#EAB308',
    'DevOps': '#64748B',
    'Design Patterns': '#F43F5E',
    'Version Control': '#0D9488'
  }
  return colors[category as keyof typeof colors] || '#6B7280'
}

// Helper function to get review level colors
export const getReviewLevelColor = (level: number): string => {
  switch (level) {
    case 1:
      return '#10B981' // Emerald
    case 2:
      return '#F59E0B' // Amber
    case 3:
      return '#8B5CF6' // Purple
    default:
      return '#6B7280' // Gray
  }
}

// =============================================================================
// LEVEL 1 QUESTION TYPE UTILITIES (Integrated from level1Utils.ts)
// =============================================================================

// Enhanced helper function to get tag colors with subject-specific colors
export const getTagColor = (tag: string, index: number): string => {
  // Specific colors for common subject areas based on the DynamoDB data
  const tagColors: { [key: string]: string } = {
    // Biology & Life Sciences
    'biology': '#10B981',
    'genetics': '#059669',
    'DNA': '#0D9488',
    'molecular-biology': '#65A30D',
    'biotechnology': '#10B981',
    'cell-biology': '#059669',
    'cell-division': '#10B981',
    'mitosis': '#0D9488',
    'mitochondria': '#059669',
    'photosynthesis': '#10B981',
    'plants': '#65A30D',
    'biochemistry': '#10B981',
    'cellular-respiration': '#059669',
    'metabolism': '#0D9488',
    'ATP': '#10B981',
    'reproduction': '#059669',
    'growth': '#65A30D',
    'gene-editing': '#0D9488',
    'CRISPR': '#10B981',

    // Chemistry
    'chemistry': '#3B82F6',
    'atomic-structure': '#6366F1',
    'atoms': '#3B82F6',
    'electrons': '#06B6D4',
    'nucleus': '#6366F1',
    'periodic-table': '#3B82F6',
    'elements': '#06B6D4',
    'atomic-number': '#6366F1',
    'chemical-properties': '#3B82F6',

    // Physics
    'physics': '#8B5CF6',
    'electromagnetic': '#7C3AED',
    'spectrum': '#8B5CF6',
    'waves': '#6366F1',
    'radiation': '#7C3AED',
    'frequency': '#8B5CF6',

    // General/Other
    'structure': '#64748B',
    'energy': '#F59E0B',
    'concept': '#64748B'
  }

  // Return specific color if exists, otherwise use default rotation
  if (tagColors[tag]) {
    return tagColors[tag]
  }

  // Fallback color rotation for unknown tags
  const defaultColors = [
    '#8B5CF6',
    '#3B82F6',
    '#10B981',
    '#EC4899',
    '#F97316',
    '#06B6D4',
    '#6366F1',
    '#059669'
  ]
  return defaultColors[index % defaultColors.length]
}

// Question type options for Level 1 (Recognition) questions
export const questionTypeOptions: QuestionTypeOption[] = [
  {
    id: 'multiple_choice',
    name: 'Multiple Choice',
    description: 'Select the best answer from four options',
    icon: 'checkmark-circle-outline',
    color: '#3B82F6'
  },
  {
    id: 'true_false',
    name: 'True/False',
    description: 'Determine if the statement is correct',
    icon: 'help-circle-outline',
    color: '#3B82F6'
  },
  {
    id: 'fill_in_blank',
    name: 'Fill in Blank',
    description: 'Complete the sentence with the right word',
    icon: 'create-outline',
    color: '#3B82F6'
  },
  {
    id: 'flashcard',
    name: 'Flashcard',
    description: 'Test your memory with card review',
    icon: 'card-outline',
    color: '#3B82F6'
  },
  {
    id: 'matching',
    name: 'Matching',
    description: 'Connect related terms and definitions',
    icon: 'link-outline',
    color: '#3B82F6'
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

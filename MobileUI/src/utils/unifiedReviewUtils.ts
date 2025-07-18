// Unified Review Utils - Mobile Implementation
// Migrated from web frontend with React Native compatibility

import { QuestionType, QuestionTypeOption } from '../types/unifiedReviewSession';

// UI-friendly atom interface for the dashboard
export interface UIReviewAtom {
  id: string;
  title: string;
  content: string;
  difficulty: number;
  importance: number;
  masteryLevel: number;
  category: string;
  tags: string[];
  nextReview: string;
  reviewLevel: number;
}

// Helper function to format relative time
export const formatRelativeTime = (date: Date): string => {
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

  if (diffDays === 0) return 'Today';
  if (diffDays === 1) return '1 day ago';
  if (diffDays < 7) return `${diffDays} days ago`;
  if (diffDays < 14) return '1 week ago';
  if (diffDays < 30) return `${Math.floor(diffDays / 7)} weeks ago`;
  return `${Math.floor(diffDays / 30)} months ago`;
};

// Helper function to get mastery level color
export const getMasteryColor = (level: number): string => {
  if (level >= 80) return '#10B981'; // Green
  if (level >= 60) return '#F59E0B'; // Amber
  if (level >= 40) return '#6366F1'; // Indigo
  return '#EF4444'; // Red
};

// Helper function to get category colors for React Native
export const getCategoryColor = (category: string): string => {
  const colors: { [key: string]: string } = {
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
  };
  return colors[category] || '#6B7280';
};

// Helper function to get review level colors for React Native
export const getReviewLevelColor = (level: number): string => {
  switch (level) {
    case 1:
      return '#10B981'; // Emerald
    case 2:
      return '#F59E0B'; // Amber
    case 3:
      return '#8B5CF6'; // Purple
    default:
      return '#6B7280'; // Gray
  }
};

// Enhanced helper function to get tag colors with subject-specific colors for React Native
export const getTagColor = (tag: string): string => {
  const tagColors: { [key: string]: string } = {
    // Biology & Life Sciences
    'biology': '#10B981',
    'genetics': '#059669',
    'DNA': '#0D9488',
    'molecular-biology': '#65A30D',
    'biotechnology': '#10B981',
    'cell-biology': '#059669',
    'photosynthesis': '#10B981',
    'plants': '#65A30D',
    'biochemistry': '#10B981',

    // Chemistry
    'chemistry': '#3B82F6',
    'atomic-structure': '#6366F1',
    'atoms': '#3B82F6',
    'electrons': '#06B6D4',
    'nucleus': '#6366F1',
    'periodic-table': '#3B82F6',
    'elements': '#06B6D4',

    // Physics
    'physics': '#8B5CF6',
    'electromagnetic': '#7C3AED',
    'spectrum': '#8B5CF6',
    'waves': '#6366F1',
    'radiation': '#7C3AED',
    'frequency': '#8B5CF6',

    // General
    'concept': '#64748B',
    'structure': '#64748B',
    'energy': '#F59E0B',
    'theory': '#10B981',
    'research': '#8B5CF6',
    'development': '#3B82F6',
    'design': '#06B6D4',
    'architecture': '#64748B',
  };

  const normalizedTag = tag.toLowerCase().replace(/\s+/g, '-');
  
  if (tagColors[normalizedTag]) {
    return tagColors[normalizedTag];
  }
  
  // Fallback colors for unknown tags
  const fallbackColors = [
    '#3B82F6',  // Blue
    '#10B981',  // Green
    '#F59E0B',  // Orange
    '#8B5CF6',  // Purple
    '#EF4444',  // Red
    '#06B6D4',  // Cyan
    '#64748B',  // Gray
  ];
  
  // Use hash of tag name to consistently assign color
  let hash = 0;
  for (let i = 0; i < tag.length; i++) {
    hash = tag.charCodeAt(i) + ((hash << 5) - hash);
  }
  
  return fallbackColors[Math.abs(hash) % fallbackColors.length];
};

// =============================================================================
// LEVEL 1 QUESTION TYPE UTILITIES
// =============================================================================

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
    color: '#10B981'
  },
  {
    id: 'fill_in_blank',
    name: 'Fill in Blank',
    description: 'Complete the sentence with the right word',
    icon: 'create-outline',
    color: '#F59E0B'
  },
  {
    id: 'flashcard',
    name: 'Flashcard',
    description: 'Test your memory with card review',
    icon: 'card-outline',
    color: '#8B5CF6'
  },
  {
    id: 'matching',
    name: 'Matching',
    description: 'Connect related terms and definitions',
    icon: 'link-outline',
    color: '#EC4899'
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

// Helper function to format time duration
export const formatDuration = (seconds: number): string => {
  if (seconds < 60) {
    return `${Math.round(seconds)}s`;
  }
  const minutes = Math.floor(seconds / 60);
  const remainingSeconds = Math.round(seconds % 60);
  if (remainingSeconds === 0) {
    return `${minutes}m`;
  }
  return `${minutes}m ${remainingSeconds}s`;
};

// Helper function to calculate session progress percentage
export const calculateProgressPercentage = (completed: number, total: number): number => {
  if (total === 0) return 0;
  return Math.round((completed / total) * 100);
};

// Helper function to get difficulty label
export const getDifficultyLabel = (difficulty: number): string => {
  if (difficulty <= 1) return 'Very Easy';
  if (difficulty <= 2) return 'Easy';
  if (difficulty <= 3) return 'Medium';
  if (difficulty <= 4) return 'Hard';
  return 'Very Hard';
};

// Helper function to get importance label
export const getImportanceLabel = (importance: number): string => {
  if (importance <= 1) return 'Very Low';
  if (importance <= 2) return 'Low';
  if (importance <= 3) return 'Medium';
  if (importance <= 4) return 'High';
  return 'Very High';
};

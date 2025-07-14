// Level 3 Components Export - Unified Session Integration
export { SimplifiedLevel3Display } from './SimplifiedLevel3Display';
export { Level3FeedbackDisplay } from './Level3FeedbackDisplay';
export { Level3SessionOrchestrator } from './Level3SessionOrchestrator';

// Legacy components (deprecated - use SimplifiedLevel3Display instead)
export { Level3QuestionDisplay } from './Level3QuestionDisplay';
export { Level3ContextDisplay } from './Level3ContextDisplay';

// Re-export types from unified session hook
export type { UnifiedQuestionData as Level3QuestionData } from '@/hooks/useUnifiedSession';
export type { UnifiedEvaluationResult as Level3EvaluationResult } from '@/hooks/useUnifiedSession';

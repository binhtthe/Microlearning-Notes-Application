/**
 * Hooks Module Exports
 *
 * This file exports all custom hooks from their organized folders.
 * It provides a clean interface for importing hooks throughout the app.
 */

// Shared Hooks
export * from './shared';

// Feature Hooks
export * from './auth';
export * from './notes';
export * from './unifiedReview';

// AI Chat Hook
export { useAIChat } from './useAIChat';

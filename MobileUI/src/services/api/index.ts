/**
 * API Module Exports
 * 
 * This file exports all API-related functionality from the api directory.
 * It provides a clean interface for importing API services throughout the app.
 */

// Export the API client
export * from './client';

// Export API services with specific exports to avoid conflicts
export { authService } from './authService';
export { withAuthToken, isAuthError } from './authMiddleware';
export { notesService, Note } from './notesService';
export { atomService, UIAtom } from './atomService';
export { reviewService } from './unifiedReviewService';
export { userService, UserProfile, UserPreference } from './userService';
export { aiChatService } from './aiChatService';
export { paymentService, PaymentService } from './paymentService';
export { notificationService } from './notificationService';
export * as mindmapService from './mindmapService';

// Export common types
export type { ApiResponse } from './notesService';

/**
 * App Constants
 * Global constants used throughout the application
 */

export const APP_CONFIG = {
  // App information
  NAME: 'MicrolearningNoteStudyApp',
  VERSION: '1.0.0',
  
  // API configuration
  API_TIMEOUT: 30000, // 30 seconds
  MAX_RETRY_ATTEMPTS: 3,
  
  // Pagination
  DEFAULT_PAGE_SIZE: 20,
  MAX_PAGE_SIZE: 100,
  
  // File limits
  MAX_FILE_SIZE: 10 * 1024 * 1024, // 10MB
  MAX_IMAGE_SIZE: 5 * 1024 * 1024, // 5MB
  
  // Text limits
  MAX_NOTE_TITLE_LENGTH: 200,
  MAX_NOTE_CONTENT_LENGTH: 50000,
  MAX_ATOM_TITLE_LENGTH: 100,
  MAX_ATOM_CONTENT_LENGTH: 1000,
  MAX_TAG_LENGTH: 50,
  MAX_TAGS_PER_ITEM: 10,
  
  // Review system
  REVIEW_INTERVALS: [1, 3, 7, 14, 30, 90], // days
  MIN_REVIEW_SCORE: 0,
  MAX_REVIEW_SCORE: 5,
  
  // Extraction parameters
  DEFAULT_CHUNK_SIZE: 1000,
  DEFAULT_CHUNK_OVERLAP: 200,
  MIN_CHUNK_SIZE: 500,
  MAX_CHUNK_SIZE: 2000,
  
  // Animation durations
  ANIMATION_DURATION_SHORT: 200,
  ANIMATION_DURATION_MEDIUM: 300,
  ANIMATION_DURATION_LONG: 500,
  
  // Debounce delays
  SEARCH_DEBOUNCE_DELAY: 300,
  AUTO_SAVE_DELAY: 2000,
  
  // Cache durations
  CACHE_DURATION_SHORT: 5 * 60 * 1000, // 5 minutes
  CACHE_DURATION_MEDIUM: 30 * 60 * 1000, // 30 minutes
  CACHE_DURATION_LONG: 24 * 60 * 60 * 1000, // 24 hours
};

export const ROUTES = {
  // Auth routes
  LOGIN: '/login',
  REGISTER: '/register',
  FORGOT_PASSWORD: '/forgot-password',
  VERIFY: '/verify',
  
  // Main app routes
  HOME: '/',
  TABS: '/tabs',
  
  // Feature routes
  NOTES: '/notes',
  CREATE_NOTE: '/notes/create',
  EDIT_NOTE: '/notes/[noteId]/edit',
  VIEW_NOTE: '/notes/[noteId]',
  
  REVIEW: '/review',
  REVIEW_SESSION: '/review/session',
  
  PROFILE: '/profile',
  PROFILE_EDIT: '/profile/edit',
  PROFILE_SETTINGS: '/profile/settings',
  
  KNOWLEDGE: '/knowledge',
};

export const ERROR_MESSAGES = {
  // Network errors
  NETWORK_ERROR: 'Network error. Please check your connection.',
  TIMEOUT_ERROR: 'Request timed out. Please try again.',
  SERVER_ERROR: 'Server error. Please try again later.',
  
  // Auth errors
  INVALID_CREDENTIALS: 'Invalid email or password.',
  EMAIL_ALREADY_EXISTS: 'An account with this email already exists.',
  WEAK_PASSWORD: 'Password is too weak.',
  
  // Validation errors
  REQUIRED_FIELD: 'This field is required.',
  INVALID_EMAIL: 'Please enter a valid email address.',
  INVALID_PASSWORD: 'Password must be at least 8 characters long.',
  
  // Content errors
  TITLE_TOO_LONG: 'Title is too long.',
  CONTENT_TOO_LONG: 'Content is too long.',
  INVALID_FILE_TYPE: 'Invalid file type.',
  FILE_TOO_LARGE: 'File is too large.',
  
  // General errors
  UNKNOWN_ERROR: 'An unexpected error occurred.',
  PERMISSION_DENIED: 'Permission denied.',
  NOT_FOUND: 'Resource not found.',
};

export const SUCCESS_MESSAGES = {
  // Auth success
  LOGIN_SUCCESS: 'Successfully logged in!',
  LOGOUT_SUCCESS: 'Successfully logged out!',
  REGISTER_SUCCESS: 'Account created successfully!',
  PASSWORD_RESET_SUCCESS: 'Password reset email sent!',
  PASSWORD_CHANGED: 'Password changed successfully!',
  
  // Content success
  NOTE_CREATED: 'Note created successfully!',
  NOTE_UPDATED: 'Note updated successfully!',
  NOTE_DELETED: 'Note deleted successfully!',
  
  ATOMS_EXTRACTED: 'Atoms extracted successfully!',
  ATOMS_SAVED: 'Atoms saved to your knowledge base!',
  
  // Profile success
  PROFILE_UPDATED: 'Profile updated successfully!',
  SETTINGS_SAVED: 'Settings saved successfully!',
  
  // General success
  CHANGES_SAVED: 'Changes saved successfully!',
  SYNC_COMPLETE: 'Sync completed successfully!',
};

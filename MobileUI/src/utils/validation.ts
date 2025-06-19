/**
 * Validation Utilities
 * Common validation functions used throughout the app
 */

export const validation = {
  /**
   * Validate email format
   */
  isValidEmail: (email: string): boolean => {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(email);
  },

  /**
   * Validate password strength
   */
  isValidPassword: (password: string): { isValid: boolean; errors: string[] } => {
    const errors: string[] = [];
    
    if (password.length < 8) {
      errors.push('Password must be at least 8 characters long');
    }
    
    if (!/[A-Z]/.test(password)) {
      errors.push('Password must contain at least one uppercase letter');
    }
    
    if (!/[a-z]/.test(password)) {
      errors.push('Password must contain at least one lowercase letter');
    }
    
    if (!/\d/.test(password)) {
      errors.push('Password must contain at least one number');
    }
    
    return {
      isValid: errors.length === 0,
      errors
    };
  },

  /**
   * Validate note title
   */
  isValidNoteTitle: (title: string): boolean => {
    return title.trim().length > 0 && title.trim().length <= 200;
  },

  /**
   * Validate note content
   */
  isValidNoteContent: (content: string): boolean => {
    return content.trim().length > 0;
  },

  /**
   * Validate atom title
   */
  isValidAtomTitle: (title: string): boolean => {
    return title.trim().length > 0 && title.trim().length <= 100;
  },

  /**
   * Validate atom content
   */
  isValidAtomContent: (content: string): boolean => {
    return content.trim().length > 0 && content.trim().length <= 1000;
  },

  /**
   * Validate tags
   */
  isValidTags: (tags: string[]): boolean => {
    return tags.every(tag => tag.trim().length > 0 && tag.trim().length <= 50);
  }
};

/**
 * Timezone utility functions for handling UTC to local time conversion
 * Following best practice: Store UTC, Display Local
 */

/**
 * Format UTC time string to local time for display
 * @param utcTimeString - UTC time string (e.g., "2025-01-27T12:00:00.000Z")
 * @param userTimezone - Optional user timezone (defaults to browser timezone)
 * @returns Formatted local time string
 */
export function formatReviewTime(utcTimeString: string, userTimezone?: string): string {
  if (!utcTimeString) return 'Unknown';
  
  try {
    const utcDate = new Date(utcTimeString);
    
    // Check if date is valid
    if (isNaN(utcDate.getTime())) {
      console.warn('Invalid date string:', utcTimeString);
      return 'Invalid date';
    }
    
    // Option 1: Use browser timezone (recommended for most cases)
    if (!userTimezone) {
      return utcDate.toLocaleString('en-US', {
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        hour12: true
      });
    }
    
    // Option 2: Use specific timezone
    return utcDate.toLocaleString('en-US', {
      timeZone: userTimezone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true
    });
  } catch (error) {
    console.error('Error formatting time:', error);
    return 'Error formatting time';
  }
}

/**
 * Format relative time (e.g., "2 hours ago", "in 3 days")
 * @param utcTimeString - UTC time string
 * @returns Relative time string
 */
export function formatRelativeTime(utcTimeString: string): string {
  if (!utcTimeString) return 'Unknown';
  
  try {
    const utcDate = new Date(utcTimeString);
    const now = new Date();
    const diffInMs = now.getTime() - utcDate.getTime();
    const diffInMinutes = Math.floor(diffInMs / (1000 * 60));
    const diffInHours = Math.floor(diffInMs / (1000 * 60 * 60));
    const diffInDays = Math.floor(diffInMs / (1000 * 60 * 60 * 24));
    
    // Future dates
    if (diffInMs < 0) {
      const absDiffInMinutes = Math.abs(diffInMinutes);
      const absDiffInHours = Math.abs(diffInHours);
      const absDiffInDays = Math.abs(diffInDays);
      
      if (absDiffInMinutes < 60) return `in ${absDiffInMinutes} min`;
      if (absDiffInHours < 24) return `in ${absDiffInHours} hour${absDiffInHours > 1 ? 's' : ''}`;
      if (absDiffInDays < 7) return `in ${absDiffInDays} day${absDiffInDays > 1 ? 's' : ''}`;
      return `in ${Math.floor(absDiffInDays / 7)} week${Math.floor(absDiffInDays / 7) > 1 ? 's' : ''}`;
    }
    
    // Past dates
    if (diffInMinutes < 1) return 'Just now';
    if (diffInMinutes < 60) return `${diffInMinutes} min ago`;
    if (diffInHours < 24) return `${diffInHours} hour${diffInHours > 1 ? 's' : ''} ago`;
    if (diffInDays < 7) return `${diffInDays} day${diffInDays > 1 ? 's' : ''} ago`;
    if (diffInDays < 30) return `${Math.floor(diffInDays / 7)} week${Math.floor(diffInDays / 7) > 1 ? 's' : ''} ago`;
    return `${Math.floor(diffInDays / 30)} month${Math.floor(diffInDays / 30) > 1 ? 's' : ''} ago`;
  } catch (error) {
    console.error('Error formatting relative time:', error);
    return 'Unknown';
  }
}

/**
 * Check if a UTC time is overdue (past current time)
 * @param utcTimeString - UTC time string
 * @returns true if overdue, false otherwise
 */
export function isOverdue(utcTimeString: string): boolean {
  if (!utcTimeString) return false;
  
  try {
    const utcDate = new Date(utcTimeString);
    const now = new Date();
    return utcDate < now;
  } catch (error) {
    console.error('Error checking if overdue:', error);
    return false;
  }
}

/**
 * Check if a UTC time is due today (same calendar day in local timezone)
 * @param utcTimeString - UTC time string
 * @returns true if due today, false otherwise
 */
export function isDueToday(utcTimeString: string): boolean {
  if (!utcTimeString) return false;
  
  try {
    const utcDate = new Date(utcTimeString);
    const now = new Date();
    
    // Compare dates in local timezone
    const utcDateLocal = new Date(utcDate.getFullYear(), utcDate.getMonth(), utcDate.getDate());
    const nowLocal = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    
    return utcDateLocal.getTime() === nowLocal.getTime();
  } catch (error) {
    console.error('Error checking if due today:', error);
    return false;
  }
}

/**
 * Get browser timezone
 * @returns Browser timezone string (e.g., "Asia/Ho_Chi_Minh")
 */
export function getBrowserTimezone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone;
  } catch (error) {
    console.error('Error getting browser timezone:', error);
    return 'UTC';
  }
}

/**
 * Debug timezone information
 * @param utcTimeString - UTC time string to debug
 */
export function debugTimezone(utcTimeString: string): void {
  console.group('🕐 Timezone Debug');
  console.log('UTC Time:', utcTimeString);
  console.log('Local Time:', new Date(utcTimeString));
  console.log('Browser Timezone:', getBrowserTimezone());
  console.log('Formatted Local:', formatReviewTime(utcTimeString));
  console.log('Relative Time:', formatRelativeTime(utcTimeString));
  console.log('Is Overdue:', isOverdue(utcTimeString));
  console.log('Is Due Today:', isDueToday(utcTimeString));
  console.groupEnd();
}

// Utility functions for authentication

interface JWTPayload {
  sub?: string;
  userId?: string;
  user_id?: string;
  iat?: number;
  exp?: number;
  [key: string]: unknown;
}

/**
 * Decode JWT token without verification (client-side only)
 * DO NOT use this for security validation - only for extracting user info
 */
export function decodeJWT(token: string): JWTPayload | null {
  try {
    // Remove 'Bearer ' prefix if present
    const cleanToken = token.replace(/^Bearer\s+/i, '');
    
    // JWT has 3 parts separated by dots
    const parts = cleanToken.split('.');
    if (parts.length !== 3) {
      console.error('Invalid JWT format');
      return null;
    }

    // Decode the payload (second part)
    const payload = parts[1];
    const decoded = atob(payload);
    const parsed = JSON.parse(decoded);
    
    return parsed;
  } catch (error) {
    console.error('Error decoding JWT:', error);
    return null;
  }
}

/**
 * Get user ID from stored authentication token
 */
export function getUserIdFromToken(): string | null {
  try {
    const token = localStorage.getItem('token');
    if (!token) {
      console.warn('No authentication token found');
      return null;
    }

    const payload = decodeJWT(token);
    if (!payload) {
      console.error('Failed to decode JWT token');
      return null;
    }

    // Try different possible fields for user ID
    const userId = payload.sub || payload.userId || payload.user_id;

    if (!userId) {
      console.error('No user ID found in token payload:', payload);
      return null;
    }

    return String(userId);
  } catch (error) {
    console.error('Error extracting user ID from token:', error);
    return null;
  }
}

/**
 * Check if the current token is expired
 */
export function isTokenExpired(): boolean {
  try {
    const token = localStorage.getItem('token');
    if (!token) return true;

    const payload = decodeJWT(token);
    if (!payload || !payload.exp) return true;

    // Check if token is expired (exp is in seconds, Date.now() is in milliseconds)
    const currentTime = Math.floor(Date.now() / 1000);
    return payload.exp < currentTime;
  } catch (error) {
    console.error('Error checking token expiration:', error);
    return true;
  }
}

/**
 * Get authentication headers for API requests
 */
export function getAuthHeaders(): Record<string, string> {
  const token = localStorage.getItem('token');
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }
  
  return headers;
}

/**
 * Generate a fallback user ID for development/testing
 */
export function getFallbackUserId(): string {
  // Try to get from localStorage first (for consistency in dev)
  let fallbackId = localStorage.getItem('dev_user_id');
  
  if (!fallbackId) {
    // Generate a consistent ID for this browser session
    fallbackId = `dev-user-${Math.random().toString(36).substr(2, 9)}`;
    localStorage.setItem('dev_user_id', fallbackId);
  }
  
  return fallbackId;
}

/**
 * Get user ID with fallback for development
 */
export function getCurrentUserId(): string {
  // First try to get from authentication token
  const userIdFromToken = getUserIdFromToken();
  
  if (userIdFromToken) {
    return userIdFromToken;
  }
  
  // Log warning and use fallback
  console.warn('No valid user ID from token, using fallback for development');
  
  // TEMP FIX: Clear old user-123 and generate new ID
  const currentFallback = localStorage.getItem('dev_user_id');
  if (currentFallback === 'user-123') {
    localStorage.removeItem('dev_user_id');
    console.log('Cleared old hardcoded user-123 ID');
  }
  
  return getFallbackUserId();
}

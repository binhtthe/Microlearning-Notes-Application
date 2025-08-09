/**
 * Authentication Middleware
 * 
 * This file provides middleware functionality to inject authentication tokens
 * into API requests and handle authentication-related responses.
 */

import * as SecureStore from 'expo-secure-store';

// Token storage key - must match AuthContext
const TOKEN_KEY = 'notesprint_auth_token';

/**
 * Middleware to inject authentication token into request headers
 *
 * @param headers - The current request headers
 * @returns Promise with updated headers including auth token if available
 */
export async function withAuthToken(headers: Record<string, string> = {}): Promise<Record<string, string>> {
  try {
    // Add a small delay to ensure SecureStore is ready
    await new Promise(resolve => setTimeout(resolve, 10));

    const token = await SecureStore.getItemAsync(TOKEN_KEY);

    if (token) {
      return {
        ...headers,
        'Authorization': `Bearer ${token}`,
      };
    }

    return headers;
  } catch (error) {
    console.error('Error retrieving auth token for MicroNotes request:', error);
    // Check if the error is related to NativeModule
    if (error && typeof error === 'object' && 'message' in error) {
      const errorMessage = (error as Error).message;
      if (errorMessage.includes('NativeModule') || errorMessage.includes('undefined')) {
        console.warn('SecureStore NativeModule not available, using fallback');
        // Return headers without token - the app should handle this gracefully
        return headers;
      }
    }
    return headers;
  }
}

/**
 * Check if a response indicates an authentication error (401 Unauthorized)
 * 
 * @param status - HTTP status code from response
 * @returns Boolean indicating if authentication failed
 */
export function isAuthError(status: number): boolean {
  return status === 401;
}

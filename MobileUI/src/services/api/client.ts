/**
 * API Client Configuration
 * 
 * This file configures the base API client for making HTTP requests.
 * It provides a centralized way to handle API requests, responses, and errors.
 */

import { withAuthToken, isAuthError } from './authMiddleware';
import * as SecureStore from 'expo-secure-store';

// Base API URL - AWS Lambda endpoint
const API_BASE_URL = 'https://2s042tnyea.execute-api.ap-southeast-1.amazonaws.com';

// Default request timeout in milliseconds
const DEFAULT_TIMEOUT = 30000;

// Storage keys - must match AuthContext
const TOKEN_KEY = 'notesprint_auth_token';
const REFRESH_TOKEN_KEY = 'notesprint_refresh_token';
const USER_DATA_KEY = 'notesprint_user_data';

// HTTP request methods
type Method = 'GET' | 'POST' | 'PUT' | 'DELETE' | 'PATCH';

// Basic request options type
interface RequestOptions {
  method: Method;
  headers?: Record<string, string>;
  body?: any;
  timeout?: number;
}

// Response type
interface ApiResponse<T> {
  data: T | null;
  error: Error | null;
  status: number;
}

/**
 * JWT decode function (for token refresh)
 */
function decodeJWT(token: string): any {
  try {
    const base64Url = token.split('.')[1];
    const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
    const jsonPayload = decodeURIComponent(
      atob(base64)
        .split('')
        .map(c => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2))
        .join('')
    );
    return JSON.parse(jsonPayload);
  } catch (error) {
    console.error('Error decoding JWT:', error);
    return null;
  }
}

// Global reference to AuthContext refresh function - will be set by AuthContext
let authContextRefreshFunction: (() => Promise<boolean>) | null = null;

/**
 * Set the AuthContext refresh function to avoid duplication
 */
export function setAuthContextRefreshFunction(refreshFn: () => Promise<boolean>) {
  authContextRefreshFunction = refreshFn;
}

/**
 * Attempt to refresh the authentication token using AuthContext
 */
async function attemptTokenRefresh(): Promise<boolean> {
  try {
    console.log('🔄 [API Client] Attempting token refresh via AuthContext...');
    
    // Use AuthContext refresh if available
    if (authContextRefreshFunction) {
      const success = await authContextRefreshFunction();
      console.log(`🔄 [API Client] AuthContext refresh result: ${success}`);
      return success;
    }
    
    // Fallback: check if we still have valid tokens in storage
    const refreshToken = await SecureStore.getItemAsync(REFRESH_TOKEN_KEY);
    if (!refreshToken) {
      console.error('❌ [API Client] No refresh token available and no AuthContext refresh function');
      return false;
    }

    console.log('📡 [API Client] Fallback: Direct refresh token API call...');
    
    const refreshResponse = await fetch(`${API_BASE_URL}/auth/refresh`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json',
      },
      body: JSON.stringify({ refreshToken }),
    });

    if (!refreshResponse.ok) {
      console.log(`❌ [API Client] Direct refresh failed: ${refreshResponse.status}`);
      return false;
    }

    const refreshData = await refreshResponse.json();
    
    if (refreshData.token) {
      console.log('✅ [API Client] New token received from direct call');
      
      // Decode new JWT to get updated user information
      const decoded = decodeJWT(refreshData.token);
      
      if (decoded) {
        const userData = {
          userid: decoded?.userid || decoded?.sub || decoded?.nameid || decoded?.id || decoded?.user_id || '',
          email: decoded?.email || '',
          firstname: decoded?.firstname || decoded?.given_name || '',
          lastname: decoded?.lastname || decoded?.family_name || '',
          role: decoded?.role || 'user'
        };

        // Update stored token and user data
        await SecureStore.setItemAsync(TOKEN_KEY, refreshData.token);
        await SecureStore.setItemAsync(USER_DATA_KEY, JSON.stringify(userData));
        
        console.log('✅ [API Client] Token and user data updated in storage');
        return true;
      }
    }
    
    return false;
  } catch (error) {
    console.error('❌ [API Client] Token refresh error:', error);
    return false;
  }
}

/**
 * Clear all authentication data when refresh fails
 */
async function clearAuthData(): Promise<void> {
  try {
    await SecureStore.deleteItemAsync(TOKEN_KEY);
    await SecureStore.deleteItemAsync(REFRESH_TOKEN_KEY);
    await SecureStore.deleteItemAsync(USER_DATA_KEY);
    console.log('🧹 Authentication data cleared');
  } catch (error) {
    console.error('❌ Error clearing auth data:', error);
  }
}

/**
 * Makes an API request to the specified endpoint
 * 
 * @param endpoint - The API endpoint to call (without the base URL)
 * @param options - Request options including method, headers, and body
 * @returns Promise with the response data or error
 */
export async function apiRequest<T>(
  endpoint: string,
  options: RequestOptions
): Promise<ApiResponse<T>> {
  const url = `${API_BASE_URL}${endpoint}`;
  
  // Default headers with auth token
  const baseHeaders = {
    'Content-Type': 'application/json',
    'Accept': 'application/json',
    ...options.headers,
  };
  
  // Add authentication token if available
  const headers = await withAuthToken(baseHeaders);

  // Request configuration
  const config: RequestInit = {
    method: options.method,
    headers,
    body: options.body ? JSON.stringify(options.body) : undefined,
  };

  try {
    console.log('🌐 Making API request:', {
      method: options.method,
      url: url,
      hasBody: !!options.body,
      headers: Object.keys(headers)
    });

    // Create AbortController for timeout handling
    const controller = new AbortController();
    const timeoutId = setTimeout(
      () => controller.abort(),
      options.timeout || DEFAULT_TIMEOUT
    );
    
    config.signal = controller.signal;
    
    // Make the request
    const response = await fetch(url, config);
    
    console.log('📡 API response received:', {
      status: response.status,
      statusText: response.statusText,
      ok: response.ok,
      headers: Object.fromEntries(response.headers.entries())
    });
    
    // Clear timeout
    clearTimeout(timeoutId);
    
    // Parse response
    let data: any = null;
    const responseText = await response.text();
    console.log('📄 Raw response text:', responseText.substring(0, 500) + (responseText.length > 500 ? '...' : ''));

    try {
      data = responseText ? JSON.parse(responseText) : null;
      console.log('✅ Parsed JSON data:', data);
    } catch (e) {
      console.error('❌ Failed to parse JSON:', e);
      console.log('Raw response was:', responseText);
    }
    
    // Check for authentication errors and attempt token refresh
    if (isAuthError(response.status) && !endpoint.includes('/auth/refresh') && !endpoint.includes('/auth/login')) {
      console.warn('🔒 Authentication error detected, attempting token refresh...');

      try {
        const refreshSuccess = await attemptTokenRefresh();
        if (refreshSuccess) {
          console.log('✅ Token refreshed, retrying original request...');
          // Retry the original request with new token
          const retryHeaders = await withAuthToken(baseHeaders);
          const retryConfig = {
            ...config,
            headers: retryHeaders,
          };

          const retryResponse = await fetch(url, retryConfig);
          console.log('🔄 Retry response status:', retryResponse.status);

          if (retryResponse.ok) {
            const retryText = await retryResponse.text();
            const retryData = retryText ? JSON.parse(retryText) : null;

            return {
              data: retryData,
              error: null,
              status: retryResponse.status,
            };
          } else {
            console.log('🔄 Retry also failed with status:', retryResponse.status);
            // If retry also fails with auth error, don't try again
          }
        } else {
          console.log('🧹 [API Client] Token refresh failed - request will fail with 401');
          // Don't clear auth data here - let AuthContext handle logout
          // Return the original 401 error so the app can handle it appropriately
        }
      } catch (refreshError) {
        console.log('🧹 [API Client] Token refresh error - request will fail with 401');
        // Don't clear auth data here - let AuthContext handle logout
        // Return the original 401 error so the app can handle it appropriately
      }
    }
    
    // Return formatted response
    const result = {
      data: response.ok ? data : null,
      error: response.ok ? null : new Error(data?.message || `API request failed with status ${response.status}`),
      status: response.status,
    };
    
    console.log('🔄 Final API result:', {
      hasData: !!result.data,
      hasError: !!result.error,
      status: result.status,
      errorMessage: result.error?.message
    });
    
    return result;
  } catch (error) {
    console.error('💥 Network/fetch error:', error);
    // Handle network errors or timeouts
    return {
      data: null,
      error: error instanceof Error ? error : new Error('Unknown error occurred'),
      status: 0,
    };
  }
}

/**
 * Makes a FormData API request (for file uploads)
 */
export async function apiFormDataRequest<T>(
  endpoint: string,
  formData: FormData,
  options?: { headers?: Record<string, string>; timeout?: number }
): Promise<ApiResponse<T>> {
  const url = `${API_BASE_URL}${endpoint}`;

  // Default headers for FormData (don't set Content-Type, let browser set it)
  const baseHeaders = {
    'Accept': 'application/json',
    ...options?.headers,
  };

  // Add authentication token if available
  const headers = await withAuthToken(baseHeaders);

  // Request configuration
  const config: RequestInit = {
    method: 'POST',
    headers,
    body: formData,
  };

  try {
    console.log('🌐 Making FormData API request:', {
      method: 'POST',
      url: url,
      hasFormData: true,
      headers: Object.keys(headers)
    });

    // Create AbortController for timeout handling
    const controller = new AbortController();
    const timeoutId = setTimeout(
      () => controller.abort(),
      options?.timeout || DEFAULT_TIMEOUT
    );

    config.signal = controller.signal;

    // Make the request
    const response = await fetch(url, config);

    console.log('📡 FormData API response received:', {
      status: response.status,
      statusText: response.statusText,
      ok: response.ok,
    });

    // Clear timeout
    clearTimeout(timeoutId);

    // Parse response
    let data = null;
    const responseText = await response.text();
    console.log('📄 Raw FormData response text:', responseText.substring(0, 500) + (responseText.length > 500 ? '...' : ''));

    try {
      data = responseText ? JSON.parse(responseText) : null;
      console.log('✅ Parsed FormData JSON data:', data);
    } catch (e) {
      console.error('❌ Failed to parse FormData JSON:', e);
      console.log('Raw FormData response was:', responseText);
    }

    // Check for authentication errors and attempt token refresh
    if (isAuthError(response.status) && !endpoint.includes('/auth/refresh')) {
      console.warn('🔒 FormData Authentication error detected, attempting token refresh...');

      try {
        const refreshSuccess = await attemptTokenRefresh();
        if (refreshSuccess) {
          console.log('✅ Token refreshed, retrying FormData request...');
          // Retry the original request with new token
          const retryHeaders = await withAuthToken(baseHeaders);
          const retryConfig = {
            ...config,
            headers: retryHeaders,
          };

          const retryResponse = await fetch(url, retryConfig);
          console.log('🔄 FormData Retry response status:', retryResponse.status);

          if (retryResponse.ok) {
            const retryText = await retryResponse.text();
            const retryData = retryText ? JSON.parse(retryText) : null;

            return {
              data: retryData,
              error: null,
              status: retryResponse.status,
            };
          }
        }
      } catch (refreshError) {
        console.log('🧹 [API Client] FormData Token refresh error via AuthContext');
      }
    }

    // Return formatted response
    const result = {
      data: response.ok ? data : null,
      error: response.ok ? null : new Error(data?.message || `FormData API request failed with status ${response.status}`),
      status: response.status,
    };

    console.log('🔄 Final FormData API result:', {
      hasData: !!result.data,
      hasError: !!result.error,
      status: result.status,
      errorMessage: result.error?.message
    });

    return result;
  } catch (error) {
    console.error('💥 FormData Network/fetch error:', error);
    // Handle network errors or timeouts
    return {
      data: null,
      error: error instanceof Error ? error : new Error('Unknown FormData error occurred'),
      status: 0,
    };
  }
}

/**
 * Convenience methods for different HTTP verbs
 */
export const api = {
  get: <T>(endpoint: string, options?: { headers?: Record<string, string> }) =>
    apiRequest<T>(endpoint, { method: 'GET', headers: options?.headers }),

  post: <T>(endpoint: string, body: any, headers?: Record<string, string>) =>
    apiRequest<T>(endpoint, { method: 'POST', body, headers }),

  put: <T>(endpoint: string, body: any, headers?: Record<string, string>) =>
    apiRequest<T>(endpoint, { method: 'PUT', body, headers }),

  patch: <T>(endpoint: string, body: any, headers?: Record<string, string>) =>
    apiRequest<T>(endpoint, { method: 'PATCH', body, headers }),

  delete: <T>(endpoint: string, body?: any, headers?: Record<string, string>) =>
    apiRequest<T>(endpoint, { method: 'DELETE', body, headers }),

  postFormData: <T>(endpoint: string, formData: FormData, options?: { headers?: Record<string, string>; timeout?: number }) =>
    apiFormDataRequest<T>(endpoint, formData, options),
};

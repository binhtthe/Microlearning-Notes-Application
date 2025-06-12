/**
 * API Client Configuration
 * 
 * This file configures the base API client for making HTTP requests.
 * It provides a centralized way to handle API requests, responses, and errors.
 */

import { withAuthToken, isAuthError } from './authMiddleware';

// Base API URL - AWS Lambda endpoint
const API_BASE_URL = 'https://2s042tnyea.execute-api.ap-southeast-1.amazonaws.com';

// Default request timeout in milliseconds
const DEFAULT_TIMEOUT = 30000;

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
    let data = null;
    const responseText = await response.text();
    console.log('📄 Raw response text:', responseText.substring(0, 500) + (responseText.length > 500 ? '...' : ''));
    
    try {
      data = responseText ? JSON.parse(responseText) : null;
      console.log('✅ Parsed JSON data:', data ? Object.keys(data) : 'null');
    } catch (e) {
      console.error('❌ Failed to parse JSON:', e);
      console.log('Raw response was:', responseText);
    }
    
    // Check for authentication errors
    if (isAuthError(response.status)) {
      console.warn('🔒 Authentication error detected');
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
    
  delete: <T>(endpoint: string, headers?: Record<string, string>) => 
    apiRequest<T>(endpoint, { method: 'DELETE', headers }),
};

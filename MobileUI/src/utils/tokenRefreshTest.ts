/**
 * Token Refresh Test Utilities
 * 
 * This file provides utilities for testing the token refresh functionality.
 * These functions should only be used during development and testing.
 */

import * as SecureStore from 'expo-secure-store';
import { authService } from '../services/api/authService';

// Storage keys
const TOKEN_KEY = 'notesprint_auth_token';
const REFRESH_TOKEN_KEY = 'notesprint_refresh_token';

/**
 * Decode JWT token for testing purposes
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

/**
 * Get current token information for testing
 */
export async function getCurrentTokenInfo(): Promise<{
  hasToken: boolean;
  hasRefreshToken: boolean;
  tokenExpiry?: number;
  timeUntilExpiry?: number;
  isExpired?: boolean;
  tokenPayload?: any;
}> {
  try {
    const token = await SecureStore.getItemAsync(TOKEN_KEY);
    const refreshToken = await SecureStore.getItemAsync(REFRESH_TOKEN_KEY);
    
    if (!token) {
      return {
        hasToken: false,
        hasRefreshToken: !!refreshToken,
      };
    }

    const decoded = decodeJWT(token);
    const currentTime = Math.floor(Date.now() / 1000);
    const timeUntilExpiry = decoded?.exp ? decoded.exp - currentTime : 0;
    const isExpired = timeUntilExpiry <= 0;

    return {
      hasToken: true,
      hasRefreshToken: !!refreshToken,
      tokenExpiry: decoded?.exp,
      timeUntilExpiry,
      isExpired,
      tokenPayload: decoded,
    };
  } catch (error) {
    console.error('Error getting token info:', error);
    return {
      hasToken: false,
      hasRefreshToken: false,
    };
  }
}

/**
 * Test token refresh functionality
 */
export async function testTokenRefresh(): Promise<{
  success: boolean;
  error?: string;
  oldTokenInfo?: any;
  newTokenInfo?: any;
}> {
  try {
    console.log('🧪 [TEST] Starting token refresh test...');
    
    // Get current token info
    const oldTokenInfo = await getCurrentTokenInfo();
    console.log('🧪 [TEST] Old token info:', oldTokenInfo);
    
    if (!oldTokenInfo.hasRefreshToken) {
      return {
        success: false,
        error: 'No refresh token available for testing',
        oldTokenInfo,
      };
    }

    // Attempt refresh
    const refreshToken = await SecureStore.getItemAsync(REFRESH_TOKEN_KEY);
    if (!refreshToken) {
      return {
        success: false,
        error: 'Refresh token not found in storage',
        oldTokenInfo,
      };
    }

    console.log('🧪 [TEST] Calling refresh token API...');
    const response = await authService.refreshToken(refreshToken);
    
    if (response.error) {
      return {
        success: false,
        error: response.error.message || 'Refresh failed',
        oldTokenInfo,
      };
    }

    if (!response.data?.token) {
      return {
        success: false,
        error: 'No new token in response',
        oldTokenInfo,
      };
    }

    // Update token in storage
    await SecureStore.setItemAsync(TOKEN_KEY, response.data.token);
    
    // Get new token info
    const newTokenInfo = await getCurrentTokenInfo();
    console.log('🧪 [TEST] New token info:', newTokenInfo);

    return {
      success: true,
      oldTokenInfo,
      newTokenInfo,
    };
  } catch (error) {
    console.error('🧪 [TEST] Token refresh test error:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
    };
  }
}

/**
 * Simulate token expiry for testing (WARNING: This will make the token invalid)
 */
export async function simulateTokenExpiry(): Promise<boolean> {
  try {
    console.log('🧪 [TEST] WARNING: Simulating token expiry - this will invalidate the current token!');
    
    const token = await SecureStore.getItemAsync(TOKEN_KEY);
    if (!token) {
      console.log('🧪 [TEST] No token to expire');
      return false;
    }

    const decoded = decodeJWT(token);
    if (!decoded) {
      console.log('🧪 [TEST] Could not decode token');
      return false;
    }

    // Create an expired token by setting exp to past time
    const expiredDecoded = {
      ...decoded,
      exp: Math.floor(Date.now() / 1000) - 3600, // Expired 1 hour ago
    };

    // Re-encode the token (this is just for testing - in real scenarios tokens are signed)
    const header = { alg: 'HS256', typ: 'JWT' };
    const encodedHeader = btoa(JSON.stringify(header)).replace(/=/g, '');
    const encodedPayload = btoa(JSON.stringify(expiredDecoded)).replace(/=/g, '');
    const fakeSignature = 'fake-signature-for-testing';
    
    const expiredToken = `${encodedHeader}.${encodedPayload}.${fakeSignature}`;
    
    await SecureStore.setItemAsync(TOKEN_KEY, expiredToken);
    
    console.log('🧪 [TEST] Token expiry simulated - token is now expired');
    return true;
  } catch (error) {
    console.error('🧪 [TEST] Error simulating token expiry:', error);
    return false;
  }
}

/**
 * Clear all authentication data for testing
 */
export async function clearAuthDataForTesting(): Promise<boolean> {
  try {
    console.log('🧪 [TEST] Clearing all auth data...');
    
    await SecureStore.deleteItemAsync(TOKEN_KEY);
    await SecureStore.deleteItemAsync(REFRESH_TOKEN_KEY);
    await SecureStore.deleteItemAsync('notesprint_user_data');
    
    console.log('🧪 [TEST] Auth data cleared');
    return true;
  } catch (error) {
    console.error('🧪 [TEST] Error clearing auth data:', error);
    return false;
  }
}

/**
 * Run comprehensive token refresh tests
 */
export async function runTokenRefreshTests(): Promise<void> {
  console.log('🧪 [TEST] Starting comprehensive token refresh tests...');
  
  try {
    // Test 1: Get current token info
    console.log('\n🧪 [TEST 1] Getting current token info...');
    const tokenInfo = await getCurrentTokenInfo();
    console.log('Token info:', tokenInfo);
    
    // Test 2: Test token refresh
    console.log('\n🧪 [TEST 2] Testing token refresh...');
    const refreshResult = await testTokenRefresh();
    console.log('Refresh result:', refreshResult);
    
    // Test 3: Verify new token is different and valid
    if (refreshResult.success && refreshResult.oldTokenInfo && refreshResult.newTokenInfo) {
      const oldExp = refreshResult.oldTokenInfo.tokenExpiry;
      const newExp = refreshResult.newTokenInfo.tokenExpiry;
      
      if (newExp > oldExp) {
        console.log('✅ [TEST 3] New token has later expiry time - SUCCESS');
      } else {
        console.log('❌ [TEST 3] New token does not have later expiry time - FAILED');
      }
    }
    
    console.log('\n🧪 [TEST] All tests completed');
  } catch (error) {
    console.error('🧪 [TEST] Test suite error:', error);
  }
}

// Export test functions for use in development
export const tokenRefreshTestUtils = {
  getCurrentTokenInfo,
  testTokenRefresh,
  simulateTokenExpiry,
  clearAuthDataForTesting,
  runTokenRefreshTests,
};

// Make available globally in development
if (__DEV__) {
  (global as any).tokenRefreshTestUtils = tokenRefreshTestUtils;
  console.log('🧪 [TEST] Token refresh test utilities available globally as tokenRefreshTestUtils');
}

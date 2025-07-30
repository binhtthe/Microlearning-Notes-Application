/**
 * Authentication Diagnostics Utility
 * 
 * This utility helps diagnose authentication issues by checking token storage,
 * validation, and providing detailed information about the current auth state.
 */

import * as SecureStore from 'expo-secure-store';

// Storage keys - must match AuthContext
const TOKEN_KEY = 'notesprint_auth_token';
const REFRESH_TOKEN_KEY = 'notesprint_refresh_token';
const USER_DATA_KEY = 'notesprint_user_data';

/**
 * Decode JWT token for diagnostics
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
 * Get comprehensive authentication diagnostics
 */
export async function getAuthDiagnostics(): Promise<{
  timestamp: string;
  storage: {
    hasToken: boolean;
    hasRefreshToken: boolean;
    hasUserData: boolean;
    tokenLength?: number;
    refreshTokenLength?: number;
  };
  token?: {
    isValid: boolean;
    isExpired: boolean;
    expiresAt?: number;
    timeUntilExpiry?: number;
    payload?: any;
    userId?: string;
    email?: string;
    role?: string;
  };
  userData?: any;
  recommendations: string[];
}> {
  const timestamp = new Date().toISOString();
  const recommendations: string[] = [];

  try {
    // Check storage
    const token = await SecureStore.getItemAsync(TOKEN_KEY);
    const refreshToken = await SecureStore.getItemAsync(REFRESH_TOKEN_KEY);
    const userDataStr = await SecureStore.getItemAsync(USER_DATA_KEY);

    const storage = {
      hasToken: !!token,
      hasRefreshToken: !!refreshToken,
      hasUserData: !!userDataStr,
      tokenLength: token?.length,
      refreshTokenLength: refreshToken?.length,
    };

    let tokenInfo;
    let userData;

    // Analyze token if present
    if (token) {
      const decoded = decodeJWT(token);
      const currentTime = Math.floor(Date.now() / 1000);
      const timeUntilExpiry = decoded?.exp ? decoded.exp - currentTime : 0;
      const isExpired = timeUntilExpiry <= 0;

      tokenInfo = {
        isValid: !!decoded,
        isExpired,
        expiresAt: decoded?.exp,
        timeUntilExpiry,
        payload: decoded,
        userId: decoded?.userid || decoded?.sub || decoded?.user_id,
        email: decoded?.email,
        role: decoded?.role || decoded?.subscriptionTier,
      };

      // Token recommendations
      if (isExpired) {
        recommendations.push('Token is expired - refresh needed');
      } else if (timeUntilExpiry < 300) { // 5 minutes
        recommendations.push('Token expires soon - proactive refresh recommended');
      } else if (timeUntilExpiry < 900) { // 15 minutes
        recommendations.push('Token will expire soon - monitor for refresh');
      }

      if (!tokenInfo.userId) {
        recommendations.push('No user ID found in token - check token structure');
      }
    } else {
      recommendations.push('No access token found - user needs to login');
    }

    // Analyze refresh token
    if (!refreshToken && token) {
      recommendations.push('Access token present but no refresh token - may cause refresh failures');
    } else if (!refreshToken) {
      recommendations.push('No refresh token found - user needs to login');
    }

    // Analyze user data
    if (userDataStr) {
      try {
        userData = JSON.parse(userDataStr);
        if (!userData.userid) {
          recommendations.push('User data missing userid field');
        }
      } catch (error) {
        recommendations.push('User data is corrupted - clear and re-login');
      }
    } else if (token) {
      recommendations.push('Token present but no user data - may cause UI issues');
    }

    // Overall recommendations
    if (!token && !refreshToken) {
      recommendations.push('User is not logged in - redirect to login screen');
    } else if (token && refreshToken && tokenInfo?.isValid && !tokenInfo.isExpired) {
      recommendations.push('Authentication state is healthy');
    }

    return {
      timestamp,
      storage,
      token: tokenInfo,
      userData,
      recommendations,
    };
  } catch (error) {
    console.error('Error getting auth diagnostics:', error);
    return {
      timestamp,
      storage: {
        hasToken: false,
        hasRefreshToken: false,
        hasUserData: false,
      },
      recommendations: ['Error accessing secure storage - check app permissions'],
    };
  }
}

/**
 * Print detailed authentication diagnostics to console
 */
export async function printAuthDiagnostics(): Promise<void> {
  console.log('\n🔍 ===== AUTHENTICATION DIAGNOSTICS =====');
  
  const diagnostics = await getAuthDiagnostics();
  
  console.log(`📅 Timestamp: ${diagnostics.timestamp}`);
  
  console.log('\n💾 Storage Status:');
  console.log(`  Token: ${diagnostics.storage.hasToken ? '✅' : '❌'} ${diagnostics.storage.tokenLength ? `(${diagnostics.storage.tokenLength} chars)` : ''}`);
  console.log(`  Refresh Token: ${diagnostics.storage.hasRefreshToken ? '✅' : '❌'} ${diagnostics.storage.refreshTokenLength ? `(${diagnostics.storage.refreshTokenLength} chars)` : ''}`);
  console.log(`  User Data: ${diagnostics.storage.hasUserData ? '✅' : '❌'}`);
  
  if (diagnostics.token) {
    console.log('\n🎫 Token Analysis:');
    console.log(`  Valid: ${diagnostics.token.isValid ? '✅' : '❌'}`);
    console.log(`  Expired: ${diagnostics.token.isExpired ? '❌' : '✅'}`);
    if (diagnostics.token.timeUntilExpiry !== undefined) {
      const minutes = Math.floor(diagnostics.token.timeUntilExpiry / 60);
      const seconds = diagnostics.token.timeUntilExpiry % 60;
      console.log(`  Time until expiry: ${minutes}m ${seconds}s`);
    }
    console.log(`  User ID: ${diagnostics.token.userId || 'Not found'}`);
    console.log(`  Email: ${diagnostics.token.email || 'Not found'}`);
    console.log(`  Role: ${diagnostics.token.role || 'Not found'}`);
  }
  
  if (diagnostics.userData) {
    console.log('\n👤 User Data:');
    console.log(`  User ID: ${diagnostics.userData.userid || 'Not found'}`);
    console.log(`  Email: ${diagnostics.userData.email || 'Not found'}`);
    console.log(`  Name: ${diagnostics.userData.firstname || ''} ${diagnostics.userData.lastname || ''}`.trim() || 'Not found');
    console.log(`  Role: ${diagnostics.userData.role || 'Not found'}`);
  }
  
  console.log('\n💡 Recommendations:');
  diagnostics.recommendations.forEach((rec, index) => {
    console.log(`  ${index + 1}. ${rec}`);
  });
  
  console.log('\n🔍 ===== END DIAGNOSTICS =====\n');
}

/**
 * Quick auth status check
 */
export async function quickAuthCheck(): Promise<{
  isLoggedIn: boolean;
  hasValidToken: boolean;
  needsRefresh: boolean;
  status: string;
}> {
  try {
    const token = await SecureStore.getItemAsync(TOKEN_KEY);
    const refreshToken = await SecureStore.getItemAsync(REFRESH_TOKEN_KEY);
    
    if (!token || !refreshToken) {
      return {
        isLoggedIn: false,
        hasValidToken: false,
        needsRefresh: false,
        status: 'Not logged in',
      };
    }
    
    const decoded = decodeJWT(token);
    if (!decoded) {
      return {
        isLoggedIn: false,
        hasValidToken: false,
        needsRefresh: true,
        status: 'Invalid token',
      };
    }
    
    const currentTime = Math.floor(Date.now() / 1000);
    const timeUntilExpiry = decoded.exp - currentTime;
    const isExpired = timeUntilExpiry <= 0;
    const needsRefresh = timeUntilExpiry < 900; // 15 minutes
    
    return {
      isLoggedIn: true,
      hasValidToken: !isExpired,
      needsRefresh,
      status: isExpired ? 'Token expired' : needsRefresh ? 'Token expiring soon' : 'Token valid',
    };
  } catch (error) {
    return {
      isLoggedIn: false,
      hasValidToken: false,
      needsRefresh: false,
      status: 'Error checking auth status',
    };
  }
}

// Make available globally in development
if (__DEV__) {
  (global as any).authDiagnostics = {
    getAuthDiagnostics,
    printAuthDiagnostics,
    quickAuthCheck,
  };
  console.log('🔍 Auth diagnostics available globally as authDiagnostics');
}

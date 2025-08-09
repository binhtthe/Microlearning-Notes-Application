/**
 * Token Manager Hook
 * 
 * This hook provides advanced token management functionality including:
 * - Automatic token refresh
 * - Token expiration monitoring
 * - Proactive refresh strategies
 * - Network-aware refresh logic
 */

import { useState, useEffect, useCallback } from 'react';
import { AppState, AppStateStatus } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import { authService } from '../../services/api/authService';

// Storage keys
const TOKEN_KEY = 'notesprint_auth_token';
const REFRESH_TOKEN_KEY = 'notesprint_refresh_token';

// Configuration
const PROACTIVE_REFRESH_THRESHOLD = 15 * 60; // 15 minutes
const CRITICAL_REFRESH_THRESHOLD = 5 * 60; // 5 minutes
const MAX_REFRESH_RETRIES = 3;
const REFRESH_RETRY_DELAY = 2000;

interface TokenStatus {
  isValid: boolean;
  isExpired: boolean;
  timeUntilExpiry: number;
  shouldRefresh: boolean;
  needsCriticalRefresh: boolean;
}

interface UseTokenManagerReturn {
  tokenStatus: TokenStatus | null;
  isRefreshing: boolean;
  lastRefreshTime: number;
  refreshToken: () => Promise<boolean>;
  validateCurrentToken: () => Promise<TokenStatus>;
  forceTokenCheck: () => Promise<void>;
}

/**
 * Decode JWT token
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
 * Check token expiration status
 */
function checkTokenStatus(token: string): TokenStatus {
  const decoded = decodeJWT(token);
  if (!decoded || !decoded.exp) {
    return {
      isValid: false,
      isExpired: true,
      timeUntilExpiry: 0,
      shouldRefresh: true,
      needsCriticalRefresh: true,
    };
  }

  const currentTime = Math.floor(Date.now() / 1000);
  const timeUntilExpiry = decoded.exp - currentTime;
  const isExpired = timeUntilExpiry <= 0;
  const shouldRefresh = timeUntilExpiry <= PROACTIVE_REFRESH_THRESHOLD && timeUntilExpiry > 0;
  const needsCriticalRefresh = timeUntilExpiry <= CRITICAL_REFRESH_THRESHOLD && timeUntilExpiry > 0;

  return {
    isValid: !isExpired,
    isExpired,
    timeUntilExpiry,
    shouldRefresh: shouldRefresh || isExpired,
    needsCriticalRefresh: needsCriticalRefresh || isExpired,
  };
}

export function useTokenManager(): UseTokenManagerReturn {
  const [tokenStatus, setTokenStatus] = useState<TokenStatus | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [lastRefreshTime, setLastRefreshTime] = useState(0);
  const [hasInitialToken, setHasInitialToken] = useState(false);

  /**
   * Validate the current token and return its status
   */
  const validateCurrentToken = useCallback(async (): Promise<TokenStatus> => {
    try {
      const token = await SecureStore.getItemAsync(TOKEN_KEY);
      if (!token) {
        const invalidStatus: TokenStatus = {
          isValid: false,
          isExpired: true,
          timeUntilExpiry: 0,
          shouldRefresh: true,
          needsCriticalRefresh: true,
        };
        setTokenStatus(invalidStatus);
        return invalidStatus;
      }

      const status = checkTokenStatus(token);
      setTokenStatus(status);
      return status;
    } catch (error) {
      console.error('❌ [TokenManager] Error validating token:', error);
      const errorStatus: TokenStatus = {
        isValid: false,
        isExpired: true,
        timeUntilExpiry: 0,
        shouldRefresh: true,
        needsCriticalRefresh: true,
      };
      setTokenStatus(errorStatus);
      return errorStatus;
    }
  }, []);

  /**
   * Refresh the authentication token
   */
  const refreshToken = useCallback(async (retryCount: number = 0): Promise<boolean> => {
    if (isRefreshing) {
      console.log('🔄 [TokenManager] Refresh already in progress');
      return false;
    }

    // Prevent too frequent refresh attempts
    const now = Date.now();
    if (now - lastRefreshTime < 5000) {
      console.log('🔄 [TokenManager] Refresh attempted too recently');
      return false;
    }

    setIsRefreshing(true);
    setLastRefreshTime(now);

    try {
      console.log(`🔄 [TokenManager] Attempting token refresh (attempt ${retryCount + 1}/${MAX_REFRESH_RETRIES})`);

      const currentRefreshToken = await SecureStore.getItemAsync(REFRESH_TOKEN_KEY);
      if (!currentRefreshToken) {
        console.log('⚠️ [TokenManager] No refresh token available - user may need to login');
        // Don't log this as an error since it's expected when user is not logged in
        return false;
      }

      const response = await authService.refreshToken(currentRefreshToken);
      
      if (response.error) {
        const errorMessage = response.error.message || 'Unknown error';
        console.error(`❌ [TokenManager] Refresh failed: ${errorMessage}`);
        
        // Don't retry for expired/invalid refresh tokens
        if (errorMessage.includes('expired') || errorMessage.includes('Invalid') || response.status === 403) {
          console.log('🚨 [TokenManager] Refresh token expired or invalid');
          return false;
        }
        
        // Retry for network errors
        if (retryCount < MAX_REFRESH_RETRIES - 1) {
          console.log(`⏳ [TokenManager] Retrying in ${REFRESH_RETRY_DELAY}ms...`);
          await new Promise(resolve => setTimeout(resolve, REFRESH_RETRY_DELAY));
          return refreshToken(retryCount + 1);
        }
        
        return false;
      }

      if (response.data?.token) {
        console.log('✅ [TokenManager] Token refreshed successfully');
        await SecureStore.setItemAsync(TOKEN_KEY, response.data.token);
        
        // Update token status
        const newStatus = checkTokenStatus(response.data.token);
        setTokenStatus(newStatus);
        
        return true;
      }
      
      return false;
    } catch (error) {
      console.error('❌ [TokenManager] Error refreshing token:', error);
      
      if (retryCount < MAX_REFRESH_RETRIES - 1) {
        console.log(`⏳ [TokenManager] Retrying in ${REFRESH_RETRY_DELAY}ms...`);
        await new Promise(resolve => setTimeout(resolve, REFRESH_RETRY_DELAY));
        return refreshToken(retryCount + 1);
      }
      
      return false;
    } finally {
      setIsRefreshing(false);
    }
  }, [isRefreshing, lastRefreshTime]);

  /**
   * Force a token check (useful for manual triggers)
   */
  const forceTokenCheck = useCallback(async (): Promise<void> => {
    const status = await validateCurrentToken();
    
    if (status.shouldRefresh && !isRefreshing) {
      console.log('🔄 [TokenManager] Force check triggered refresh');
      refreshToken().catch(error => {
        console.error('❌ [TokenManager] Force refresh failed:', error);
      });
    }
  }, [validateCurrentToken, refreshToken, isRefreshing]);

  // Initial token validation
  useEffect(() => {
    const checkInitialToken = async () => {
      const token = await SecureStore.getItemAsync(TOKEN_KEY);
      setHasInitialToken(!!token);

      if (token) {
        await validateCurrentToken();
      }
    };

    checkInitialToken();
  }, [validateCurrentToken]);

  // Periodic token checking - only when we have tokens
  useEffect(() => {
    if (!hasInitialToken) {
      return; // Don't start periodic checking if we don't have a token
    }

    const interval = setInterval(async () => {
      // Double-check if we still have a token before trying to validate
      const hasToken = await SecureStore.getItemAsync(TOKEN_KEY);
      if (!hasToken) {
        setHasInitialToken(false); // Update state if token was removed
        return; // No token, no need to check
      }

      const status = await validateCurrentToken();

      if (status.shouldRefresh && !isRefreshing) {
        console.log('🔄 [TokenManager] Periodic check triggered refresh');
        refreshToken().catch(error => {
          // Only log as warning, not error, since this is background operation
          console.warn('⚠️ [TokenManager] Periodic refresh failed:', error);
        });
      }
    }, 60 * 1000); // Check every minute

    return () => clearInterval(interval);
  }, [hasInitialToken, validateCurrentToken, refreshToken, isRefreshing]);

  // App state change listener
  useEffect(() => {
    if (!hasInitialToken) {
      return; // Don't listen for app state changes if we don't have a token
    }

    const handleAppStateChange = async (nextAppState: AppStateStatus) => {
      if (nextAppState === 'active') {
        // Check if we still have tokens before trying to refresh
        const hasToken = await SecureStore.getItemAsync(TOKEN_KEY);
        if (hasToken) {
          console.log('📱 [TokenManager] App became active, checking token');
          await forceTokenCheck();
        } else {
          setHasInitialToken(false); // Update state if token was removed
        }
      }
    };

    const subscription = AppState.addEventListener('change', handleAppStateChange);
    return () => subscription?.remove();
  }, [hasInitialToken, forceTokenCheck]);

  return {
    tokenStatus,
    isRefreshing,
    lastRefreshTime,
    refreshToken,
    validateCurrentToken,
    forceTokenCheck,
  };
}

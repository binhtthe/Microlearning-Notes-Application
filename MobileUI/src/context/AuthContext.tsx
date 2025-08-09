import React, { createContext, useState, useContext, useEffect } from 'react';
import { router } from 'expo-router';
import { AppState, AppStateStatus } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import { authService } from '../services/api/authService';
import { setAuthContextRefreshFunction } from '../services/api/client';

// Define user data structure to match backend JWT
interface UserData {
  userid: string;
  email: string;
  firstname: string;
  lastname: string;
  role: string;
  fullName?: string;
}

// Define the shape of the auth context
interface AuthContextType {
  isAuthenticated: boolean;
  isLoading: boolean;
  user: UserData | null;
  tokenExpiryWarning: boolean;
  login: (token: string, refreshToken: string, role: string) => Promise<void>;
  logout: () => Promise<void>;
  getToken: () => Promise<string | null>;
  getRefreshToken: () => Promise<string | null>;
  refreshToken: () => Promise<boolean>;
  validateToken: () => Promise<boolean>;
  refreshTokenWithRetry: () => Promise<boolean>;
}

// Create the auth context
const AuthContext = createContext<AuthContextType>({
  isAuthenticated: false,
  isLoading: true,
  user: null,
  tokenExpiryWarning: false,
  login: async () => {},
  logout: async () => {},
  getToken: async () => null,
  getRefreshToken: async () => null,
  refreshToken: async () => false,
  validateToken: async () => false,
  refreshTokenWithRetry: async () => false,
});

// Storage keys
const TOKEN_KEY = 'notesprint_auth_token';
const REFRESH_TOKEN_KEY = 'notesprint_refresh_token';
const USER_DATA_KEY = 'notesprint_user_data';

// Token refresh configuration - More aggressive refresh strategy
const TOKEN_REFRESH_THRESHOLD = 10 * 60; // 10 minutes before expiry (more aggressive)
const MAX_REFRESH_RETRIES = 5; // More retries
const REFRESH_RETRY_DELAY = 2000; // 2 seconds between retries
const BACKGROUND_REFRESH_INTERVAL = 60 * 1000; // Check every 1 minute
const PROACTIVE_REFRESH_THRESHOLD = 15 * 60; // 15 minutes before expiry for proactive refresh

// Auth provider component
export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [user, setUser] = useState<UserData | null>(null);
  const [tokenExpiryWarning, setTokenExpiryWarning] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [lastRefreshAttempt, setLastRefreshAttempt] = useState<number>(0);

  // Set up API client integration on mount
  useEffect(() => {
    // Set the refresh function for API client to use
    setAuthContextRefreshFunction(refreshTokenWithRetry);
    console.log('🔗 [AUTH] AuthContext refresh function set for API client');
  }, []);

  // Check for existing token on mount
  useEffect(() => {
    const checkAuth = async () => {
      try {
        // Add a small delay to ensure SecureStore is ready
        await new Promise(resolve => setTimeout(resolve, 50));

        const token = await SecureStore.getItemAsync(TOKEN_KEY);
        const refreshTokenValue = await SecureStore.getItemAsync(REFRESH_TOKEN_KEY);

        console.log('🔍 [AUTH] Initial auth check:', {
          hasToken: !!token,
          hasRefreshToken: !!refreshTokenValue,
          tokenLength: token?.length || 0,
          refreshTokenLength: refreshTokenValue?.length || 0
        });

        if (token) {
          // Re-decode JWT token to ensure we have the latest user data structure
          const decoded = decodeJWT(token);
          console.log('🔍 Decoded JWT on startup:', decoded);
          
          // Use new token expiration checking logic
          const { isExpired, timeUntilExpiry, shouldWarn } = checkTokenExpiration(token);
          
          console.log('🕐 [AUTH] Token expiration check on startup:', {
            currentTime: Math.floor(Date.now() / 1000),
            expiresAt: decoded?.exp,
            isExpired,
            timeUntilExpiry,
            shouldWarn,
            minutesUntilExpiry: Math.floor(timeUntilExpiry / 60)
          });
          
          if (isExpired) {
            console.log('⏰ [AUTH] Token is expired on startup, attempting refresh...');
            
            if (refreshTokenValue) {
              // Try to refresh the token silently
              const refreshSuccess = await refreshTokenSilently();
              if (!refreshSuccess) {
                console.log('🧹 [AUTH] Cleaning up expired tokens on startup');
                await clearAuthData();
                return;
              }
              // If refresh succeeded, continue with the new token
              return;
            } else {
              console.log('🧹 [AUTH] Cleaning up expired tokens - no refresh token available');
              await clearAuthData();
              return;
            }
          }

          // Set warning state if token is expiring soon
          setTokenExpiryWarning(shouldWarn);
          
          if (decoded) {
            // Debug: Log all available claims in the JWT
            console.log('🔍 All JWT claims available:', Object.keys(decoded));
            console.log('🔍 JWT claim values:', {
              userid: decoded?.userid,
              sub: decoded?.sub,
              email: decoded?.email,
              firstname: decoded?.firstname,
              firstName: decoded?.firstName,
              lastname: decoded?.lastname,
              lastName: decoded?.lastName,
              role: decoded?.role,
              subscriptionTier: decoded?.subscriptionTier,
              fullName: decoded?.fullName
            });
            
            const userData: UserData = {
              userid: decoded?.userid || decoded?.sub || decoded?.email || '',
              email: decoded?.email || '',
              firstname: decoded?.firstName || decoded?.firstname || decoded?.given_name || '',
              lastname: decoded?.lastName || decoded?.lastname || decoded?.family_name || '',
              role: decoded?.subscriptionTier || decoded?.role || 'user',
              fullName: decoded?.fullName || ((decoded?.firstName || decoded?.firstname || decoded?.given_name || '') + ' ' + (decoded?.lastName || decoded?.lastname || decoded?.family_name || '')),
            };
            
            console.log('👤 User data extracted on startup:', userData);
            
            // Check if we have a valid user ID
            if (!userData.userid) {
              console.error('❌ No valid user ID found in JWT token');
              console.error('❌ Available claims:', Object.keys(decoded));
              console.error('❌ Full JWT payload:', decoded);
            }
            
            // Update stored user data with latest structure
            await SecureStore.setItemAsync(USER_DATA_KEY, JSON.stringify(userData));
            setUser(userData);
            setIsAuthenticated(true);
            
            console.log('✅ [AUTH] Successfully authenticated on startup');
          } else {
            console.error('❌ Failed to decode JWT token on startup');
            // Clear invalid token
            await logout();
            return;
          }
        } else {
          console.log('ℹ️ [AUTH] No token found on startup - user not authenticated');
          setIsAuthenticated(false);
          setUser(null);
          setTokenExpiryWarning(false);
          router.replace('/(auth)/login');
        }
      } catch (error) {
        console.error('Error checking authentication:', error);

        // Check if the error is related to NativeModule
        if (error && typeof error === 'object' && 'message' in error) {
          const errorMessage = (error as Error).message;
          if (errorMessage.includes('NativeModule') || errorMessage.includes('undefined')) {
            console.warn('SecureStore NativeModule not available in AuthContext - delaying initialization');
            // Retry after a longer delay
            setTimeout(() => {
              checkAuth();
            }, 1000);
            return;
          }
        }

        setIsAuthenticated(false);
        setUser(null);
        // On error, redirect to login for safety
        router.replace('/(auth)/login');
      } finally {
        setIsLoading(false);
      }
    };

    checkAuth();
  }, []);
  
  // Add a separate effect to handle initial routing
  useEffect(() => {
    if (!isLoading) {
      if (!isAuthenticated) {
        router.replace('/(auth)/login');
      }
    }
  }, [isLoading, isAuthenticated]);

  // Enhanced background token refresh timer with more aggressive strategy
  useEffect(() => {
    if (!isAuthenticated || isRefreshing) {
      return; // Don't run timer if not authenticated or already refreshing
    }

    const checkAndRefreshToken = async () => {
      try {
        const token = await SecureStore.getItemAsync(TOKEN_KEY);
        if (!token) {
          console.log('⚠️ [AUTH] No token found during background check');
          return;
        }

        const { isExpired, timeUntilExpiry, shouldWarn } = checkTokenExpiration(token);
        const shouldProactiveRefresh = timeUntilExpiry <= PROACTIVE_REFRESH_THRESHOLD && timeUntilExpiry > 0;

        console.log('🕐 [AUTH] Background token check:', {
          isExpired,
          timeUntilExpiry,
          shouldWarn,
          shouldProactiveRefresh,
          minutesUntilExpiry: Math.floor(timeUntilExpiry / 60)
        });

        if (isExpired) {
          console.log('⏰ [AUTH] Background check: Token expired, refreshing...');
          const success = await refreshTokenWithRetry();
          if (!success) {
            console.log('🚨 [AUTH] Background refresh failed, but NOT logging out automatically');
            // Don't auto-logout on background refresh failure - let user continue using app
            // Only logout when they explicitly try to make an API call that fails
          }
        } else if (shouldProactiveRefresh || shouldWarn) {
          console.log('⚠️ [AUTH] Background check: Token expiring soon, proactively refreshing...');
          // Proactive refresh - don't wait for expiry
          refreshTokenWithRetry().catch(error => {
            console.error('❌ [AUTH] Proactive background refresh failed:', error);
            // Don't logout on proactive refresh failure
          });
        }
      } catch (error) {
        console.error('❌ [AUTH] Background token check error:', error);
      }
    };

    // More frequent checks - every 1 minute
    const interval = setInterval(checkAndRefreshToken, BACKGROUND_REFRESH_INTERVAL);

    // Initial check after 10 seconds (faster startup)
    const initialCheck = setTimeout(checkAndRefreshToken, 10 * 1000);

    return () => {
      clearInterval(interval);
      clearTimeout(initialCheck);
    };
  }, [isAuthenticated, isRefreshing]);

  // App state listener - refresh token when app comes back from background
  useEffect(() => {
    if (!isAuthenticated) {
      return;
    }

    const handleAppStateChange = async (nextAppState: AppStateStatus) => {
      console.log('📱 [AUTH] App state changed to:', nextAppState);

      if (nextAppState === 'active') {
        console.log('📱 [AUTH] App became active, checking token status...');

        try {
          const token = await SecureStore.getItemAsync(TOKEN_KEY);
          if (!token) {
            console.log('⚠️ [AUTH] No token found when app became active');
            return;
          }

          const { isExpired, timeUntilExpiry, shouldWarn } = checkTokenExpiration(token);
          const shouldProactiveRefresh = timeUntilExpiry <= PROACTIVE_REFRESH_THRESHOLD && timeUntilExpiry > 0;

          console.log('🕐 [AUTH] Token status on app activation:', {
            isExpired,
            timeUntilExpiry,
            shouldWarn,
            shouldProactiveRefresh,
            minutesUntilExpiry: Math.floor(timeUntilExpiry / 60)
          });

          if (isExpired || shouldProactiveRefresh || shouldWarn) {
            console.log('🔄 [AUTH] Refreshing token on app activation...');
            refreshTokenWithRetry().catch(error => {
              console.error('❌ [AUTH] App activation token refresh failed:', error);
            });
          }
        } catch (error) {
          console.error('❌ [AUTH] Error checking token on app activation:', error);
        }
      }
    };

    const subscription = AppState.addEventListener('change', handleAppStateChange);

    return () => {
      subscription?.remove();
    };
  }, [isAuthenticated]);

  // Function to decode JWT token
  const decodeJWT = (token: string): any => {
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
  };

  // Check token expiration and set warning state
  const checkTokenExpiration = (token: string): { isExpired: boolean; timeUntilExpiry: number; shouldWarn: boolean } => {
    const decoded = decodeJWT(token);
    if (!decoded || !decoded.exp) {
      return { isExpired: true, timeUntilExpiry: 0, shouldWarn: false };
    }

    const currentTime = Math.floor(Date.now() / 1000);
    const timeUntilExpiry = decoded.exp - currentTime;
    const isExpired = timeUntilExpiry <= 0;
    const shouldWarn = timeUntilExpiry <= TOKEN_REFRESH_THRESHOLD && timeUntilExpiry > 0;

    return { isExpired, timeUntilExpiry, shouldWarn };
  };

  // Enhanced proactive token refresh with retry mechanism and better error handling
  const refreshTokenWithRetry = async (retryCount: number = 0): Promise<boolean> => {
    // Prevent concurrent refresh attempts
    if (isRefreshing) {
      console.log('🔄 [AUTH] Refresh already in progress, waiting...');
      // Wait for current refresh to complete
      let attempts = 0;
      while (isRefreshing && attempts < 30) { // Wait up to 30 seconds
        await new Promise(resolve => setTimeout(resolve, 1000));
        attempts++;
      }
      // Check if refresh was successful
      const token = await SecureStore.getItemAsync(TOKEN_KEY);
      return !!token && !checkTokenExpiration(token).isExpired;
    }

    // Prevent too frequent refresh attempts
    const now = Date.now();
    if (now - lastRefreshAttempt < 5000) { // 5 seconds minimum between attempts
      console.log('🔄 [AUTH] Refresh attempted too recently, skipping...');
      return false;
    }

    setIsRefreshing(true);
    setLastRefreshAttempt(now);

    try {
      console.log(`🔄 [AUTH] Attempting token refresh (attempt ${retryCount + 1}/${MAX_REFRESH_RETRIES})`);

      const currentRefreshToken = await getRefreshToken();
      if (!currentRefreshToken) {
        console.error('❌ [AUTH] No refresh token available for refresh attempt');

        // Only force logout if this is NOT a background refresh
        // Let the user continue using the app until they make an API call
        console.log('⚠️ [AUTH] No refresh token - will require re-login on next API call');
        return false;
      }

      const response = await authService.refreshToken(currentRefreshToken);

      if (response.error) {
        const errorMessage = response.error.message || 'Unknown error';
        console.error(`❌ [AUTH] Refresh token failed: ${errorMessage}`);

        // Check if it's a "refresh token expired" error
        if (errorMessage.includes('expired') || errorMessage.includes('Invalid') || response.status === 403) {
          console.log('🚨 [AUTH] Refresh token expired or invalid');

          // Only force logout if this is a user-initiated action, not background refresh
          if (retryCount === 0) {
            console.log('🚨 [AUTH] User-initiated refresh failed - forcing logout');
            await logout();
          } else {
            console.log('⚠️ [AUTH] Background refresh failed - user can continue until next API call');
          }
          return false;
        }

        // Retry for other errors (network issues, etc.)
        if (retryCount < MAX_REFRESH_RETRIES - 1) {
          console.log(`⏳ [AUTH] Retrying refresh in ${REFRESH_RETRY_DELAY}ms... (attempt ${retryCount + 2}/${MAX_REFRESH_RETRIES})`);
          await new Promise(resolve => setTimeout(resolve, REFRESH_RETRY_DELAY));
          return refreshTokenWithRetry(retryCount + 1);
        }

        console.log('🚨 [AUTH] All refresh attempts failed');
        // Don't auto-logout on network failures - let user continue
        return false;
      }

      if (response.data?.token) {
        console.log('✅ [AUTH] Token refreshed successfully');

        const decoded = decodeJWT(response.data.token);

        if (decoded) {
          const userData: UserData = {
            userid: decoded?.userid || decoded?.sub || decoded?.nameid || decoded?.id || decoded?.user_id || '',
            email: decoded?.email || '',
            firstname: decoded?.firstname || decoded?.given_name || '',
            lastname: decoded?.lastname || decoded?.family_name || '',
            role: decoded?.role || 'user',
            fullName: decoded?.fullName || ((decoded?.firstname || decoded?.given_name || '') + ' ' + (decoded?.lastname || decoded?.family_name || '')),
          };

          await SecureStore.setItemAsync(TOKEN_KEY, response.data.token);
          await SecureStore.setItemAsync(USER_DATA_KEY, JSON.stringify(userData));
          setUser(userData);
          setTokenExpiryWarning(false);

          console.log('✅ [AUTH] Token and user data updated');
          return true;
        }
      }

      return false;
    } catch (error) {
      console.error('❌ [AUTH] Error refreshing token:', error);

      if (retryCount < MAX_REFRESH_RETRIES - 1) {
        console.log(`⏳ [AUTH] Retrying in ${REFRESH_RETRY_DELAY}ms...`);
        await new Promise(resolve => setTimeout(resolve, REFRESH_RETRY_DELAY));
        return refreshTokenWithRetry(retryCount + 1);
      }

      console.log('❌ [AUTH] All refresh attempts exhausted');
      return false;
    } finally {
      setIsRefreshing(false);
    }
  };

  // Store token and set authenticated state
  const login = async (token: string, refreshToken: string, role: string) => {
    try {
      // Decode JWT to extract user information
      const decoded = decodeJWT(token);
      console.log('🔍 Decoded JWT during login:', decoded);
      
      if (!decoded) {
        throw new Error('Failed to decode JWT token during login');
      }
      
      // Debug: Log all available claims
      console.log('🔍 JWT claims during login:', Object.keys(decoded));
      console.log('🔍 JWT claim values during login:', {
        userid: decoded?.userid,
        sub: decoded?.sub,
        email: decoded?.email,
        firstname: decoded?.firstname,
        firstName: decoded?.firstName,
        lastname: decoded?.lastname,
        lastName: decoded?.lastName,
        role: decoded?.role,
        subscriptionTier: decoded?.subscriptionTier,
        fullName: decoded?.fullName
      });
      
      const userData: UserData = {
        userid: decoded?.userid || decoded?.sub || decoded?.email || '',
        email: decoded?.email || '',
        firstname: decoded?.firstName || decoded?.firstname || decoded?.given_name || '',
        lastname: decoded?.lastName || decoded?.lastname || decoded?.family_name || '',
        role: decoded?.subscriptionTier || decoded?.role || role,
        fullName: decoded?.fullName || ((decoded?.firstName || decoded?.firstname || decoded?.given_name || '') + ' ' + (decoded?.lastName || decoded?.lastname || decoded?.family_name || '')),
      };

      console.log('👤 User data created during login:', userData);
      
      // Check if we have a valid user ID
      if (!userData.userid) {
        console.error('❌ No valid user ID found during login');
        throw new Error('No valid user ID found in JWT token');
      }

      await SecureStore.setItemAsync(TOKEN_KEY, token);
      await SecureStore.setItemAsync(REFRESH_TOKEN_KEY, refreshToken);
      await SecureStore.setItemAsync(USER_DATA_KEY, JSON.stringify(userData));

      // Verify tokens were stored
      const storedToken = await SecureStore.getItemAsync(TOKEN_KEY);
      const storedRefreshToken = await SecureStore.getItemAsync(REFRESH_TOKEN_KEY);
      console.log('🔍 [AUTH] Token storage verification:', {
        tokenStored: !!storedToken,
        tokenLength: storedToken?.length,
        refreshTokenStored: !!storedRefreshToken,
        refreshTokenLength: storedRefreshToken?.length
      });

      setIsAuthenticated(true);
      setUser(userData);
      
      console.log('✅ Login successful with user data:', userData);
    } catch (error) {
      console.error('Error storing auth token:', error);
      throw error;
    }
  };

  // Remove token and clear authenticated state
  const logout = async () => {
    try {
      console.log('🚪 Starting logout process...');
      
      // Try to call backend logout endpoint to invalidate refresh token
      try {
        const logoutResponse = await authService.logout();
        console.log('✅ Backend logout successful:', logoutResponse);
      } catch (backendError) {
        // Log error but don't prevent logout - we still want to clear local storage
        console.warn('⚠️ Backend logout failed, continuing with local logout:', backendError);
      }
      
      // Clear local storage regardless of backend response
      await Promise.all([
        SecureStore.deleteItemAsync(TOKEN_KEY),
        SecureStore.deleteItemAsync(REFRESH_TOKEN_KEY),
        SecureStore.deleteItemAsync(USER_DATA_KEY)
      ]);
      
      // Update state
      setIsAuthenticated(false);
      setUser(null);
      setTokenExpiryWarning(false);
      
      console.log('✅ Local logout completed');
      
      // Navigate to login screen
      router.replace('/(auth)/login');
    } catch (error) {
      console.error('❌ Error during logout:', error);
      
      // Even if there's an error, try to clear state and redirect for security
      setIsAuthenticated(false);
      setUser(null);
      setTokenExpiryWarning(false);
      router.replace('/(auth)/login');
      throw error;
    }
  };

  // Get the current token
  const getToken = async () => {
    try {
      console.log('🔍 [AUTH] Getting token from SecureStore...');
      const token = await SecureStore.getItemAsync(TOKEN_KEY);
      console.log('🔍 [AUTH] Token retrieved:', token ? `Length: ${token.length}` : 'null');
      
      if (!token) {
        console.error('❌ [AUTH] No token found in SecureStore');
        console.error('❌ [AUTH] Current auth state:', { isAuthenticated, isLoading, hasUser: !!user });
        
        // If we're marked as authenticated but have no token, force logout
        if (isAuthenticated) {
          console.log('🚨 [AUTH] Auth state inconsistency detected - forcing logout');
          await logout();
        }
        
        return null;
      }

      // Check token expiration and handle proactively
      const { isExpired, timeUntilExpiry, shouldWarn } = checkTokenExpiration(token);
      const shouldProactiveRefresh = timeUntilExpiry <= PROACTIVE_REFRESH_THRESHOLD && timeUntilExpiry > 0;

      console.log('🕐 [AUTH] Token expiration check:', {
        isExpired,
        timeUntilExpiry,
        shouldWarn,
        shouldProactiveRefresh,
        minutesUntilExpiry: Math.floor(timeUntilExpiry / 60)
      });

      // Set warning state if token is expiring soon
      setTokenExpiryWarning(shouldWarn);

      if (isExpired) {
        console.log('⏰ [AUTH] Token is expired, attempting refresh...');
        const refreshSuccess = await refreshTokenWithRetry();

        if (refreshSuccess) {
          // Get the new token after successful refresh
          const newToken = await SecureStore.getItemAsync(TOKEN_KEY);
          return newToken;
        } else {
          console.log('🚨 [AUTH] Token refresh failed - returning expired token, API will handle');
          // Return the expired token - let the API client handle the 401 and retry
          return token;
        }
      }

      // If token is expiring soon but not expired, try to refresh proactively
      if (shouldProactiveRefresh || shouldWarn) {
        console.log('⚠️ [AUTH] Token expiring soon, attempting proactive refresh...');
        // Don't block the current request, refresh in background
        refreshTokenWithRetry().catch(error => {
          console.error('❌ [AUTH] Background token refresh failed:', error);
        });
      }
      
      return token;
    } catch (error) {
      console.error('❌ [AUTH] Error getting auth token:', error);
      return null;
    }
  };

  // Get the current refresh token
  const getRefreshToken = async () => {
    try {
      return await SecureStore.getItemAsync(REFRESH_TOKEN_KEY);
    } catch (error) {
      console.error('Error getting refresh token:', error);
      return null;
    }
  };

  // Refresh the authentication token
  const refreshToken = async (): Promise<boolean> => {
    try {
      console.log('🔄 Starting token refresh...');
      
      const currentRefreshToken = await getRefreshToken();
      if (!currentRefreshToken) {
        console.error('❌ No refresh token available');
        // Force logout if no refresh token
        if (isAuthenticated) {
          console.log('🚨 [AUTH] No refresh token but user marked as authenticated - forcing logout');
          await logout();
        }
        return false;
      }

      console.log('📡 Calling refresh token API...');
      const response = await authService.refreshToken(currentRefreshToken);
      
      if (response.error) {
        console.error('❌ Refresh token failed:', response.error);
        console.log('🚨 [AUTH] Refresh token expired - forcing logout');
        // If refresh fails, logout user
        await logout();
        return false;
      }

      if (response.data?.token) {
        console.log('✅ Token refreshed successfully');
        
        // Decode new JWT to get updated user information
        const decoded = decodeJWT(response.data.token);
        
        if (decoded) {
          const userData: UserData = {
            userid: decoded?.userid || decoded?.sub || decoded?.nameid || decoded?.id || decoded?.user_id || '',
            email: decoded?.email || '',
            firstname: decoded?.firstname || decoded?.given_name || '',
            lastname: decoded?.lastname || decoded?.family_name || '',
            role: decoded?.role || 'user',
            fullName: decoded?.fullName || ((decoded?.firstname || decoded?.given_name || '') + ' ' + (decoded?.lastname || decoded?.family_name || '')),
          };

          // Update stored token and user data
          await SecureStore.setItemAsync(TOKEN_KEY, response.data.token);
          await SecureStore.setItemAsync(USER_DATA_KEY, JSON.stringify(userData));
          setUser(userData);
          
          console.log('✅ Token and user data updated');
          return true;
        } else {
          console.error('❌ Failed to decode new JWT token');
          return false;
        }
      } else {
        console.error('❌ No token in refresh response');
        return false;
      }
    } catch (error) {
      console.error('❌ Error refreshing token:', error);
      // If refresh fails, logout user
      await logout();
      return false;
    }
  };

  // Refresh token silently without showing error messages for startup cleanup
  const refreshTokenSilently = async (): Promise<boolean> => {
    try {
      const currentRefreshToken = await getRefreshToken();
      if (!currentRefreshToken) {
        return false;
      }

      const response = await authService.refreshToken(currentRefreshToken);
      
      if (response.error) {
        return false;
      }

      if (response.data?.token) {
        const decoded = decodeJWT(response.data.token);
        
        if (decoded) {
          const userData: UserData = {
            userid: decoded?.userid || decoded?.sub || decoded?.nameid || decoded?.id || decoded?.user_id || '',
            email: decoded?.email || '',
            firstname: decoded?.firstname || decoded?.given_name || '',
            lastname: decoded?.lastname || decoded?.family_name || '',
            role: decoded?.role || 'user',
            fullName: decoded?.fullName || ((decoded?.firstname || decoded?.given_name || '') + ' ' + (decoded?.lastname || decoded?.family_name || '')),
          };

          if (!userData.userid) {
            return false;
          }

          await SecureStore.setItemAsync(TOKEN_KEY, response.data.token);
          await SecureStore.setItemAsync(USER_DATA_KEY, JSON.stringify(userData));
          setUser(userData);
          setIsAuthenticated(true);
          
          return true;
        }
      }
      return false;
    } catch (error) {
      return false;
    }
  };

  // Clear auth data without logout redirect (for startup cleanup)
  const clearAuthData = async () => {
    try {
      await SecureStore.deleteItemAsync(TOKEN_KEY);
      await SecureStore.deleteItemAsync(REFRESH_TOKEN_KEY);
      await SecureStore.deleteItemAsync(USER_DATA_KEY);
      
      setIsAuthenticated(false);
      setUser(null);
    } catch (error) {
      console.error('Error clearing auth data:', error);
    }
  };

  // Validate the current token
  const validateToken = async (): Promise<boolean> => {
    try {
      console.log('🔍 Validating current token...');
      
      const response = await authService.validateToken();
      
      if (response.error) {
        console.error('❌ Token validation failed:', response.error);
        return false;
      }

      console.log('✅ Token is valid');
      return true;
    } catch (error) {
      console.error('❌ Error validating token:', error);
      return false;
    }
  };

  return (
    <AuthContext.Provider
      value={{
        isAuthenticated,
        isLoading,
        user,
        tokenExpiryWarning,
        login,
        logout,
        getToken,
        getRefreshToken,
        refreshToken,
        validateToken,
        refreshTokenWithRetry,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

// Hook for using the auth context
export function useAuth() {
  return useContext(AuthContext);
}

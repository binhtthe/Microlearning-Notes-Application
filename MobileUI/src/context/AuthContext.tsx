import React, { createContext, useState, useContext, useEffect } from 'react';
import { router } from 'expo-router';
import * as SecureStore from 'expo-secure-store';
import { authService } from '../services/api/authService';

// Define user data structure to match backend JWT
interface UserData {
  userid: string;
  email: string;
  firstname: string;
  lastname: string;
  role: string;
}

// Define the shape of the auth context
interface AuthContextType {
  isAuthenticated: boolean;
  isLoading: boolean;
  user: UserData | null;
  login: (token: string, refreshToken: string, role: string) => Promise<void>;
  logout: () => Promise<void>;
  getToken: () => Promise<string | null>;
  getRefreshToken: () => Promise<string | null>;
  refreshToken: () => Promise<boolean>;
  validateToken: () => Promise<boolean>;
}

// Create the auth context
const AuthContext = createContext<AuthContextType>({
  isAuthenticated: false,
  isLoading: true,
  user: null,
  login: async () => {},
  logout: async () => {},
  getToken: async () => null,
  getRefreshToken: async () => null,
  refreshToken: async () => false,
  validateToken: async () => false,
});

// Storage keys
const TOKEN_KEY = 'notesprint_auth_token';
const REFRESH_TOKEN_KEY = 'notesprint_refresh_token';
const USER_DATA_KEY = 'notesprint_user_data';

// Auth provider component
export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [user, setUser] = useState<UserData | null>(null);

  // Check for existing token on mount
  useEffect(() => {
    const checkAuth = async () => {
      try {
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
          
          // Check if token is expired
          if (decoded && decoded.exp) {
            const currentTime = Math.floor(Date.now() / 1000);
            const isExpired = decoded.exp < currentTime;
            
            console.log('🕐 [AUTH] Token expiration check:', {
              currentTime,
              expiresAt: decoded.exp,
              isExpired,
              timeUntilExpiry: decoded.exp - currentTime
            });
            
            if (isExpired) {
              console.log('⏰ [AUTH] Token is expired, attempting refresh...');
              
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
          }
          
          if (decoded) {
            // Debug: Log all available claims in the JWT
            console.log('🔍 All JWT claims available:', Object.keys(decoded));
            console.log('🔍 JWT claim values:', {
              userid: decoded?.userid,
              sub: decoded?.sub,
              email: decoded?.email,
              firstname: decoded?.firstname,
              lastname: decoded?.lastname,
              role: decoded?.role
            });
            
            const userData: UserData = {
              userid: decoded?.userid || decoded?.sub || decoded?.email || '',
              email: decoded?.email || '',
              firstname: decoded?.firstname || decoded?.given_name || '',
              lastname: decoded?.lastname || decoded?.family_name || '',
              role: decoded?.role || 'user'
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
          router.replace('/(auth)/login');
        }
      } catch (error) {
        console.error('Error checking authentication:', error);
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
        lastname: decoded?.lastname,
        role: decoded?.role
      });
      
      const userData: UserData = {
        userid: decoded?.userid || decoded?.sub || decoded?.email || '',
        email: decoded?.email || '',
        firstname: decoded?.firstname || decoded?.given_name || '',
        lastname: decoded?.lastname || decoded?.family_name || '',
        role: decoded?.role || role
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
      await SecureStore.deleteItemAsync(TOKEN_KEY);
      await SecureStore.deleteItemAsync(REFRESH_TOKEN_KEY);
      await SecureStore.deleteItemAsync(USER_DATA_KEY);
      
      // Update state
      setIsAuthenticated(false);
      setUser(null);
      
      console.log('✅ Local logout completed');
      
      // Navigate to login screen
      router.replace('/(auth)/login');
    } catch (error) {
      console.error('❌ Error during logout:', error);
      
      // Even if there's an error, try to clear state and redirect for security
      setIsAuthenticated(false);
      setUser(null);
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
            role: decoded?.role || 'user'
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
            role: decoded?.role || 'user'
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
        login,
        logout,
        getToken,
        getRefreshToken,
        refreshToken,
        validateToken,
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

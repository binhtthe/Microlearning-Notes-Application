import React, { createContext, useState, useContext, useEffect } from 'react';
import { router } from 'expo-router';
import * as SecureStore from 'expo-secure-store';
import { authService } from '../api/authService';

// Define user data structure to match backend
interface UserData {
  role: string;
  // Add other user fields as needed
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
        const userData = await SecureStore.getItemAsync(USER_DATA_KEY);
        const isLoggedIn = !!token;

        setIsAuthenticated(isLoggedIn);

        if (isLoggedIn && userData) {
          setUser(JSON.parse(userData));
        }

        // Force redirect to login when not authenticated
        if (!isLoggedIn) {
          router.replace('/auth/login');
        }
      } catch (error) {
        console.error('Error checking authentication:', error);
        setIsAuthenticated(false);
        setUser(null);
        // On error, redirect to login for safety
        router.replace('/auth/login');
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
        router.replace('/auth/login');
      }
    }
  }, [isLoading, isAuthenticated]);

  // Store token and set authenticated state
  const login = async (token: string, refreshToken: string, role: string) => {
    try {
      const userData: UserData = { role };

      await SecureStore.setItemAsync(TOKEN_KEY, token);
      await SecureStore.setItemAsync(REFRESH_TOKEN_KEY, refreshToken);
      await SecureStore.setItemAsync(USER_DATA_KEY, JSON.stringify(userData));

      setIsAuthenticated(true);
      setUser(userData);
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
      router.replace('/auth/login');
    } catch (error) {
      console.error('❌ Error during logout:', error);
      
      // Even if there's an error, try to clear state and redirect for security
      setIsAuthenticated(false);
      setUser(null);
      router.replace('/auth/login');
      throw error;
    }
  };

  // Get the current token
  const getToken = async () => {
    try {
      return await SecureStore.getItemAsync(TOKEN_KEY);
    } catch (error) {
      console.error('Error getting auth token:', error);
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

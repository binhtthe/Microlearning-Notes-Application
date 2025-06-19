/**
 * Storage Utilities
 * Common storage functions for AsyncStorage and SecureStore
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';

export const storage = {
  /**
   * AsyncStorage utilities for non-sensitive data
   */
  async: {
    /**
     * Store data in AsyncStorage
     */
    setItem: async (key: string, value: any): Promise<void> => {
      try {
        const jsonValue = JSON.stringify(value);
        await AsyncStorage.setItem(key, jsonValue);
      } catch (error) {
        console.error('Error storing data:', error);
        throw error;
      }
    },

    /**
     * Get data from AsyncStorage
     */
    getItem: async <T>(key: string): Promise<T | null> => {
      try {
        const jsonValue = await AsyncStorage.getItem(key);
        return jsonValue != null ? JSON.parse(jsonValue) : null;
      } catch (error) {
        console.error('Error retrieving data:', error);
        return null;
      }
    },

    /**
     * Remove data from AsyncStorage
     */
    removeItem: async (key: string): Promise<void> => {
      try {
        await AsyncStorage.removeItem(key);
      } catch (error) {
        console.error('Error removing data:', error);
        throw error;
      }
    },

    /**
     * Clear all AsyncStorage data
     */
    clear: async (): Promise<void> => {
      try {
        await AsyncStorage.clear();
      } catch (error) {
        console.error('Error clearing storage:', error);
        throw error;
      }
    }
  },

  /**
   * SecureStore utilities for sensitive data
   */
  secure: {
    /**
     * Store sensitive data in SecureStore
     */
    setItem: async (key: string, value: string): Promise<void> => {
      try {
        await SecureStore.setItemAsync(key, value);
      } catch (error) {
        console.error('Error storing secure data:', error);
        throw error;
      }
    },

    /**
     * Get sensitive data from SecureStore
     */
    getItem: async (key: string): Promise<string | null> => {
      try {
        return await SecureStore.getItemAsync(key);
      } catch (error) {
        console.error('Error retrieving secure data:', error);
        return null;
      }
    },

    /**
     * Remove sensitive data from SecureStore
     */
    removeItem: async (key: string): Promise<void> => {
      try {
        await SecureStore.deleteItemAsync(key);
      } catch (error) {
        console.error('Error removing secure data:', error);
        throw error;
      }
    }
  }
};

/**
 * Storage keys constants
 */
export const STORAGE_KEYS = {
  // User preferences
  USER_PREFERENCES: 'user_preferences',
  THEME_PREFERENCE: 'theme_preference',
  LANGUAGE_PREFERENCE: 'language_preference',
  
  // App state
  LAST_SYNC_TIME: 'last_sync_time',
  OFFLINE_NOTES: 'offline_notes',
  DRAFT_NOTES: 'draft_notes',
  
  // Secure keys
  AUTH_TOKEN: 'auth_token',
  REFRESH_TOKEN: 'refresh_token',
  USER_CREDENTIALS: 'user_credentials'
};

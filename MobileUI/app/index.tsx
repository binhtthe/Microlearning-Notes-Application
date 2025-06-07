import React, { useEffect } from 'react';
import { View, ActivityIndicator } from 'react-native';
import { router } from 'expo-router';
import { useAuth } from '@/src/context/AuthContext';
import { useThemeColor } from '@/src/hooks/useThemeColor';

// This is the root index file that will be loaded first when the app starts
// It checks authentication status and redirects accordingly
export default function Index() {
  const { isAuthenticated, isLoading } = useAuth();
  const backgroundColor = useThemeColor({}, 'background');

  useEffect(() => {
    if (!isLoading) {
      if (isAuthenticated) {
        // User is logged in, redirect to main app
        router.replace('/(tabs)');
      } else {
        // User is not logged in, redirect to login
        router.replace('/(auth)/login');
      }
    }
  }, [isLoading, isAuthenticated]);

  // Show loading spinner while checking auth state
  return (
    <View style={{ 
      flex: 1, 
      justifyContent: 'center', 
      alignItems: 'center', 
      backgroundColor 
    }}>
      <ActivityIndicator size="large" />
    </View>
  );
}

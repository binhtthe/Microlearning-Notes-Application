import { DarkTheme, DefaultTheme, ThemeProvider } from '@react-navigation/native';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import 'react-native-reanimated';

import { useColorScheme } from '@/src/hooks';
import { AuthProvider } from '@/src/context/AuthContext';
import { ToastProvider } from '@/src/contexts/ToastContext';
import { LanguageProvider } from '@/src/contexts/LanguageContext';

// Import error suppression utility - this must be imported as early as possible
import '@/src/utils/errorSuppression';

// Navigation with feature-based route groups
function RootLayoutNav() {
  return (
    <Stack initialRouteName="index">
      {/* Root index redirects to login */}
      <Stack.Screen name="index" options={{ headerShown: false }} />

      {/* Authentication screens */}
      <Stack.Screen name="(auth)" options={{ headerShown: false }} />

      {/* Main app screens */}
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />

      {/* Feature-specific screens */}
      <Stack.Screen name="notes" options={{ headerShown: false }} />
      <Stack.Screen name="atoms" options={{ headerShown: false }} />
      <Stack.Screen name="review" options={{ headerShown: false }} />
      <Stack.Screen name="unifiedReview" options={{ headerShown: false }} />
      <Stack.Screen name="profile" options={{ headerShown: false }} />
      <Stack.Screen name="payment" options={{ headerShown: false }} />

      {/* Modal screens */}
      <Stack.Screen name="(modals)" options={{ presentation: 'modal', headerShown: false }} />

      <Stack.Screen name="+not-found" />
    </Stack>
  );
}

export default function RootLayout() {
  const colorScheme = useColorScheme();
  const [loaded] = useFonts({
    SpaceMono: require('../assets/fonts/SpaceMono-Regular.ttf'),
  });

  if (!loaded) {
    // Async font loading only occurs in development.
    return null;
  }

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <LanguageProvider>
        <ThemeProvider value={colorScheme === 'dark' ? DarkTheme : DefaultTheme}>
          <AuthProvider>
            <ToastProvider>
              <RootLayoutNav />
            </ToastProvider>
          </AuthProvider>
          <StatusBar style="auto" />
        </ThemeProvider>
      </LanguageProvider>
    </GestureHandlerRootView>
  );
}

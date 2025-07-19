import React from 'react';
import { View, Text, SafeAreaView } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import EnhancedReviewIntro from '@/src/components/review/intro/EnhancedReviewIntro';

export default function ReviewScreen() {
  const insets = useSafeAreaInsets();

  console.log('ReviewScreen is rendering');

  try {
    return (
      <SafeAreaView style={{ flex: 1 }}>
        <EnhancedReviewIntro />
      </SafeAreaView>
    );
  } catch (error) {
    console.error('Error rendering ReviewScreen:', error);
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
        <Text>Error loading Review Screen</Text>
      </View>
    );
  }
}
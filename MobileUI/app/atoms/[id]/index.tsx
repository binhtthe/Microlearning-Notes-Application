import React from 'react';
import { View, Text } from 'react-native';
import { useLocalSearchParams } from 'expo-router';

export default function AtomDetailScreen() {
  const { id } = useLocalSearchParams();

  return (
    <View style={{ flex: 1, padding: 16 }}>
      <Text>Atom Detail Screen - ID: {id}</Text>
    </View>
  );
} 
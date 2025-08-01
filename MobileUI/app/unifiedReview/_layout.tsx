import React from 'react';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';

export default function ReviewLayout() {
  return (
    <>
      <StatusBar style="auto" />
      <Stack
        screenOptions={{
          headerShown: false,
          headerTitleStyle: {
            fontWeight: 'bold',
          },
        }}
      >
        <Stack.Screen
          name="session"
          options={{
            title: 'Review Session',
            presentation: 'fullScreenModal',
            headerShown: true,
          }}
        />
        <Stack.Screen
          name="results"
          options={{
            title: 'Review Results',
            headerShown: true,
          }}
        />
        <Stack.Screen
          name="review-intro"
          options={{
            headerShown: false,
          }}
        />
      </Stack>
    </>
  );
}

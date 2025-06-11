import React from 'react';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';

export default function ReviewLayout() {
  return (
    <>
      <StatusBar style="auto" />
      <Stack
        screenOptions={{
          headerShown: true,
          headerBackTitleVisible: false,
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
          }}
        />
        <Stack.Screen 
          name="results" 
          options={{
            title: 'Review Results',
          }}
        />
      </Stack>
    </>
  );
}

import React from 'react';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
//test
export default function AtomsLayout() {
  return (
    <>
      <StatusBar style="auto" />
      <Stack
        screenOptions={{
          headerShown: false,
        }}
      >
        <Stack.Screen
          name="create"
          options={{
            headerShown: false,
            presentation: 'modal',
          }}
        />
      </Stack>
    </>
  );
}

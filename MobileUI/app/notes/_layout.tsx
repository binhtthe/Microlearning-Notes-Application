import React from 'react';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';

export default function NotesLayout() {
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
          name="create" 
          options={{
            title: 'Create Note',
            presentation: 'modal',
          }}
        />
        <Stack.Screen 
          name="[noteId]" 
          options={{
            title: 'Note Details',
          }}
        />
        <Stack.Screen 
          name="edit/[noteId]" 
          options={{
            title: 'Edit Note',
            presentation: 'modal',
          }}
        />
      </Stack>
    </>
  );
}

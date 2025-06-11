import React from 'react';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';

export default function ProfileLayout() {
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
          name="settings" 
          options={{
            title: 'Settings',
          }}
        />
        <Stack.Screen 
          name="subscription" 
          options={{
            title: 'Subscription',
          }}
        />
        <Stack.Screen 
          name="details" 
          options={{
            title: 'Profile Details',
            headerShown: false,
          }}
        />
        <Stack.Screen 
          name="edit" 
          options={{
            title: 'Edit Profile',
            headerShown: false,
          }}
        />
      </Stack>
    </>
  );
}

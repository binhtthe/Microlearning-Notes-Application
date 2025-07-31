/**
 * Payment Layout
 * 
 * Layout for payment-related screens including history and subscriptions.
 */

import { Stack } from 'expo-router';

export default function PaymentLayout() {
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        animation: 'slide_from_right',
      }}
    >
      <Stack.Screen
        name="index"
        options={{
          headerShown: false,
          title: 'Payment & Billing',
        }}
      />
      <Stack.Screen
        name="history"
        options={{
          headerShown: false,
          title: 'Payment History',
        }}
      />
      <Stack.Screen
        name="subscriptions"
        options={{
          headerShown: false,
          title: 'Subscriptions',
        }}
      />
    </Stack>
  );
}

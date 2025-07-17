import { loadStripe } from '@stripe/stripe-js';

// Publishable key từ Stripe dashboard của bạn
const stripePromise = loadStripe(process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY || 'pk_test_51Rkht6EEYxmGNZD19tEjPyGTsVYs689zAv6CFqE8i7lz4C5sdjqFASDdKciOSVAdNrEaNTK5J8Xj9NOCTFDJJpGl00Bc2I2vcp');

export { stripePromise };

export const stripeConfig = {
  publishableKey: 'pk_test_51Rkht6EEYxmGNZD19tEjPyGTsVYs689zAv6CfqE8i71z4C5sdjqFASDdKciOSVAdNrEaNTK5J8Xj9N0CTFDJJpG100Bc2I2vcp',
  apiVersion: '2023-10-16' as const,
};
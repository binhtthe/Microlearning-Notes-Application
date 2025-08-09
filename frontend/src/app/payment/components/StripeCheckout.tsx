'use client';

import React, { useState, useEffect, useRef } from 'react';
import { loadStripe } from '@stripe/stripe-js';
import {
  Elements,
  CardElement,
  useStripe,
  useElements
} from '@stripe/react-stripe-js';
import { Button } from './ui/Button';
import { Card } from './ui/Card';
import { PaymentAPI } from '../lib/payment-api';
import { CreateStripePaymentRequest, User } from '../types/payment';

const stripePromise = loadStripe(process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY || 'pk_test_51Rkht6EEYxmGNZD19tEjPyGTsVYs689zAv6CFqE8i7lz4C5sdjqFASDdKciOSVAdNrEaNTK5J8Xj9NOCTFDJJpGl00Bc2I2vcp');

interface CheckoutFormProps {
  amount: number;
  subscriptionType: string;
  billingCycle: number;
  user: User;
  onSuccess: (transactionId: string) => void;
  onError: (error: string) => void;
  disabled?: boolean;
}

const CheckoutForm: React.FC<CheckoutFormProps> = ({
  amount,
  subscriptionType,
  billingCycle,
  user,
  onSuccess,
  onError,
  disabled = false
}) => {
  const stripe = useStripe();
  const elements = useElements();
  const [loading, setLoading] = useState(false);
  const [clientSecret, setClientSecret] = useState<string>('');
  const [transactionId, setTransactionId] = useState<string>('');
  const [paymentProcessed, setPaymentProcessed] = useState(false);
  const [paymentIntentCreated, setPaymentIntentCreated] = useState(false);
  const processedRef = useRef(false);
  const creatingPaymentRef = useRef(false);

  // Debug logging only in development
  useEffect(() => {
    if (process.env.NODE_ENV === 'development') {
      console.log('🔍 Debug Stripe key:');
      console.log('From env:', process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY);
      console.log('Length:', process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY?.length);
      console.log('Starts with pk_test:', process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY?.startsWith('pk_test'));
    }
  }, []);

  // Create payment intent with proper cleanup and duplicate prevention
  useEffect(() => {
    // Don't create payment intent if disabled, already created, or already creating
    if (disabled || paymentIntentCreated || creatingPaymentRef.current || clientSecret) {
      return;
    }

    let isCancelled = false;
    creatingPaymentRef.current = true;

    const createPaymentIntent = async () => {
      try {
        if (process.env.NODE_ENV === 'development') {
          console.log('🔄 Creating payment intent...');
        }

        const request: CreateStripePaymentRequest = {
          userId: user.userid || user.sub,
          amount: amount,
          subscriptionType: subscriptionType,
          billingCycle: billingCycle
        };

        const response = await PaymentAPI.createPayment(request);
        
        if (!isCancelled && response.success && response.clientSecret) {
          setClientSecret(response.clientSecret);
          setTransactionId(response.transactionId);
          setPaymentIntentCreated(true);
          
          if (process.env.NODE_ENV === 'development') {
            console.log('✅ Payment intent created:', response.transactionId);
          }
        } else if (!isCancelled) {
          onError(response.message || 'Failed to create payment intent');
        }
      } catch (error) {
        if (!isCancelled) {
          onError(error instanceof Error ? error.message : 'Failed to create payment intent');
        }
      } finally {
        if (!isCancelled) {
          creatingPaymentRef.current = false;
        }
      }
    };

    createPaymentIntent();
    
    return () => {
      isCancelled = true;
      creatingPaymentRef.current = false;
    };
  }, [amount, subscriptionType, billingCycle, user.userid, user.sub, onError, disabled, paymentIntentCreated, clientSecret]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      processedRef.current = false;
      setPaymentProcessed(false);
      creatingPaymentRef.current = false;
    };
  }, []);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();

    // Prevent double submission
    if (disabled || loading || paymentProcessed || processedRef.current) {
      if (process.env.NODE_ENV === 'development') {
        console.log('⚠️ Payment already processed or disabled, ignoring submission');
      }
      return;
    }

    if (!stripe || !elements || !clientSecret) {
      if (process.env.NODE_ENV === 'development') {
        console.log('⚠️ Stripe not ready or no client secret');
      }
      return;
    }

    // Mark as processing
    processedRef.current = true;
    setLoading(true);
    setPaymentProcessed(true);

    if (process.env.NODE_ENV === 'development') {
      console.log('🔄 Processing payment...');
    }

    const card = elements.getElement(CardElement);
    if (!card) {
      setLoading(false);
      setPaymentProcessed(false);
      processedRef.current = false;
      return;
    }

    try {
      // Confirm payment with Stripe
      const { error, paymentIntent } = await stripe.confirmCardPayment(clientSecret, {
        payment_method: {
          card: card,
          billing_details: {
            name: `${user.firstname} ${user.lastname}`,
            email: user.email,
          },
        },
      });

      if (error) {
        if (process.env.NODE_ENV === 'development') {
          console.log('❌ Payment failed:', error.message);
        }
        onError(error.message || 'Payment failed');
        setLoading(false);
        setPaymentProcessed(false);
        processedRef.current = false;
      } else if (paymentIntent && paymentIntent.status === 'succeeded') {
        if (process.env.NODE_ENV === 'development') {
          console.log('✅ Payment succeeded, confirming with backend...');
        }
        
        // Confirm with backend
        try {
          await PaymentAPI.confirmPayment({
            paymentIntentId: paymentIntent.id,
            transactionId: transactionId
          });
          
          if (process.env.NODE_ENV === 'development') {
            console.log('✅ Payment confirmed with backend');
          }
           window.dispatchEvent(new CustomEvent('paymentSuccess', {
            detail: { transactionId }
          }));
          
          onSuccess(transactionId);
          // Don't reset paymentProcessed here to prevent double success calls
        } catch (confirmError) {
          if (process.env.NODE_ENV === 'development') {
            console.log('❌ Backend confirmation failed:', confirmError);
          }
          onError(confirmError instanceof Error ? confirmError.message : 'Failed to confirm payment');
          setLoading(false);
          setPaymentProcessed(false);
          processedRef.current = false;
        }
      }
    } catch (submitError) {
      if (process.env.NODE_ENV === 'development') {
        console.log('❌ Payment submission failed:', submitError);
      }
      onError(submitError instanceof Error ? submitError.message : 'Payment submission failed');
      setLoading(false);
      setPaymentProcessed(false);
      processedRef.current = false;
    }
  };

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
    }).format(amount);
  };

  return (
    <Card className="max-w-md mx-auto">
      <div className="mb-6">
        <h3 className="text-lg font-semibold text-gray-900 mb-2">
          Complete your payment
        </h3>
        <div className="text-sm text-gray-600">
          <div className="flex justify-between">
            <span>Service:</span>
            <span className="font-medium">{subscriptionType}</span>
          </div>
          <div className="flex justify-between">
            <span>Billing:</span>
            <span className="font-medium">{billingCycle === 1 ? 'Monthly' : 'Yearly'}</span>
          </div>
          <div className="flex justify-between text-lg font-semibold text-gray-900 mt-2 pt-2 border-t">
            <span>Total:</span>
            <span>{formatCurrency(amount)}</span>
          </div>
        </div>
      </div>

      {/* Show disabled state */}
      {disabled ? (
        <div className="text-center py-8">
          <div className="bg-gray-50 rounded-lg p-6 border-2 border-dashed border-gray-300">
            <svg className="mx-auto h-12 w-12 text-gray-400 mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
            </svg>
            <p className="text-gray-600 font-medium">Payment form is disabled</p>
            <p className="text-sm text-gray-500 mt-1">Please complete the required steps first</p>
          </div>
        </div>
      ) : !clientSecret ? (
        <div className="text-center py-8">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Preparing payment...</p>
        </div>
      ) : (
        <form onSubmit={handleSubmit}>
          <div className="mb-4">
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Card details
            </label>
            <div className={`border border-gray-300 rounded-lg p-3 ${
              paymentProcessed ? 'bg-gray-50' : 'bg-white'
            }`}>
              <CardElement
                options={{
                  disabled: paymentProcessed,
                  style: {
                    base: {
                      fontSize: '16px',
                      color: paymentProcessed ? '#9CA3AF' : '#424770',
                      '::placeholder': {
                        color: '#aab7c4',
                      },
                    },
                  },
                }}
              />
            </div>
          </div>

          <Button
            type="submit"
            disabled={!stripe || loading || !clientSecret || paymentProcessed}
            loading={loading}
            className="w-full"
          >
            {loading ? 'Processing...' : 
             paymentProcessed ? 'Payment Processed' : 
             `Pay ${formatCurrency(amount)}`}
          </Button>
        </form>
      )}

      <div className="mt-4 text-xs text-gray-500 text-center">
        <div className="flex items-center justify-center space-x-2">
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
          </svg>
          <span>Secured by Stripe</span>
        </div>
        <p className="mt-1">Your payment information is encrypted and secure</p>
      </div>
    </Card>
  );
};

interface StripeCheckoutProps {
  amount: number;
  subscriptionType: string;
  billingCycle: number;
  user: User;
  onSuccess: (transactionId: string) => void;
  onError: (error: string) => void;
  disabled?: boolean;
}

export const StripeCheckout: React.FC<StripeCheckoutProps> = (props) => {
  return (
    <Elements stripe={stripePromise}>
      <CheckoutForm {...props} />
    </Elements>
  );
};
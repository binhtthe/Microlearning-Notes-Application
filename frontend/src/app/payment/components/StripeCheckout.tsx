'use client';

import React, { useState, useRef } from 'react';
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

const stripePromise = loadStripe(
  'pk_test_51Rkht6EEYxmGNZD19tEjPyGTsVYs689zAv6CFqE8i7lz4C5sdjqFASDdKciOSVAdNrEaNTK5J8Xj9NOCTFDJJpGl00Bc2I2vcp'
);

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
  const [clientSecret, setClientSecret] = useState('');
  const [transactionId, setTransactionId] = useState('');
  const [paymentProcessed, setPaymentProcessed] = useState(false);
  const [intentReady, setIntentReady] = useState(false);
  const processedRef = useRef(false);

  const formatCurrency = (amount: number) =>
    new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
    }).format(amount);

  const createPaymentIntent = async () => {
    try {
      const request: CreateStripePaymentRequest = {
        userId: user.userid || user.sub,
        amount,
        subscriptionType,
        billingCycle,
      };

      const response = await PaymentAPI.createPayment(request);

      if (response.success && response.clientSecret) {
        setClientSecret(response.clientSecret);
        setTransactionId(response.transactionId);
        setIntentReady(true);
      } else {
        onError(response.message || 'Failed to create payment intent');
        throw new Error('Create payment intent failed');
      }
    } catch (error) {
      onError(error instanceof Error ? error.message : 'Failed to create payment intent');
      throw error;
    }
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();

    if (disabled || loading || paymentProcessed || processedRef.current) return;
    if (!stripe || !elements) return;

    setLoading(true);
    processedRef.current = true;
    setPaymentProcessed(true);

    try {
      if (!intentReady) {
        await createPaymentIntent();
      }

      if (!clientSecret) {
        throw new Error('Client secret not available');
      }

      const card = elements.getElement(CardElement);
      if (!card) throw new Error('Card element not found');

      const { error, paymentIntent } = await stripe.confirmCardPayment(clientSecret, {
        payment_method: {
          card,
          billing_details: {
            name: `${user.firstname} ${user.lastname}`,
            email: user.email,
          },
        },
      });

      if (error || !paymentIntent || paymentIntent.status !== 'succeeded') {
        throw new Error(error?.message || 'Payment failed');
      }

      await PaymentAPI.confirmPayment({
        paymentIntentId: paymentIntent.id,
        transactionId,
      });

      onSuccess(transactionId);
    } catch (submitError) {
      onError(
        submitError instanceof Error
          ? submitError.message
          : 'Payment submission failed'
      );
      setPaymentProcessed(false);
      processedRef.current = false;
    } finally {
      setLoading(false);
    }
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
      ) : (
        <form onSubmit={handleSubmit}>
          <div className="mb-4">
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Card details
            </label>
            <div className={`border border-gray-300 rounded-lg p-3 ${paymentProcessed ? 'bg-gray-50' : 'bg-white'}`}>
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
            disabled={!stripe || loading || paymentProcessed}
            loading={loading}
            className="w-full"
          >
            {loading
              ? 'Processing...'
              : paymentProcessed
              ? 'Payment Processed'
              : `Pay ${formatCurrency(amount)}`}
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

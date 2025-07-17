// app/payment/success/page.tsx
'use client';

import React, { useEffect, useState, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { PaymentAPI } from '../lib/payment-api';
import { PaymentTransaction } from '../types/payment';
import { Button } from '../components/ui/Button';
import { CheckCircle, Calendar, CreditCard, Package, RefreshCw } from 'lucide-react';

function PaymentSuccessContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [transaction, setTransaction] = useState<PaymentTransaction | null>(null);
  const [loading, setLoading] = useState(true);

  // Helper functions
  const formatCurrency = (amount: number, currency: string = 'USD'): string => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: currency,
    }).format(amount);
  };

  const formatDate = (dateString: string): string => {
    return new Intl.DateTimeFormat('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(dateString));
  };

  const calculateExpiryDate = (completedAt: string, billingCycle: number): Date => {
    const completedDate = new Date(completedAt);
    if (billingCycle === 1) {
      // Monthly
      return new Date(completedDate.setMonth(completedDate.getMonth() + 1));
    } else {
      // Yearly
      return new Date(completedDate.setFullYear(completedDate.getFullYear() + 1));
    }
  };

  useEffect(() => {
    const fetchTransactionDetails = async () => {
      try {
        // ✅ LẤY TRANSACTIONID TỪ URL PARAMS (Đã được set trong processing page)
        const transactionId = searchParams.get('transactionId');
        if (!transactionId) {
          router.push('/payment');
          return;
        }

        const result = await PaymentAPI.getPaymentStatus(transactionId);
        setTransaction(result);
      } catch (error) {
        console.error('Error fetching transaction details:', error);
      } finally {
        setLoading(false);
      }
    };

    fetchTransactionDetails();
  }, [searchParams, router]);

  const getExpiryDate = () => {
    if (!transaction?.completedAt) return null;
    return calculateExpiryDate(transaction.completedAt, transaction.billingCycle);
  };

  const handleContinue = () => {
    router.push('/'); // Redirect to home page or dashboard
  };

  const handleViewSubscriptions = () => {
    router.push('/payment');
  };

  // const handleViewHistory = () => {
  //   router.push('/payment/history');
  // };

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-green-50 flex items-center justify-center p-4">
        <div className="bg-white rounded-2xl shadow-xl p-8 w-full max-w-md text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-green-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Loading transaction details...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-green-50">
      {/* Header */}
      <div className="bg-white shadow-sm border-b">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
         
        </div>
      </div>

      {/* Main Content */}
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        {/* Success Card */}
        <div className="bg-white rounded-2xl shadow-xl overflow-hidden">
          {/* Success Header */}
          <div className="bg-gradient-to-r from-green-500 to-emerald-600 p-8 text-white text-center">
            <div className="w-20 h-20 bg-white/20 rounded-full flex items-center justify-center mx-auto mb-4">
              <CheckCircle className="w-12 h-12 text-white" />
            </div>
            <h2 className="text-3xl font-bold mb-2">Payment Successful!</h2>
            <p className="text-green-100 text-lg">
              Your {transaction?.subscriptionType} plan is now active
            </p>
          </div>

          {/* Transaction Details */}
          <div className="p-8">
            <div className="grid md:grid-cols-1 gap-8 mb-8">
              <div>
                <h3 className="text-lg font-semibold text-gray-900 mb-6">Transaction Details</h3>
                <div className="space-y-4">
                  <div className="flex items-center justify-between py-3 border-b border-gray-100">
                    <div className="flex items-center gap-3">
                      <Package className="w-5 h-5 text-gray-500" />
                      <span className="text-gray-600">Plan</span>
                    </div>
                    <span className="font-semibold text-gray-900">
                      {transaction?.subscriptionType}
                    </span>
                  </div>
                  
                  <div className="flex items-center justify-between py-3 border-b border-gray-100">
                    <div className="flex items-center gap-3">
                      <CreditCard className="w-5 h-5 text-gray-500" />
                      <span className="text-gray-600">Amount Paid</span>
                    </div>
                    <span className="font-bold text-gray-900 text-xl">
                      {transaction ? formatCurrency(transaction.amount) : '$0.00'}
                    </span>
                  </div>
                  
                  <div className="flex items-center justify-between py-3 border-b border-gray-100">
                    <div className="flex items-center gap-3">
                      <RefreshCw className="w-5 h-5 text-gray-500" />
                      <span className="text-gray-600">Billing Cycle</span>
                    </div>
                    <span className="font-semibold text-gray-900">
                      {transaction?.billingCycle === 1 ? 'Monthly' : 'Yearly'}
                    </span>
                  </div>
                  
                  <div className="flex items-center justify-between py-3 border-b border-gray-100">
                    <div className="flex items-center gap-3">
                      <Calendar className="w-5 h-5 text-gray-500" />
                      <span className="text-gray-600">Valid Until</span>
                    </div>
                    <span className="font-semibold text-gray-900">
                      {getExpiryDate() ? formatDate(getExpiryDate()!.toISOString()) : 'Calculating...'}
                    </span>
                  </div>

                 
                  
                </div>
              </div>
            </div>

            {/* Thank you message */}
            <div className="bg-gradient-to-r from-green-50 to-blue-50 border border-green-200 rounded-lg p-6 mb-8">
              <div className="text-center">
                <h3 className="text-lg font-semibold text-gray-900 mb-2">🎉 Thank you for choosing Premium!</h3>
                <p className="text-gray-600">
                You&apos;re all set! We&apos;re excited to help you make the most of your premium experience.

                </p>
              </div>
            </div>

            {/* Action buttons */}
            <div className="flex flex-col sm:flex-row gap-4">
              <Button
                onClick={handleContinue}
                className="flex-1 bg-gradient-to-r from-blue-500 to-blue-600 text-white font-medium py-4 px-6 rounded-lg hover:from-blue-600 hover:to-blue-700 transition-all duration-200 shadow-sm hover:shadow-md"
              >
                Go to Dashboard
              </Button>
              <Button
                onClick={handleViewSubscriptions}
                className="flex-1 border border-gray-300 text-gray-700 font-medium py-4 px-6 rounded-lg hover:bg-gray-50 transition-all duration-200"
              >
                Manage Subscription
              </Button>
            </div>
          </div>
        </div>

        {/* Support Info */}
        <div className="mt-8 text-center text-sm text-gray-600">
          <p>
            Need help? Contact our support team at{' '}
            <a href="mailto:support@yourapp.com" className="text-green-600 hover:text-green-700 underline">
              support@yourapp.com
            </a>
          </p>
        </div>
      </div>
    </div>
  );
}

export default function PaymentSuccessPage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-green-50 flex items-center justify-center p-4">
        <div className="bg-white rounded-2xl shadow-xl p-8 w-full max-w-md text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-green-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Loading transaction details...</p>
        </div>
      </div>
    }>
      <PaymentSuccessContent />
    </Suspense>
  );
}
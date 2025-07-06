// app/payment/success/page.tsx
'use client';

import React, { useEffect, useState, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { PaymentAPI } from '../lib/payment-api';
import { PaymentTransaction } from '../types/payment';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';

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

  const handleViewHistory = () => {
    router.push('/payment/history');
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-green-50 to-green-100 flex items-center justify-center p-4">
        <Card className="w-full max-w-md text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-green-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Loading transaction details...</p>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-green-50 to-green-100 flex items-center justify-center p-4">
      <div className="w-full max-w-2xl">
        {/* Success Header */}
        <Card className="text-center mb-6">
          <div className="w-20 h-20 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-6">
            <svg className="w-10 h-10 text-green-600" fill="currentColor" viewBox="0 0 20 20">
              <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
            </svg>
          </div>
          
          <h1 className="text-3xl font-bold text-green-600 mb-2">
            Payment Successful! 🎉
          </h1>
          <p className="text-gray-600 mb-6">
            Welcome to {transaction?.subscriptionType}! Your subscription is now active.
          </p>

          {/* Transaction Details */}
          {transaction && (
            <div className="bg-green-50 border border-green-200 rounded-lg p-6 text-left">
              <h3 className="font-semibold text-green-800 mb-4">Transaction Details</h3>
              
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
                <div>
                  <span className="text-gray-600">Service:</span>
                  <div className="font-medium text-gray-900">{transaction.subscriptionType}</div>
                </div>
                
                <div>
                  <span className="text-gray-600">Amount Paid:</span>
                  <div className="font-medium text-gray-900">
                    {formatCurrency(transaction.amount)}
                  </div>
                </div>
                
                <div>
                  <span className="text-gray-600">Billing Cycle:</span>
                  <div className="font-medium text-gray-900">
                    {transaction.billingCycle === 1 ? 'Monthly' : 'Yearly'}
                  </div>
                </div>
                
                <div>
                  <span className="text-gray-600">Transaction ID:</span>
                  <div className="font-medium text-gray-900 font-mono text-xs">
                    {transaction.transactionId}
                  </div>
                </div>
                
                <div>
                  <span className="text-gray-600">Payment Date:</span>
                  <div className="font-medium text-gray-900">
                    {transaction.completedAt ? formatDate(transaction.completedAt) : 'Processing'}
                  </div>
                </div>
                
                <div>
                  <span className="text-gray-600">Valid Until:</span>
                  <div className="font-medium text-gray-900">
                    {getExpiryDate() ? formatDate(getExpiryDate()!.toISOString()) : 'Calculating...'}
                  </div>
                </div>
              </div>
            </div>
          )}
        </Card>

        {/* What's Next */}
        <Card className="mb-6">
          <h2 className="text-xl font-semibold text-gray-900 mb-4">What&apos;t next?</h2>
          
          <div className="grid md:grid-cols-2 gap-4">
            <div className="flex items-start space-x-3">
              <div className="w-8 h-8 bg-blue-100 rounded-full flex items-center justify-center flex-shrink-0 mt-1">
                <svg className="w-4 h-4 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
                </svg>
              </div>
              <div>
                <h3 className="font-medium text-gray-900">Start Using Your Service</h3>
                <p className="text-sm text-gray-600 mt-1">
                  Your {transaction?.subscriptionType} features are now available.
                </p>
              </div>
            </div>
            
            <div className="flex items-start space-x-3">
              <div className="w-8 h-8 bg-purple-100 rounded-full flex items-center justify-center flex-shrink-0 mt-1">
                <svg className="w-4 h-4 text-purple-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.746 0 3.332.477 4.5 1.253v13C20.832 18.477 19.246 18 17.5 18c-1.746 0-3.332.477-4.5 1.253" />
                </svg>
              </div>
              <div>
                <h3 className="font-medium text-gray-900">Check Documentation</h3>
                <p className="text-sm text-gray-600 mt-1">
                  Learn how to make the most of your new features.
                </p>
              </div>
            </div>
          </div>
        </Card>

        {/* Action Buttons */}
        <div className="flex flex-col sm:flex-row gap-3">
          <Button
            onClick={handleContinue}
            variant="primary"
            size="lg"
            className="flex-1"
          >
            Continue to App
          </Button>
          
          <Button
            onClick={handleViewSubscriptions}
            variant="outline"
            size="lg"
            className="flex-1"
          >
            View Subscriptions
          </Button>
          
          <Button
            onClick={handleViewHistory}
            variant="outline"
            size="lg"
            className="flex-1"
          >
            Payment History
          </Button>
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
      <div className="min-h-screen bg-gradient-to-br from-green-50 to-green-100 flex items-center justify-center p-4">
        <Card className="w-full max-w-md text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-green-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Loading transaction details...</p>
        </Card>
      </div>
    }>
      <PaymentSuccessContent />
    </Suspense>
  );
}

// // app/payment/success/page.tsx
// 'use client';

// import React, { useEffect, useState } from 'react';
// import { useRouter, useSearchParams } from 'next/navigation';
// import { PaymentAPI } from '../lib/payment-api';
// import { PaymentTransaction } from '../types/payment';
// import { Card } from '../components/ui/Card';
// import { Button } from '../components/ui/Button';

// export default function PaymentSuccessPage() {
//   const router = useRouter();
//   const searchParams = useSearchParams();
//   const [transaction, setTransaction] = useState<PaymentTransaction | null>(null);
//   const [loading, setLoading] = useState(true);

//   // Helper functions
//   const formatCurrency = (amount: number, currency: string = 'USD'): string => {
//     return new Intl.NumberFormat('en-US', {
//       style: 'currency',
//       currency: currency,
//     }).format(amount);
//   };

//   const formatDate = (dateString: string): string => {
//     return new Intl.DateTimeFormat('en-US', {
//       year: 'numeric',
//       month: 'long',
//       day: 'numeric',
//       hour: '2-digit',
//       minute: '2-digit',
//     }).format(new Date(dateString));
//   };

//   const calculateExpiryDate = (completedAt: string, billingCycle: number): Date => {
//     const completedDate = new Date(completedAt);
//     if (billingCycle === 1) {
//       // Monthly
//       return new Date(completedDate.setMonth(completedDate.getMonth() + 1));
//     } else {
//       // Yearly
//       return new Date(completedDate.setFullYear(completedDate.getFullYear() + 1));
//     }
//   };

//   useEffect(() => {
//     const fetchTransactionDetails = async () => {
//       try {
//         const transactionId = searchParams.get('transactionId');
//         if (!transactionId) {
//           router.push('/payment');
//           return;
//         }

//         const result = await PaymentAPI.getPaymentStatus(transactionId);
//         setTransaction(result);
//       } catch (error) {
//         console.error('Error fetching transaction details:', error);
//       } finally {
//         setLoading(false);
//       }
//     };

//     fetchTransactionDetails();
//   }, [searchParams, router]);

//   const getExpiryDate = () => {
//     if (!transaction?.completedAt) return null;
//     return calculateExpiryDate(transaction.completedAt, transaction.billingCycle);
//   };

//   const handleContinue = () => {
//     router.push('/'); // Redirect to home page or dashboard
//   };

//   const handleViewSubscriptions = () => {
//     router.push('/payment');
//   };

//   const handleViewHistory = () => {
//     router.push('/payment/history');
//   };

//   if (loading) {
//     return (
//       <div className="min-h-screen bg-gradient-to-br from-green-50 to-green-100 flex items-center justify-center p-4">
//         <Card className="w-full max-w-md text-center">
//           <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-green-600 mx-auto mb-4"></div>
//           <p className="text-gray-600">Loading transaction details...</p>
//         </Card>
//       </div>
//     );
//   }

//   return (
//     <div className="min-h-screen bg-gradient-to-br from-green-50 to-green-100 flex items-center justify-center p-4">
//       <div className="w-full max-w-2xl">
//         {/* Success Header */}
//         <Card className="text-center mb-6">
//           <div className="w-20 h-20 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-6">
//             <svg className="w-10 h-10 text-green-600" fill="currentColor" viewBox="0 0 20 20">
//               <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
//             </svg>
//           </div>
          
//           <h1 className="text-3xl font-bold text-green-600 mb-2">
//             Payment Successful! 🎉
//           </h1>
//           <p className="text-gray-600 mb-6">
//             Welcome to {transaction?.subscriptionType}! Your subscription is now active.
//           </p>

//           {/* Transaction Details */}
//           {transaction && (
//             <div className="bg-green-50 border border-green-200 rounded-lg p-6 text-left">
//               <h3 className="font-semibold text-green-800 mb-4">Transaction Details</h3>
              
//               <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
//                 <div>
//                   <span className="text-gray-600">Service:</span>
//                   <div className="font-medium text-gray-900">{transaction.subscriptionType}</div>
//                 </div>
                
//                 <div>
//                   <span className="text-gray-600">Amount Paid:</span>
//                   <div className="font-medium text-gray-900">
//                     {formatCurrency(transaction.amount)}
//                   </div>
//                 </div>
                
//                 <div>
//                   <span className="text-gray-600">Billing Cycle:</span>
//                   <div className="font-medium text-gray-900">
//                     {transaction.billingCycle === 1 ? 'Monthly' : 'Yearly'}
//                   </div>
//                 </div>
                
//                 <div>
//                   <span className="text-gray-600">Transaction ID:</span>
//                   <div className="font-medium text-gray-900 font-mono text-xs">
//                     {transaction.transactionId}
//                   </div>
//                 </div>
                
//                 <div>
//                   <span className="text-gray-600">Payment Date:</span>
//                   <div className="font-medium text-gray-900">
//                     {transaction.completedAt ? formatDate(transaction.completedAt) : 'Processing'}
//                   </div>
//                 </div>
                
//                 <div>
//                   <span className="text-gray-600">Valid Until:</span>
//                   <div className="font-medium text-gray-900">
//                     {getExpiryDate() ? formatDate(getExpiryDate()!.toISOString()) : 'Calculating...'}
//                   </div>
//                 </div>
//               </div>
//             </div>
//           )}
//         </Card>

//         {/* What's Next */}
//         <Card className="mb-6">
//           <h2 className="text-xl font-semibold text-gray-900 mb-4">What&apos;t next?</h2>
          
//           <div className="grid md:grid-cols-2 gap-4">
//             <div className="flex items-start space-x-3">
//               <div className="w-8 h-8 bg-blue-100 rounded-full flex items-center justify-center flex-shrink-0 mt-1">
//                 <svg className="w-4 h-4 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
//                   <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
//                 </svg>
//               </div>
//               <div>
//                 <h3 className="font-medium text-gray-900">Start Using Your Service</h3>
//                 <p className="text-sm text-gray-600 mt-1">
//                   Your {transaction?.subscriptionType} features are now available.
//                 </p>
//               </div>
//             </div>
            
//             <div className="flex items-start space-x-3">
//               <div className="w-8 h-8 bg-purple-100 rounded-full flex items-center justify-center flex-shrink-0 mt-1">
//                 <svg className="w-4 h-4 text-purple-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
//                   <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.746 0 3.332.477 4.5 1.253v13C20.832 18.477 19.246 18 17.5 18c-1.746 0-3.332.477-4.5 1.253" />
//                 </svg>
//               </div>
//               <div>
//                 <h3 className="font-medium text-gray-900">Check Documentation</h3>
//                 <p className="text-sm text-gray-600 mt-1">
//                   Learn how to make the most of your new features.
//                 </p>
//               </div>
//             </div>
//           </div>
//         </Card>

//         {/* Action Buttons */}
//         <div className="flex flex-col sm:flex-row gap-3">
//           <Button
//             onClick={handleContinue}
//             variant="primary"
//             size="lg"
//             className="flex-1"
//           >
//             Continue to App
//           </Button>
          
//           <Button
//             onClick={handleViewSubscriptions}
//             variant="outline"
//             size="lg"
//             className="flex-1"
//           >
//             View Subscriptions
//           </Button>
          
//           <Button
//             onClick={handleViewHistory}
//             variant="outline"
//             size="lg"
//             className="flex-1"
//           >
//             Payment History
//           </Button>
//         </div>

//         {/* Support Info */}
//         <div className="mt-8 text-center text-sm text-gray-600">
//           <p>
//             Need help? Contact our support team at{' '}
//             <a href="mailto:support@yourapp.com" className="text-green-600 hover:text-green-700 underline">
//               support@yourapp.com
//             </a>
//           </p>
//         </div>
//       </div>
//     </div>
//   );
// }
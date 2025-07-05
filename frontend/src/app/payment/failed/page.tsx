// app/payment/failed/page.tsx
'use client';

import React, { useEffect, useState, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { PaymentAPI } from '../lib/payment-api';
import { PaymentTransaction } from '../types/payment';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { formatCurrency, formatDate, getVNPayResponseMessage } from '../lib/utils';

function PaymentFailedContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [transaction, setTransaction] = useState<PaymentTransaction | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchTransactionDetails = async () => {
      try {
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

  const handleTryAgain = () => {
    router.push('/payment');
  };

  const handleContactSupport = () => {
    window.open('mailto:support@yourapp.com?subject=Payment Issue - ' + transaction?.transactionId, '_blank');
  };

  const handleViewHistory = () => {
    router.push('/payment/history');
  };

  const getFailureReason = () => {
    if (transaction?.failureReason) {
      return transaction.failureReason;
    }
    if (transaction?.vnpResponseCode) {
      return getVNPayResponseMessage(transaction.vnpResponseCode);
    }
    return 'Unknown error occurred during payment processing';
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-red-50 to-red-100 flex items-center justify-center p-4">
        <Card className="w-full max-w-md text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-red-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Loading transaction details...</p>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-red-50 to-red-100 flex items-center justify-center p-4">
      <div className="w-full max-w-2xl">
        {/* Failed Header */}
        <Card className="text-center mb-6">
          <div className="w-20 h-20 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-6">
            <svg className="w-10 h-10 text-red-600" fill="currentColor" viewBox="0 0 20 20">
              <path fillRule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clipRule="evenodd" />
            </svg>
          </div>
          
          <h1 className="text-3xl font-bold text-red-600 mb-2">
            Payment Failed
          </h1>
          <p className="text-gray-600 mb-6">
            We couldn&apos;t process your payment. Don&apos;t worry, no charges were made.
          </p>

          {/* Failure Reason */}
          <div className="bg-red-50 border border-red-200 rounded-lg p-4 mb-6">
            <div className="flex items-start">
              <svg className="w-5 h-5 text-red-400 mr-3 mt-0.5 flex-shrink-0" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7 4a1 1 0 11-2 0 1 1 0 012 0zm-1-9a1 1 0 00-1 1v4a1 1 0 102 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
              </svg>
              <div className="text-left">
                <h3 className="text-sm font-medium text-red-800 mb-1">Payment Error</h3>
                <p className="text-sm text-red-700">{getFailureReason()}</p>
              </div>
            </div>
          </div>

          {/* Transaction Details */}
          {transaction && (
            <div className="bg-gray-50 border border-gray-200 rounded-lg p-6 text-left">
              <h3 className="font-semibold text-gray-800 mb-4">Transaction Details</h3>
              
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
                <div>
                  <span className="text-gray-600">Service:</span>
                  <div className="font-medium text-gray-900">{transaction.subscriptionType}</div>
                </div>
                
                <div>
                  <span className="text-gray-600">Amount:</span>
                  <div className="font-medium text-gray-900">
                    {formatCurrency(transaction.amount)}
                  </div>
                </div>
                
                <div>
                  <span className="text-gray-600">Transaction ID:</span>
                  <div className="font-medium text-gray-900 font-mono text-xs">
                    {transaction.transactionId}
                  </div>
                </div>
                
                <div>
                  <span className="text-gray-600">Attempted Date:</span>
                  <div className="font-medium text-gray-900">
                    {formatDate(transaction.createdAt)}
                  </div>
                </div>
                
                {transaction.vnpResponseCode && (
                  <div>
                    <span className="text-gray-600">Response Code:</span>
                    <div className="font-medium text-gray-900">{transaction.vnpResponseCode}</div>
                  </div>
                )}
                
                {transaction.vnpTransactionNo && (
                  <div>
                    <span className="text-gray-600">VNPay Transaction:</span>
                    <div className="font-medium text-gray-900 font-mono text-xs">
                      {transaction.vnpTransactionNo}
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}
        </Card>

        {/* Common Solutions */}
        <Card className="mb-6">
          <h2 className="text-xl font-semibold text-gray-900 mb-4">Common Solutions</h2>
          
          <div className="space-y-4">
            <div className="flex items-start space-x-3">
              <div className="w-6 h-6 bg-blue-100 rounded-full flex items-center justify-center flex-shrink-0 mt-1">
                <span className="text-blue-600 font-bold text-sm">1</span>
              </div>
              <div>
                <h3 className="font-medium text-gray-900">Check your payment information</h3>
                <p className="text-sm text-gray-600 mt-1">
                  Verify your card details, expiry date, and available balance.
                </p>
              </div>
            </div>
            
            <div className="flex items-start space-x-3">
              <div className="w-6 h-6 bg-blue-100 rounded-full flex items-center justify-center flex-shrink-0 mt-1">
                <span className="text-blue-600 font-bold text-sm">2</span>
              </div>
              <div>
                <h3 className="font-medium text-gray-900">Try a different payment method</h3>
                <p className="text-sm text-gray-600 mt-1">
                  Use another card or try a different bank account.
                </p>
              </div>
            </div>
            
            <div className="flex items-start space-x-3">
              <div className="w-6 h-6 bg-blue-100 rounded-full flex items-center justify-center flex-shrink-0 mt-1">
                <span className="text-blue-600 font-bold text-sm">3</span>
              </div>
              <div>
                <h3 className="font-medium text-gray-900">Contact your bank</h3>
                <p className="text-sm text-gray-600 mt-1">
                 Sometimes banks block online transactions for security.
                </p>
              </div>
            </div>
            
            <div className="flex items-start space-x-3">
              <div className="w-6 h-6 bg-blue-100 rounded-full flex items-center justify-center flex-shrink-0 mt-1">
                <span className="text-blue-600 font-bold text-sm">4</span>
              </div>
              <div>
                <h3 className="font-medium text-gray-900">Clear browser cache</h3>
                <p className="text-sm text-gray-600 mt-1">
                  Clear your browser&apos;t cache and cookies, then try again.
                </p>
              </div>
            </div>
          </div>
        </Card>

        {/* Action Buttons */}
        <div className="flex flex-col sm:flex-row gap-3">
          <Button
            onClick={handleTryAgain}
            variant="primary"
            size="lg"
            className="flex-1"
          >
            Try Again
          </Button>
          
          <Button
            onClick={handleContactSupport}
            variant="outline"
            size="lg"
            className="flex-1"
          >
            Contact Support
          </Button>
          
          <Button
            onClick={handleViewHistory}
            variant="outline"
            size="lg"
            className="flex-1"
          >
            View History
          </Button>
        </div>

        {/* Support Info */}
        <div className="mt-8 text-center">
          <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
            <div className="flex items-center justify-center mb-2">
              <svg className="w-5 h-5 text-blue-600 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              <h3 className="text-sm font-medium text-blue-800">Need Help?</h3>
            </div>
            <p className="text-sm text-blue-700">
              Our support team is available 24/7 to help you resolve payment issues.
              <br />
              Email: <a href="mailto:support@yourapp.com" className="underline">support@yourapp.com</a>
              {transaction && (
                <>
                  <br />
                  Please include Transaction ID: <span className="font-mono">{transaction.transactionId}</span>
                </>
              )}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function PaymentFailedPage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen bg-gradient-to-br from-red-50 to-red-100 flex items-center justify-center p-4">
        <Card className="w-full max-w-md text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-red-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Loading transaction details...</p>
        </Card>
      </div>
    }>
      <PaymentFailedContent />
    </Suspense>
  );
}



// // app/payment/failed/page.tsx
// 'use client';

// import React, { useEffect, useState } from 'react';
// import { useRouter, useSearchParams } from 'next/navigation';
// import { PaymentAPI } from '../lib/payment-api';
// import { PaymentTransaction } from '../types/payment';
// import { Card } from '../components/ui/Card';
// import { Button } from '../components/ui/Button';
// import { formatCurrency, formatDate, getVNPayResponseMessage } from '../lib/utils';

// export default function PaymentFailedPage() {
//   const router = useRouter();
//   const searchParams = useSearchParams();
//   const [transaction, setTransaction] = useState<PaymentTransaction | null>(null);
//   const [loading, setLoading] = useState(true);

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

//   const handleTryAgain = () => {
//     router.push('/payment');
//   };

//   const handleContactSupport = () => {
//     window.open('mailto:support@yourapp.com?subject=Payment Issue - ' + transaction?.transactionId, '_blank');
//   };

//   const handleViewHistory = () => {
//     router.push('/payment/history');
//   };

//   const getFailureReason = () => {
//     if (transaction?.failureReason) {
//       return transaction.failureReason;
//     }
//     if (transaction?.vnpResponseCode) {
//       return getVNPayResponseMessage(transaction.vnpResponseCode);
//     }
//     return 'Unknown error occurred during payment processing';
//   };

//   if (loading) {
//     return (
//       <div className="min-h-screen bg-gradient-to-br from-red-50 to-red-100 flex items-center justify-center p-4">
//         <Card className="w-full max-w-md text-center">
//           <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-red-600 mx-auto mb-4"></div>
//           <p className="text-gray-600">Loading transaction details...</p>
//         </Card>
//       </div>
//     );
//   }

//   return (
//     <div className="min-h-screen bg-gradient-to-br from-red-50 to-red-100 flex items-center justify-center p-4">
//       <div className="w-full max-w-2xl">
//         {/* Failed Header */}
//         <Card className="text-center mb-6">
//           <div className="w-20 h-20 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-6">
//             <svg className="w-10 h-10 text-red-600" fill="currentColor" viewBox="0 0 20 20">
//               <path fillRule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clipRule="evenodd" />
//             </svg>
//           </div>
          
//           <h1 className="text-3xl font-bold text-red-600 mb-2">
//             Payment Failed
//           </h1>
//           <p className="text-gray-600 mb-6">
//             We couldn&apos;t process your payment. Don&apos;t worry, no charges were made.
//           </p>

//           {/* Failure Reason */}
//           <div className="bg-red-50 border border-red-200 rounded-lg p-4 mb-6">
//             <div className="flex items-start">
//               <svg className="w-5 h-5 text-red-400 mr-3 mt-0.5 flex-shrink-0" fill="currentColor" viewBox="0 0 20 20">
//                 <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7 4a1 1 0 11-2 0 1 1 0 012 0zm-1-9a1 1 0 00-1 1v4a1 1 0 102 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
//               </svg>
//               <div className="text-left">
//                 <h3 className="text-sm font-medium text-red-800 mb-1">Payment Error</h3>
//                 <p className="text-sm text-red-700">{getFailureReason()}</p>
//               </div>
//             </div>
//           </div>

//           {/* Transaction Details */}
//           {transaction && (
//             <div className="bg-gray-50 border border-gray-200 rounded-lg p-6 text-left">
//               <h3 className="font-semibold text-gray-800 mb-4">Transaction Details</h3>
              
//               <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
//                 <div>
//                   <span className="text-gray-600">Service:</span>
//                   <div className="font-medium text-gray-900">{transaction.subscriptionType}</div>
//                 </div>
                
//                 <div>
//                   <span className="text-gray-600">Amount:</span>
//                   <div className="font-medium text-gray-900">
//                     {formatCurrency(transaction.amount)}
//                   </div>
//                 </div>
                
//                 <div>
//                   <span className="text-gray-600">Transaction ID:</span>
//                   <div className="font-medium text-gray-900 font-mono text-xs">
//                     {transaction.transactionId}
//                   </div>
//                 </div>
                
//                 <div>
//                   <span className="text-gray-600">Attempted Date:</span>
//                   <div className="font-medium text-gray-900">
//                     {formatDate(transaction.createdAt)}
//                   </div>
//                 </div>
                
//                 {transaction.vnpResponseCode && (
//                   <div>
//                     <span className="text-gray-600">Response Code:</span>
//                     <div className="font-medium text-gray-900">{transaction.vnpResponseCode}</div>
//                   </div>
//                 )}
                
//                 {transaction.vnpTransactionNo && (
//                   <div>
//                     <span className="text-gray-600">VNPay Transaction:</span>
//                     <div className="font-medium text-gray-900 font-mono text-xs">
//                       {transaction.vnpTransactionNo}
//                     </div>
//                   </div>
//                 )}
//               </div>
//             </div>
//           )}
//         </Card>

//         {/* Common Solutions */}
//         <Card className="mb-6">
//           <h2 className="text-xl font-semibold text-gray-900 mb-4">Common Solutions</h2>
          
//           <div className="space-y-4">
//             <div className="flex items-start space-x-3">
//               <div className="w-6 h-6 bg-blue-100 rounded-full flex items-center justify-center flex-shrink-0 mt-1">
//                 <span className="text-blue-600 font-bold text-sm">1</span>
//               </div>
//               <div>
//                 <h3 className="font-medium text-gray-900">Check your payment information</h3>
//                 <p className="text-sm text-gray-600 mt-1">
//                   Verify your card details, expiry date, and available balance.
//                 </p>
//               </div>
//             </div>
            
//             <div className="flex items-start space-x-3">
//               <div className="w-6 h-6 bg-blue-100 rounded-full flex items-center justify-center flex-shrink-0 mt-1">
//                 <span className="text-blue-600 font-bold text-sm">2</span>
//               </div>
//               <div>
//                 <h3 className="font-medium text-gray-900">Try a different payment method</h3>
//                 <p className="text-sm text-gray-600 mt-1">
//                   Use another card or try a different bank account.
//                 </p>
//               </div>
//             </div>
            
//             <div className="flex items-start space-x-3">
//               <div className="w-6 h-6 bg-blue-100 rounded-full flex items-center justify-center flex-shrink-0 mt-1">
//                 <span className="text-blue-600 font-bold text-sm">3</span>
//               </div>
//               <div>
//                 <h3 className="font-medium text-gray-900">Contact your bank</h3>
//                 <p className="text-sm text-gray-600 mt-1">
//                  Sometimes banks block online transactions for security.
//                 </p>
//               </div>
//             </div>
            
//             <div className="flex items-start space-x-3">
//               <div className="w-6 h-6 bg-blue-100 rounded-full flex items-center justify-center flex-shrink-0 mt-1">
//                 <span className="text-blue-600 font-bold text-sm">4</span>
//               </div>
//               <div>
//                 <h3 className="font-medium text-gray-900">Clear browser cache</h3>
//                 <p className="text-sm text-gray-600 mt-1">
//                   Clear your browser&apos;t cache and cookies, then try again.
//                 </p>
//               </div>
//             </div>
//           </div>
//         </Card>

//         {/* Action Buttons */}
//         <div className="flex flex-col sm:flex-row gap-3">
//           <Button
//             onClick={handleTryAgain}
//             variant="primary"
//             size="lg"
//             className="flex-1"
//           >
//             Try Again
//           </Button>
          
//           <Button
//             onClick={handleContactSupport}
//             variant="outline"
//             size="lg"
//             className="flex-1"
//           >
//             Contact Support
//           </Button>
          
//           <Button
//             onClick={handleViewHistory}
//             variant="outline"
//             size="lg"
//             className="flex-1"
//           >
//             View History
//           </Button>
//         </div>

//         {/* Support Info */}
//         <div className="mt-8 text-center">
//           <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
//             <div className="flex items-center justify-center mb-2">
//               <svg className="w-5 h-5 text-blue-600 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
//                 <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
//               </svg>
//               <h3 className="text-sm font-medium text-blue-800">Need Help?</h3>
//             </div>
//             <p className="text-sm text-blue-700">
//               Our support team is available 24/7 to help you resolve payment issues.
//               <br />
//               Email: <a href="mailto:support@yourapp.com" className="underline">support@yourapp.com</a>
//               {transaction && (
//                 <>
//                   <br />
//                   Please include Transaction ID: <span className="font-mono">{transaction.transactionId}</span>
//                 </>
//               )}
//             </p>
//           </div>
//         </div>
//       </div>
//     </div>
//   );
// }
// app/payment/callback/page.tsx
'use client';

import React, { useEffect, useState, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Card } from '../components/ui/Card';

function VNPayCallbackContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [processing, setProcessing] = useState(true);

  useEffect(() => {
    const processCallback = async () => {
      try {
        // Lấy tất cả query parameters từ VNPay
        const vnpParams: { [key: string]: string } = {};
        
        searchParams.forEach((value, key) => {
          vnpParams[key] = value;
        });

        console.log('🔍 VNPay Return URL params:', vnpParams);

        // Kiểm tra response code từ VNPay
        const responseCode = vnpParams.vnp_ResponseCode;
        const txnRef = vnpParams.vnp_TxnRef;

        if (responseCode === '00') {
          // Thanh toán thành công
          console.log('✅ Payment successful, redirecting to processing...');
          
          // Redirect đến processing page với txnRef để polling status
          if (txnRef) {
            router.push(`/payment/processing?transactionId=${txnRef}`);
          } else {
            router.push('/payment/processing');
          }
        } else {
          // Thanh toán thất bại
          console.log('❌ Payment failed with code:', responseCode);
          
          // Gọi backend để update transaction status nếu có txnRef
          if (txnRef) {
            try {
              const response = await fetch(
                'https://2s042tnyea.execute-api.ap-southeast-1.amazonaws.com/payment/callback?' + 
                searchParams.toString(), 
                {
                  method: 'GET',
                  headers: {
                    'Content-Type': 'application/json',
                  }
                }
              );

              const result = await response.json();
              console.log('Backend callback result:', result);
            } catch (error) {
              console.error('Error calling backend callback:', error);
            }

            router.push(`/payment/failed?transactionId=${txnRef}`);
          } else {
            router.push('/payment/failed');
          }
        }
      } catch (error) {
        console.error('Error processing VNPay return:', error);
        router.push('/payment/failed');
      } finally {
        setProcessing(false);
      }
    };

    // Delay ngắn để đảm bảo searchParams được load
    const timer = setTimeout(processCallback, 500);
    return () => clearTimeout(timer);
  }, [searchParams, router]);

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-blue-100 flex items-center justify-center p-4">
      <Card className="w-full max-w-md text-center">
        {processing ? (
          <>
            <div className="animate-spin rounded-full h-16 w-16 border-4 border-blue-200 border-t-blue-600 mx-auto mb-6"></div>
            <h2 className="text-2xl font-bold text-gray-900 mb-2">
              Processing Payment Result
            </h2>
            <p className="text-gray-600 mb-4">
              Please wait while we process your payment result from VNPay...
            </p>
            <div className="text-sm text-gray-500">
              Redirecting you to the appropriate page
            </div>
          </>
        ) : (
          <>
            <div className="w-16 h-16 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-6">
              <svg className="w-8 h-8 text-gray-600" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
              </svg>
            </div>
            <h2 className="text-2xl font-bold text-gray-900 mb-2">
              Processing Complete
            </h2>
            <p className="text-gray-600">
              Redirecting to result page...
            </p>
          </>
        )}
      </Card>
    </div>
  );
}

export default function VNPayCallbackPage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen bg-gradient-to-br from-blue-50 to-blue-100 flex items-center justify-center p-4">
        <Card className="w-full max-w-md text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Loading...</p>
        </Card>
      </div>
    }>
      <VNPayCallbackContent />
    </Suspense>
  );
}
// app/payment/processing/page.tsx
"use client";

import React, { useEffect, useState, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { PaymentAPI } from "../lib/payment-api";
import { PaymentTransaction, PaymentStatus } from "../types/payment";
import { Card } from "../components/ui/Card";
import { Button } from "../components/ui/Button";
import { formatCurrency } from "../lib/utils";

function PaymentProcessingContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [status, setStatus] = useState<"checking" | "success" | "failed">(
    "checking"
  );
  const [transaction, setTransaction] = useState<PaymentTransaction | null>(
    null
  );
  const [error, setError] = useState<string>("");
  const [checkCount, setCheckCount] = useState(0);

  useEffect(() => {
  let pollInterval: NodeJS.Timeout;

  const checkPaymentStatus = async () => {
    try {
      // ✅ KIỂM TRA VNPTXNREF TRƯỚC, SAU ĐÓ FALLBACK SANG TRANSACTIONID
      const vnpTxnRef = searchParams.get("vnpTxnRef");
      const transactionId = searchParams.get("transactionId") || 
        localStorage.getItem("pendingTransactionId");

      let result: PaymentTransaction;

      if (vnpTxnRef) {
        // ✅ SỬ DỤNG API MỚI VỚI VNPTXNREF
        console.log('🔍 Checking payment status by VnpTxnRef:', vnpTxnRef);
        result = await PaymentAPI.getPaymentStatusByRef(vnpTxnRef);
      } else if (transactionId) {
        // Fallback về TransactionId cũ
        console.log('🔍 Checking payment status by TransactionId:', transactionId);
        result = await PaymentAPI.getPaymentStatus(transactionId);
      } else {
        setError("Transaction ID not found");
        setStatus("failed");
        return;
      }

      setTransaction(result);
      setCheckCount((prev) => prev + 1);

      if (result.status === PaymentStatus.Completed) {
        setStatus("success");
        // Clean up localStorage
        localStorage.removeItem("pendingTransactionId");
        localStorage.removeItem("pendingPlan");

        // Redirect to success page after 2 seconds
        setTimeout(() => {
          router.push("/payment/success?transactionId=" + result.transactionId);
        }, 2000);
      } else if (result.status === PaymentStatus.Failed) {
        setStatus("failed");
        setTimeout(() => {
          router.push("/payment/failed?transactionId=" + result.transactionId);
        }, 2000);
      } else if (checkCount >= 20) {
        // Stop checking after 20 attempts (60 seconds)
        setError(
          "Payment verification timeout. Please check your payment status later."
        );
        setStatus("failed");
      } else {
        // Still pending, continue polling
        return;
      }
    } catch (error: unknown) {
      console.error("Error checking payment status:", error);
      const errorMessage =
        error instanceof Error ? error.message : "Unknown error occurred";
      setError("Failed to check payment status: " + errorMessage);
      setStatus("failed");
    }
  };

    // Initial check
      checkPaymentStatus();

  // Set up polling every 3 seconds if still checking
  if (status === "checking") {
    pollInterval = setInterval(checkPaymentStatus, 3000);
  }

  return () => {
    if (pollInterval) {
      clearInterval(pollInterval);
    }
  };
}, [searchParams, router, status, checkCount]);

  const handleReturnHome = () => {
    router.push("/payment");
  };

  const handleCheckAgain = async () => {
    setStatus("checking");
    setError("");
    setCheckCount(0);
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100 flex items-center justify-center p-4">
      <Card className="w-full max-w-md text-center">
        {status === "checking" && (
          <>
            <div className="relative">
              <div className="animate-spin rounded-full h-16 w-16 border-4 border-purple-200 border-t-purple-600 mx-auto mb-4"></div>
              <div className="absolute inset-0 flex items-center justify-center">
                <span className="text-xs font-medium text-purple-600">
                  {checkCount}
                </span>
              </div>
            </div>
            <h2 className="text-2xl font-bold text-gray-900 mb-2">
              Processing Payment
            </h2>
            <p className="text-gray-600 mb-4">
              Please wait while we verify your payment with VNPay...
            </p>
            <div className="text-xs text-gray-500 mb-6">
              This usually takes 10-30 seconds
            </div>

            {transaction && (
              <div className="bg-gray-50 rounded-lg p-4 text-sm space-y-2 mb-4">
                <div className="flex justify-between">
                  <span className="font-medium">Transaction ID:</span>
                  <span className="text-gray-600 font-mono text-xs">
                    {transaction.transactionId.slice(-8)}...
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="font-medium">Amount:</span>
                  <span className="text-gray-600">
                    {formatCurrency(transaction.amount)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="font-medium">Service:</span>
                  <span className="text-gray-600">
                    {transaction.subscriptionType}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="font-medium">Status:</span>
                  <span
                    className={`px-2 py-1 rounded-full text-xs font-medium ${
                      transaction.status === "Pending"
                        ? "bg-yellow-100 text-yellow-800"
                        : "bg-blue-100 text-blue-800"
                    }`}
                  >
                    {transaction.status}
                  </span>
                </div>
              </div>
            )}

            <div className="flex space-x-2">
              <Button
                variant="outline"
                size="sm"
                onClick={handleReturnHome}
                className="flex-1"
              >
                Return Home
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={handleCheckAgain}
                className="flex-1"
              >
                Refresh
              </Button>
            </div>
          </>
        )}

        {status === "success" && (
          <>
            <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4">
              <svg
                className="w-8 h-8 text-green-600"
                fill="currentColor"
                viewBox="0 0 20 20"
              >
                <path
                  fillRule="evenodd"
                  d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z"
                  clipRule="evenodd"
                />
              </svg>
            </div>
            <h2 className="text-2xl font-bold text-green-600 mb-2">
              Payment Successful! 🎉
            </h2>
            <p className="text-gray-600 mb-4">
              Your payment has been processed successfully.
            </p>
            <div className="text-sm text-gray-500 mb-4">
              Redirecting to success page...
            </div>
            <div className="w-full bg-green-200 rounded-full h-2">
              <div
                className="bg-green-600 h-2 rounded-full animate-pulse"
                style={{ width: "100%" }}
              ></div>
            </div>
          </>
        )}

        {status === "failed" && (
          <>
            <div className="w-16 h-16 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-4">
              <svg
                className="w-8 h-8 text-red-600"
                fill="currentColor"
                viewBox="0 0 20 20"
              >
                <path
                  fillRule="evenodd"
                  d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z"
                  clipRule="evenodd"
                />
              </svg>
            </div>
            <h2 className="text-2xl font-bold text-red-600 mb-2">
              Payment Verification Failed
            </h2>
            <p className="text-gray-600 mb-4">
              {error || "We could not verify your payment status."}
            </p>

            {transaction && (
              <div className="bg-red-50 border border-red-200 rounded-lg p-4 text-sm mb-4">
                <div className="text-red-800">
                  <strong>Transaction ID:</strong> {transaction.transactionId}
                </div>
                {transaction.failureReason && (
                  <div className="text-red-700 mt-1">
                    <strong>Reason:</strong> {transaction.failureReason}
                  </div>
                )}
              </div>
            )}

            <div className="flex space-x-2">
              <Button
                onClick={handleCheckAgain}
                variant="primary"
                size="sm"
                className="flex-1"
              >
                Check Again
              </Button>
              <Button
                onClick={handleReturnHome}
                variant="outline"
                size="sm"
                className="flex-1"
              >
                Return Home
              </Button>
            </div>
          </>
        )}
      </Card>
    </div>
  );
}

export default function PaymentProcessingPage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100 flex items-center justify-center p-4">
        <Card className="w-full max-w-md text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-purple-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Loading...</p>
        </Card>
      </div>
    }>
      <PaymentProcessingContent />
    </Suspense>
  );
}



// // app/payment/processing/page.tsx
// "use client";

// import React, { useEffect, useState } from "react";
// import { useRouter, useSearchParams } from "next/navigation";
// import { PaymentAPI } from "../lib/payment-api";
// import { PaymentTransaction, PaymentStatus } from "../types/payment";
// import { Card } from "../components/ui/Card";
// import { Button } from "../components/ui/Button";
// import { formatCurrency } from "../lib/utils";

// export default function PaymentProcessingPage() {
//   const router = useRouter();
//   const searchParams = useSearchParams();
//   const [status, setStatus] = useState<"checking" | "success" | "failed">(
//     "checking"
//   );
//   const [transaction, setTransaction] = useState<PaymentTransaction | null>(
//     null
//   );
//   const [error, setError] = useState<string>("");
//   const [checkCount, setCheckCount] = useState(0);

//   useEffect(() => {
//     let pollInterval: NodeJS.Timeout;

//     const checkPaymentStatus = async () => {
//       try {
//         // Get transaction ID from URL params or localStorage
//         const transactionId =
//           searchParams.get("transactionId") ||
//           localStorage.getItem("pendingTransactionId");

//         if (!transactionId) {
//           setError("Transaction ID not found");
//           setStatus("failed");
//           return;
//         }

//         // Check payment status
//         const result = await PaymentAPI.getPaymentStatus(transactionId);
//         setTransaction(result);
//         setCheckCount((prev) => prev + 1);

//         if (result.status === PaymentStatus.Completed) {
//           setStatus("success");
//           // Clean up localStorage
//           localStorage.removeItem("pendingTransactionId");
//           localStorage.removeItem("pendingPlan");

//           // Redirect to success page after 2 seconds
//           setTimeout(() => {
//             router.push("/payment/success?transactionId=" + transactionId);
//           }, 2000);
//         } else if (result.status === PaymentStatus.Failed) {
//           setStatus("failed");
//           setTimeout(() => {
//             router.push("/payment/failed?transactionId=" + transactionId);
//           }, 2000);
//         } else if (checkCount >= 20) {
//           // Stop checking after 20 attempts (60 seconds)
//           setError(
//             "Payment verification timeout. Please check your payment status later."
//           );
//           setStatus("failed");
//         } else {
//           // Still pending, continue polling
//           return;
//         }
//       } catch (error: unknown) {
//         console.error("Error checking payment status:", error);
//         const errorMessage =
//           error instanceof Error ? error.message : "Unknown error occurred";
//         setError("Failed to check payment status: " + errorMessage);
//         setStatus("failed");
//       }
//     };

//     // Initial check
//     checkPaymentStatus();

//     // Set up polling every 3 seconds if still checking
//     if (status === "checking") {
//       pollInterval = setInterval(checkPaymentStatus, 3000);
//     }

//     return () => {
//       if (pollInterval) {
//         clearInterval(pollInterval);
//       }
//     };
//   }, [searchParams, router, status, checkCount]);

//   const handleReturnHome = () => {
//     router.push("/payment");
//   };

//   const handleCheckAgain = async () => {
//     setStatus("checking");
//     setError("");
//     setCheckCount(0);
//   };

//   return (
//     <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100 flex items-center justify-center p-4">
//       <Card className="w-full max-w-md text-center">
//         {status === "checking" && (
//           <>
//             <div className="relative">
//               <div className="animate-spin rounded-full h-16 w-16 border-4 border-purple-200 border-t-purple-600 mx-auto mb-4"></div>
//               <div className="absolute inset-0 flex items-center justify-center">
//                 <span className="text-xs font-medium text-purple-600">
//                   {checkCount}
//                 </span>
//               </div>
//             </div>
//             <h2 className="text-2xl font-bold text-gray-900 mb-2">
//               Processing Payment
//             </h2>
//             <p className="text-gray-600 mb-4">
//               Please wait while we verify your payment with VNPay...
//             </p>
//             <div className="text-xs text-gray-500 mb-6">
//               This usually takes 10-30 seconds
//             </div>

//             {transaction && (
//               <div className="bg-gray-50 rounded-lg p-4 text-sm space-y-2 mb-4">
//                 <div className="flex justify-between">
//                   <span className="font-medium">Transaction ID:</span>
//                   <span className="text-gray-600 font-mono text-xs">
//                     {transaction.transactionId.slice(-8)}...
//                   </span>
//                 </div>
//                 <div className="flex justify-between">
//                   <span className="font-medium">Amount:</span>
//                   <span className="text-gray-600">
//                     {formatCurrency(transaction.amount)}
//                   </span>
//                 </div>
//                 <div className="flex justify-between">
//                   <span className="font-medium">Service:</span>
//                   <span className="text-gray-600">
//                     {transaction.subscriptionType}
//                   </span>
//                 </div>
//                 <div className="flex justify-between">
//                   <span className="font-medium">Status:</span>
//                   <span
//                     className={`px-2 py-1 rounded-full text-xs font-medium ${
//                       transaction.status === "Pending"
//                         ? "bg-yellow-100 text-yellow-800"
//                         : "bg-blue-100 text-blue-800"
//                     }`}
//                   >
//                     {transaction.status}
//                   </span>
//                 </div>
//               </div>
//             )}

//             <div className="flex space-x-2">
//               <Button
//                 variant="outline"
//                 size="sm"
//                 onClick={handleReturnHome}
//                 className="flex-1"
//               >
//                 Return Home
//               </Button>
//               <Button
//                 variant="outline"
//                 size="sm"
//                 onClick={handleCheckAgain}
//                 className="flex-1"
//               >
//                 Refresh
//               </Button>
//             </div>
//           </>
//         )}

//         {status === "success" && (
//           <>
//             <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4">
//               <svg
//                 className="w-8 h-8 text-green-600"
//                 fill="currentColor"
//                 viewBox="0 0 20 20"
//               >
//                 <path
//                   fillRule="evenodd"
//                   d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z"
//                   clipRule="evenodd"
//                 />
//               </svg>
//             </div>
//             <h2 className="text-2xl font-bold text-green-600 mb-2">
//               Payment Successful! 🎉
//             </h2>
//             <p className="text-gray-600 mb-4">
//               Your payment has been processed successfully.
//             </p>
//             <div className="text-sm text-gray-500 mb-4">
//               Redirecting to success page...
//             </div>
//             <div className="w-full bg-green-200 rounded-full h-2">
//               <div
//                 className="bg-green-600 h-2 rounded-full animate-pulse"
//                 style={{ width: "100%" }}
//               ></div>
//             </div>
//           </>
//         )}

//         {status === "failed" && (
//           <>
//             <div className="w-16 h-16 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-4">
//               <svg
//                 className="w-8 h-8 text-red-600"
//                 fill="currentColor"
//                 viewBox="0 0 20 20"
//               >
//                 <path
//                   fillRule="evenodd"
//                   d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z"
//                   clipRule="evenodd"
//                 />
//               </svg>
//             </div>
//             <h2 className="text-2xl font-bold text-red-600 mb-2">
//               Payment Verification Failed
//             </h2>
//             <p className="text-gray-600 mb-4">
//               {error || "We could not verify your payment status."}
//             </p>

//             {transaction && (
//               <div className="bg-red-50 border border-red-200 rounded-lg p-4 text-sm mb-4">
//                 <div className="text-red-800">
//                   <strong>Transaction ID:</strong> {transaction.transactionId}
//                 </div>
//                 {transaction.failureReason && (
//                   <div className="text-red-700 mt-1">
//                     <strong>Reason:</strong> {transaction.failureReason}
//                   </div>
//                 )}
//               </div>
//             )}

//             <div className="flex space-x-2">
//               <Button
//                 onClick={handleCheckAgain}
//                 variant="primary"
//                 size="sm"
//                 className="flex-1"
//               >
//                 Check Again
//               </Button>
//               <Button
//                 onClick={handleReturnHome}
//                 variant="outline"
//                 size="sm"
//                 className="flex-1"
//               >
//                 Return Home
//               </Button>
//             </div>
//           </>
//         )}
//       </Card>
//     </div>
//   );
// }

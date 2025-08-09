// app/payment/success/page.tsx
"use client";

import React, { useEffect, useState, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { PaymentAPI } from "../lib/payment-api";
import { PaymentTransaction } from "../types/payment";
import { Button } from "../components/ui/Button";
import {
  CheckCircle,
  Calendar,
  CreditCard,
  Package,
  RefreshCw,
} from "lucide-react";

function PaymentSuccessContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [transaction, setTransaction] = useState<PaymentTransaction | null>(
    null
  );
  const [loading, setLoading] = useState(true);

  // Helper functions
  const formatCurrency = (amount: number, currency: string = "USD"): string => {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: currency,
    }).format(amount);
  };

  const formatDate = (dateString: string): string => {
    return new Intl.DateTimeFormat("en-US", {
      year: "numeric",
      month: "long",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(dateString));
  };

  const calculateExpiryDate = (
    completedAt: string,
    billingCycle: number
  ): Date => {
    const completedDate = new Date(completedAt);
    if (billingCycle === 1) {
      // Monthly
      return new Date(completedDate.setMonth(completedDate.getMonth() + 1));
    } else {
      // Yearly
      return new Date(
        completedDate.setFullYear(completedDate.getFullYear() + 1)
      );
    }
  };

  useEffect(() => {
    const fetchTransactionDetails = async () => {
      try {
        // ✅ LẤY TRANSACTIONID TỪ URL PARAMS (Đã được set trong processing page)
        const transactionId = searchParams.get("transactionId");
        if (!transactionId) {
          router.push("/payment");
          return;
        }

        const result = await PaymentAPI.getPaymentStatus(transactionId);
        setTransaction(result);
      } catch (error) {
        console.error("Error fetching transaction details:", error);
      } finally {
        setLoading(false);
      }
    };

    fetchTransactionDetails();
  }, [searchParams, router]);

  const getExpiryDate = () => {
    if (!transaction?.completedAt) return null;
    return calculateExpiryDate(
      transaction.completedAt,
      transaction.billingCycle
    );
  };

  const handleContinue = () => {
    // ✅ THÊM: Dispatch event trước khi redirect
    window.dispatchEvent(new CustomEvent("paymentSuccess"));
    router.push("/home"); // Redirect to home page or dashboard
  };
  const handleViewSubscriptions = () => {
    // ✅ THÊM: Dispatch event trước khi redirect về payment page
    window.dispatchEvent(new CustomEvent("paymentSuccess"));
    router.push("/payment");
  };

  if (loading) {
    return (
      <div className="h-screen bg-gradient-to-br from-gray-50 to-gray-100 flex items-center justify-center p-4">
        <div className="bg-white rounded-2xl shadow-xl p-6 w-full max-w-md text-center">
          <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-blue-500 mx-auto mb-4"></div>
          <p className="text-gray-600">Loading transaction details...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="h-screen bg-gradient-to-br from-gray-50 to-gray-100 overflow-hidden">
      {/* Main Content - Fit to screen */}
      <div className="h-full w-full max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-4 sm:py-6 flex items-center justify-center">
        {/* Success Card - Compact version */}
        <div className="bg-white rounded-2xl lg:rounded-3xl shadow-2xl overflow-hidden w-full max-w-2xl max-h-full">
          {/* Success Header - Reduced padding */}
          <div className="bg-gradient-to-r from-blue-400 via-blue-500 to-cyan-500 p-4 sm:p-6 text-white text-center relative overflow-hidden">
            {/* Decorative background pattern */}
            <div className="absolute inset-0 opacity-10">
              <svg width="100%" height="100%" viewBox="0 0 100 100">
                <circle cx="20" cy="20" r="2" fill="white" />
                <circle cx="80" cy="40" r="1.5" fill="white" />
                <circle cx="40" cy="70" r="1" fill="white" />
                <circle cx="70" cy="20" r="1" fill="white" />
                <circle cx="30" cy="50" r="0.5" fill="white" />
              </svg>
            </div>

            {/* Success Icon - Smaller */}
            <div className="mb-2">
              <CheckCircle className="w-10 h-10 sm:w-16 sm:h-16 mx-auto text-white" />
            </div>

            {/* Success Text - Compact */}
            <h2
              className="text-xl sm:text-2xl font-bold mb-1 relative z-10"
              style={{ color: "white" }}
            >
              Payment Successful!
            </h2>

            <p className="text-blue-100 text-sm sm:text-base relative z-10">
              Your {transaction?.subscriptionType} plan is now active
            </p>
          </div>

          {/* Transaction Details - Reduced padding and spacing */}
          <div className="p-4 sm:p-6 overflow-y-auto flex-1">
            <h3 className="text-lg sm:text-xl font-semibold text-gray-900 mb-4 text-center sm:text-left">
              Transaction Details
            </h3>

            {/* Details Grid - Compact spacing */}
            <div className="space-y-2 sm:space-y-3 mb-4">
              {/* Plan */}
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between p-3 sm:p-4 bg-gradient-to-r from-gray-50 to-slate-100 rounded-lg border-l-4 border-blue-400 hover:transform hover:-translate-y-1 transition-all duration-300 hover:shadow-lg">
                <div className="flex items-center gap-3 mb-1 sm:mb-0">
                  <Package className="w-4 h-4 sm:w-5 sm:h-5 text-gray-500 flex-shrink-0" />
                  <span className="text-gray-600 font-medium text-sm">
                    Plan
                  </span>
                </div>
                <span className="font-bold text-transparent bg-gradient-to-r from-purple-600 to-blue-600 bg-clip-text text-sm sm:text-base ml-7 sm:ml-0">
                  {transaction?.subscriptionType}
                </span>
              </div>

              {/* Amount */}
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between p-3 sm:p-4 bg-gradient-to-r from-gray-50 to-slate-100 rounded-lg border-l-4 border-blue-400 hover:transform hover:-translate-y-1 transition-all duration-300 hover:shadow-lg">
                <div className="flex items-center gap-3 mb-1 sm:mb-0">
                  <CreditCard className="w-4 h-4 sm:w-5 sm:h-5 text-gray-500 flex-shrink-0" />
                  <span className="text-gray-600 font-medium text-sm">
                    Amount Paid
                  </span>
                </div>
                <span className="font-bold text-green-700 text-base sm:text-lg ml-7 sm:ml-0">
                  {transaction ? formatCurrency(transaction.amount) : "$0.00"}
                </span>
              </div>

              {/* Billing Cycle */}
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between p-3 sm:p-4 bg-gradient-to-r from-gray-50 to-slate-100 rounded-lg border-l-4 border-blue-400 hover:transform hover:-translate-y-1 transition-all duration-300 hover:shadow-lg">
                <div className="flex items-center gap-3 mb-1 sm:mb-0">
                  <RefreshCw className="w-4 h-4 sm:w-5 sm:h-5 text-gray-500 flex-shrink-0" />
                  <span className="text-gray-600 font-medium text-sm">
                    Billing Cycle
                  </span>
                </div>
                <span className="font-semibold text-gray-900 text-sm ml-7 sm:ml-0">
                  {transaction?.billingCycle === 1 ? "Monthly" : "Yearly"}
                </span>
              </div>

              {/* Valid Until */}
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between p-3 sm:p-4 bg-gradient-to-r from-gray-50 to-slate-100 rounded-lg border-l-4 border-blue-400 hover:transform hover:-translate-y-1 transition-all duration-300 hover:shadow-lg">
                <div className="flex items-center gap-3 mb-1 sm:mb-0">
                  <Calendar className="w-4 h-4 sm:w-5 sm:h-5 text-gray-500 flex-shrink-0" />
                  <span className="text-gray-600 font-medium text-sm">
                    Valid Until
                  </span>
                </div>
                <span className="font-semibold text-gray-900 text-xs sm:text-sm ml-7 sm:ml-0 break-words">
                  {getExpiryDate()
                    ? formatDate(getExpiryDate()!.toISOString())
                    : "Calculating..."}
                </span>
              </div>
            </div>

            {/* Thank you message - Compact */}
            <div className="bg-gradient-to-r from-green-50 to-green-100 border-l-4 border-green-500 rounded-lg p-3 mb-4 text-center">
              <h4 className="text-sm sm:text-base font-semibold text-green-800 mb-1">
                Thank you for choosing Premium!
              </h4>
            </div>

            {/* Action buttons - Compact */}
            <div className="flex flex-col sm:flex-row gap-2 sm:gap-3">
              <Button
                onClick={handleContinue}
                className="flex-1 bg-gradient-to-r from-blue-400 to-cyan-500 text-white font-semibold py-2.5 sm:py-3 px-4 rounded-lg hover:from-blue-500 hover:to-cyan-600 transition-all duration-300 shadow-lg hover:shadow-xl hover:transform hover:-translate-y-1 text-sm"
              >
                Go to Home
              </Button>
              <Button
                onClick={handleViewSubscriptions}
                className="flex-1 bg-gradient-to-r from-purple-600 to-blue-600 text-white font-semibold py-2.5 sm:py-3 px-4 rounded-lg hover:from-purple-700 hover:to-blue-700 transition-all duration-300 shadow-lg hover:shadow-xl hover:transform hover:-translate-y-1 text-sm"
              >
                Manage Subscription
              </Button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function PaymentSuccessPage() {
  return (
    <Suspense
      fallback={
        <div className="h-screen bg-gradient-to-br from-gray-50 to-gray-100 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-xl p-6 w-full max-w-md text-center">
            <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-blue-500 mx-auto mb-4"></div>
            <p className="text-gray-600">Loading transaction details...</p>
          </div>
        </div>
      }
    >
      <PaymentSuccessContent />
    </Suspense>
  );
}

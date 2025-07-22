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
    router.push("/home"); // Redirect to home page or dashboard
  };

  const handleViewSubscriptions = () => {
    router.push("/payment");
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
        <div className="bg-white rounded-3xl shadow-xl p-8 w-full max-w-md text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500 mx-auto mb-4"></div>
          <p className="text-gray-600">Loading transaction details...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <div className="bg-white shadow-sm border-b">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8"></div>
      </div>

      {/* Main Content */}
      <div className="max-w-2xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        {/* Success Card */}
        <div className="bg-white rounded-3xl shadow-2xl overflow-hidden relative">
          {/* Success Header */}
          <div className="bg-gradient-to-r from-blue-400 via-blue-500 to-cyan-500 p-10 text-white text-center relative overflow-hidden">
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

            <div className="w-20 h-20 bg-white/20 backdrop-blur-sm rounded-full flex items-center justify-center mx-auto mb-5 relative z-10">
              <CheckCircle className="w-10 h-10 text-white" strokeWidth={3} />
            </div>
            <h2
              className="text-2xl mb-2 relative z-10"
              style={{ color: "white" }}
            >
              Payment Successful!
            </h2>

            <p className="text-blue-80 text-lg relative z-10">
              Your {transaction?.subscriptionType} plan is now active
            </p>
          </div>

          {/* Transaction Details */}
          <div className="p-10">
            <h3 className="text-2xl font-semibold text-gray-900 mb-8">
              Transaction Details
            </h3>

            <div className="space-y-4 mb-10">
              <div className="flex items-center justify-between p-6 bg-gradient-to-r from-gray-50 to-slate-100 rounded-xl border-l-4 border-blue-400 hover:transform hover:-translate-y-1 transition-all duration-300 hover:shadow-lg">
                <div className="flex items-center gap-4">
                  <Package className="w-6 h-6 text-gray-500" />
                  <span className="text-gray-600 font-medium text-base">
                    Plan
                  </span>
                </div>
                <span className="font-bold text-transparent bg-gradient-to-r from-purple-600 to-blue-600 bg-clip-text text-lg">
                  {transaction?.subscriptionType}
                </span>
              </div>

              <div className="flex items-center justify-between p-6 bg-gradient-to-r from-gray-50 to-slate-100 rounded-xl border-l-4 border-blue-400 hover:transform hover:-translate-y-1 transition-all duration-300 hover:shadow-lg">
                <div className="flex items-center gap-4">
                  <CreditCard className="w-6 h-6 text-gray-500" />
                  <span className="text-gray-600 font-medium text-base">
                    Amount Paid
                  </span>
                </div>
                <span className="font-bold text-green-700 text-xl">
                  {transaction ? formatCurrency(transaction.amount) : "$0.00"}
                </span>
              </div>

              <div className="flex items-center justify-between p-6 bg-gradient-to-r from-gray-50 to-slate-100 rounded-xl border-l-4 border-blue-400 hover:transform hover:-translate-y-1 transition-all duration-300 hover:shadow-lg">
                <div className="flex items-center gap-4">
                  <RefreshCw className="w-6 h-6 text-gray-500" />
                  <span className="text-gray-600 font-medium text-base">
                    Billing Cycle
                  </span>
                </div>
                <span className="font-semibold text-gray-900 text-base">
                  {transaction?.billingCycle === 1 ? "Monthly" : "Yearly"}
                </span>
              </div>

              <div className="flex items-center justify-between p-6 bg-gradient-to-r from-gray-50 to-slate-100 rounded-xl border-l-4 border-blue-400 hover:transform hover:-translate-y-1 transition-all duration-300 hover:shadow-lg">
                <div className="flex items-center gap-4">
                  <Calendar className="w-6 h-6 text-gray-500" />
                  <span className="text-gray-600 font-medium text-base">
                    Valid Until
                  </span>
                </div>
                <span className="font-semibold text-gray-900 text-base">
                  {getExpiryDate()
                    ? formatDate(getExpiryDate()!.toISOString())
                    : "Calculating..."}
                </span>
              </div>
            </div>

            {/* Thank you message */}
            <div className="bg-gradient-to-r from-green-50 to-green-100 border-l-4 border-green-500 rounded-xl p-5 mb-8 text-center">
              <h4 className="text-lg font-semibold text-green-800 mb-2">
                Thank you for choosing Premium!
              </h4>
            </div>

            {/* Action buttons */}
            <div className="flex flex-col sm:flex-row gap-4">
              <Button
                onClick={handleContinue}
                className="flex-1 bg-gradient-to-r from-blue-400 to-cyan-500 text-white font-semibold py-4 px-6 rounded-xl hover:from-blue-500 hover:to-cyan-600 transition-all duration-300 shadow-lg hover:shadow-xl hover:transform hover:-translate-y-1"
              >
                Go to Home
              </Button>
              <Button
                onClick={handleViewSubscriptions}
                className="flex-1 bg-gradient-to-r from-purple-600 to-blue-600 text-white font-semibold py-4 px-6 rounded-xl hover:from-purple-700 hover:to-blue-700 transition-all duration-300 shadow-lg hover:shadow-xl hover:transform hover:-translate-y-1"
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
        <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl shadow-xl p-8 w-full max-w-md text-center">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500 mx-auto mb-4"></div>
            <p className="text-gray-600">Loading transaction details...</p>
          </div>
        </div>
      }
    >
      <PaymentSuccessContent />
    </Suspense>
  );
}

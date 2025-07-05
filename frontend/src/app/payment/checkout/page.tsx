// app/payment/checkout/page.tsx
"use client";

import React, { useState, useEffect, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Button } from "../components/ui/Button";
import { Card } from "../components/ui/Card";
import { PricingPlan, CreatePaymentRequest, User } from "../types/payment";
import { PaymentAPI } from "../lib/payment-api";
import { getUserFromToken } from "../lib/auth";

const PRICING_PLANS: PricingPlan[] = [
  {
    id: "free",
    name: "Free",
    price: 0,
    billingCycle: 1,
    description: "Package type in use",
    features: ["Maximum 100 atoms", "3 knowledge maps"],
  },
  {
    id: "premium",
    name: "Premium",
    price: 5.99,
    billingCycle: 1,
    description: "Premium Personal Package",
    features: ["Unlimited atoms", "Full AI assistant", "Advanced Analytics"],
    popular: true,
  },
  {
    id: "teams",
    name: "Teams/Education",
    price: 3.99,
    billingCycle: 1,
    description: "Price per user/month",
    features: [
      "Unlimited atoms",
      "Full AI assistant",
      "Advanced Analytics",
      "Team collaboration",
      "Education discount",
    ],
  },
];

function CheckoutContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [loading, setLoading] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [error, setError] = useState<string>("");
  
  // Parse URL parameters
  const planId = searchParams.get("planId");
  const billingCycle = searchParams.get("billingCycle") as "monthly" | "yearly" || "yearly";
  
  const selectedPlan = PRICING_PLANS.find(p => p.id === planId);

  useEffect(() => {
    const currentUser = getUserFromToken();
    if (!currentUser) {
      router.push("/login");
      return;
    }
    setUser(currentUser);

    // Redirect if no plan selected
    if (!selectedPlan) {
      router.push("/payment");
      return;
    }
  }, [router, selectedPlan]);

  const calculatePrice = () => {
    if (!selectedPlan || selectedPlan.price === 0) return 0;
    
    if (billingCycle === "yearly") {
      return selectedPlan.price * 12 * 0.8; // 20% discount
    }
    return selectedPlan.price;
  };

  const calculateSavings = () => {
    if (!selectedPlan || billingCycle !== "yearly") return 0;
    const yearlyFullPrice = selectedPlan.price * 12;
    const yearlyDiscountPrice = yearlyFullPrice * 0.8;
    return yearlyFullPrice - yearlyDiscountPrice;
  };

  const formatCurrency = (amount: number) => {
    if (amount === 0) return "Free";
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    }).format(amount);
  };

  const handleProceedToPayment = async () => {
    if (!user || !selectedPlan) return;

    setLoading(true);
    setError("");

    try {
      const amount = calculatePrice();
      const billing = billingCycle === "yearly" ? 12 : 1;

      const request: CreatePaymentRequest = {
        userId: user.userid || user.sub,
        amount: Math.round(amount * 24000),
        subscriptionType: selectedPlan.name,
        billingCycle: billing,
      };

      console.log("Creating payment with request:", request);

      const response = await PaymentAPI.createPayment(request);

      if (response.success && response.paymentUrl) {
        // Store transaction ID for tracking
        localStorage.setItem("pendingTransactionId", response.transactionId);
        localStorage.setItem(
          "pendingPlan",
          JSON.stringify({
            planName: selectedPlan.name,
            amount: amount,
            billingCycle: billing,
          })
        );

        // Redirect to VNPay
        window.location.href = response.paymentUrl;
      } else {
        throw new Error(response.message || "Failed to create payment");
      }
    } catch (error: unknown) {
      console.error("Payment creation failed:", error);
      const errorMessage =
        error instanceof Error
          ? error.message
          : "Failed to create payment. Please try again.";
      setError(errorMessage);
    } finally {
      setLoading(false);
    }
  };

  const handleGoBack = () => {
    router.push("/payment");
  };

  if (!user || !selectedPlan) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-indigo-50 via-white to-purple-50">
        <div className="text-center">
          <div className="animate-spin rounded-full h-16 w-16 border-4 border-indigo-200 border-t-indigo-600 mx-auto mb-6"></div>
          <p className="text-gray-600 text-lg">Loading checkout...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-indigo-50 via-white to-purple-50">
      <div className="max-w-4xl mx-auto px-4 py-8">
        {/* Header */}
        <div className="mb-8">
          <nav className="flex items-center space-x-2 text-sm text-gray-500 mb-4">
            <button onClick={handleGoBack} className="hover:text-gray-700">
              Account
            </button>
            <span>›</span>
            <button onClick={handleGoBack} className="hover:text-gray-700">
              {selectedPlan.name}
            </button>
            <span>›</span>
            <span className="text-gray-900 font-medium">Checkout</span>
          </nav>
          
          <h1 className="text-3xl font-bold text-gray-900 mb-2">
            Choose a {selectedPlan.name} plan
          </h1>
        </div>

        <div className="grid lg:grid-cols-3 gap-8">
          {/* Left Column - Plan Selection */}
          <div className="lg:col-span-2 space-y-6">
            {/* Plan Selection */}
            <Card>
              <h2 className="text-xl font-semibold text-gray-900 mb-4">Plan</h2>
              
              <div className="space-y-3">
                {/* Selected Plan */}
                <div className="border-2 border-indigo-500 rounded-lg p-4 bg-indigo-50">
                  <div className="flex items-center mb-2">
                    <div className="w-4 h-4 bg-indigo-600 rounded-full mr-3 flex items-center justify-center">
                      <div className="w-2 h-2 bg-white rounded-full"></div>
                    </div>
                    <div>
                      <h3 className="font-semibold text-gray-900">{selectedPlan.name}</h3>
                      <p className="text-sm text-gray-600">{selectedPlan.description}</p>
                    </div>
                  </div>
                </div>

                {/* Other Plans */}
                {PRICING_PLANS.filter(p => p.id !== selectedPlan.id).map((plan) => (
                  <div key={plan.id} className="border border-gray-200 rounded-lg p-4 opacity-50">
                    <div className="flex items-center mb-2">
                      <div className="w-4 h-4 border-2 border-gray-300 rounded-full mr-3"></div>
                      <div>
                        <h3 className="font-semibold text-gray-900">{plan.name}</h3>
                        <p className="text-sm text-gray-600">{plan.description}</p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </Card>

            {/* Billing Frequency */}
            <Card>
              <h2 className="text-xl font-semibold text-gray-900 mb-4">Renewal frequency</h2>
              
              <div className="space-y-3">
                <div className={`border-2 rounded-lg p-4 ${
                  billingCycle === "yearly" 
                    ? "border-indigo-500 bg-indigo-50" 
                    : "border-gray-200"
                }`}>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center">
                      <div className={`w-4 h-4 rounded-full mr-3 flex items-center justify-center ${
                        billingCycle === "yearly"
                          ? "bg-indigo-600"
                          : "border-2 border-gray-300"
                      }`}>
                        {billingCycle === "yearly" && (
                          <div className="w-2 h-2 bg-white rounded-full"></div>
                        )}
                      </div>
                      <span className="font-medium text-gray-900">Yearly</span>
                    </div>
                    <span className="text-sm bg-green-100 text-green-800 px-2 py-1 rounded-full font-medium">
                      SAVE 20%
                    </span>
                  </div>
                </div>

                <div className={`border-2 rounded-lg p-4 ${
                  billingCycle === "monthly" 
                    ? "border-indigo-500 bg-indigo-50" 
                    : "border-gray-200"
                }`}>
                  <div className="flex items-center">
                    <div className={`w-4 h-4 rounded-full mr-3 flex items-center justify-center ${
                      billingCycle === "monthly"
                        ? "bg-indigo-600"
                        : "border-2 border-gray-300"
                    }`}>
                      {billingCycle === "monthly" && (
                        <div className="w-2 h-2 bg-white rounded-full"></div>
                      )}
                    </div>
                    <span className="font-medium text-gray-900">Monthly</span>
                  </div>
                </div>
              </div>
            </Card>
          </div>

          {/* Right Column - Summary */}
          <div className="space-y-6">
            <Card>
              <h2 className="text-xl font-semibold text-gray-900 mb-6">Billing frequency</h2>
              <p className="text-gray-600 mb-6 capitalize">{billingCycle}</p>

              <div className="space-y-4 mb-6">
                <div className="flex justify-between items-start">
                  <div>
                    <p className="font-medium text-gray-900">
                      {selectedPlan.name} subscription
                    </p>
                    <p className="text-sm text-gray-600">
                      {selectedPlan.description}
                    </p>
                  </div>
                  <p className="font-semibold text-gray-900">
                    {formatCurrency(calculatePrice())}
                  </p>
                </div>

                {billingCycle === "yearly" && calculateSavings() > 0 && (
                  <div className="text-sm text-green-600 bg-green-50 p-3 rounded-lg">
                    💰 You save {formatCurrency(calculateSavings())} with yearly billing!
                  </div>
                )}
              </div>

              <hr className="border-gray-200 mb-4" />

              <div className="flex justify-between items-center mb-6">
                <span className="text-xl font-bold text-gray-900">Total</span>
                <div className="text-right">
                  <span className="text-sm text-gray-600 mr-2">USD</span>
                  <span className="text-2xl font-bold text-gray-900">
                    {formatCurrency(calculatePrice())}
                  </span>
                </div>
              </div>

              {/* Error Message */}
              {error && (
                <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-lg">
                  <p className="text-sm text-red-700">{error}</p>
                </div>
              )}

              <Button
                onClick={handleProceedToPayment}
                disabled={loading}
                className="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-semibold py-4 px-6 rounded-lg transition-colors"
                loading={loading}
              >
                {loading ? "Processing..." : "Proceed to payment"}
              </Button>

              <div className="mt-4 text-center text-sm text-gray-600">
                Need help?{" "}
                <a href="#" className="text-indigo-600 hover:text-indigo-700 underline">
                  Contact us
                </a>
                .{" "}
                <a href="#" className="text-indigo-600 hover:text-indigo-700 underline">
                  Refund policy
                </a>
                .
              </div>
            </Card>

            {/* User Info */}
            <Card>
              <h3 className="font-semibold text-gray-900 mb-3">Account</h3>
              <div className="flex items-center space-x-3">
                <div className="w-8 h-8 bg-indigo-600 rounded-full flex items-center justify-center">
                  <span className="text-white text-sm font-medium">
                    {user.firstname?.charAt(0) || user.email?.charAt(0)}
                  </span>
                </div>
                <div>
                  <p className="font-medium text-gray-900 text-sm">
                    {user.firstname} {user.lastname}
                  </p>
                  <p className="text-gray-600 text-sm">{user.email}</p>
                </div>
              </div>
            </Card>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function CheckoutPage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-indigo-50 via-white to-purple-50">
        <div className="text-center">
          <div className="animate-spin rounded-full h-16 w-16 border-4 border-indigo-200 border-t-indigo-600 mx-auto mb-6"></div>
          <p className="text-gray-600 text-lg">Loading checkout...</p>
        </div>
      </div>
    }>
      <CheckoutContent />
    </Suspense>
  );
}
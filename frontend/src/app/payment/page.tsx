// app/payment/page.tsx - Complete Updated version
"use client";

import React, { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { Button } from "./components/ui/Button";
import { PricingPlan, User, ActivePlan } from "./types/payment";
import { getUserFromToken } from "./lib/auth";
import { PaymentAPI } from "./lib/payment-api"; // ← ĐÚNG!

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

export default function PaymentPage() {
  const router = useRouter();
  const [billingCycle, setBillingCycle] = useState<"monthly" | "yearly">(
    "yearly"
  );
  const [user, setUser] = useState<User | null>(null);
  const [activePlans, setActivePlans] = useState<ActivePlan[]>([]);

  useEffect(() => {
    const currentUser = getUserFromToken();
    if (!currentUser) {
      router.push("/login");
      return;
    }
    setUser(currentUser);
    loadActivePlans(currentUser);
  }, [router]);
  const loadActivePlans = async (currentUser: User) => {
    try {
      const userId = currentUser.userid || currentUser.sub;
      const result = await PaymentAPI.getUserActivePlans(userId);
      setActivePlans(result.activePlans);
    } catch (error) {
      console.error("Error loading active plans:", error);
    }
  };

  // Helper function để check plan có active không
  const isPlanActive = (planName: string): boolean => {
    return activePlans.some(
      (plan) =>
        plan.subscriptionType.toLowerCase() === planName.toLowerCase() &&
        plan.isActive
    );
  };

  // Helper function để lấy expiry info
  const getPlanExpiryInfo = (planName: string): ActivePlan | null => {
    return (
      activePlans.find(
        (plan) => plan.subscriptionType.toLowerCase() === planName.toLowerCase()
      ) || null
    );
  };

  const handleSelectPlan = (plan: PricingPlan) => {
    if (!user) {
      router.push("/login");
      return;
    }

    // ✅ KIỂM TRA XEM PLAN NÀY CÓ ĐANG ACTIVE KHÔNG
    if (isPlanActive(plan.name)) {
      const expiryInfo = getPlanExpiryInfo(plan.name);
      const expiryDate = expiryInfo
        ? new Date(expiryInfo.expiryDate).toLocaleDateString()
        : "";
      alert(
        `You already have an active ${plan.name} subscription until ${expiryDate}!`
      );
      return;
    }

    // Cho phép mua vì plan không active (đã hết hạn hoặc chưa từng mua)
    const params = new URLSearchParams({
      planId: plan.id,
      billingCycle: billingCycle,
    });

    router.push(`/payment/checkout?${params.toString()}`);
  };

  const handleViewSubscriptions = () => {
    if (user) {
      router.push("/payment/history");
    }
  };
  const handleViewHistory = () => {
    router.push("/payment/history");
  };

  if (!user) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-indigo-50 via-white to-purple-50">
        <div className="text-center">
          <div className="animate-spin rounded-full h-16 w-16 border-4 border-indigo-200 border-t-indigo-600 mx-auto mb-6"></div>
          <p className="text-gray-600 text-lg">Loading user information...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-indigo-50 via-white to-purple-50">
      {/* Hero Section */}
      <div className="relative overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-r from-indigo-600/10 to-purple-600/10"></div>
        <div className="relative max-w-7xl mx-auto px-4 py-16">
          <div className="text-center">
            <h1 className="text-5xl md:text-6xl font-bold bg-gradient-to-r from-indigo-600 to-purple-600 bg-clip-text text-transparent mb-6">
              Upgrade Your Experience
            </h1>
            <p className="text-xl text-gray-600 mb-12 max-w-3xl mx-auto leading-relaxed">
              Choose the perfect plan to unlock powerful features and take your
              productivity to the next level
            </p>

            {/* Enhanced Billing Toggle */}
            <div className="inline-flex bg-white rounded-2xl p-2 shadow-lg border border-gray-200 backdrop-blur-sm">
              <button
                onClick={() => setBillingCycle("yearly")}
                className={`px-8 py-4 rounded-xl text-sm font-semibold transition-all duration-300 relative ${
                  billingCycle === "yearly"
                    ? "bg-gradient-to-r from-indigo-600 to-purple-600 text-white shadow-lg transform scale-105"
                    : "text-gray-600 hover:text-gray-900 hover:bg-gray-50"
                }`}
              >
                Yearly billing
                <span className="ml-2 text-xs bg-green-100 text-green-800 px-3 py-1 rounded-full font-medium">
                  Save 20%
                </span>
              </button>
              <button
                onClick={() => setBillingCycle("monthly")}
                className={`px-8 py-4 rounded-xl text-sm font-semibold transition-all duration-300 relative ${
                  billingCycle === "monthly"
                    ? "bg-gradient-to-r from-indigo-600 to-purple-600 text-white shadow-lg transform scale-105"
                    : "text-gray-600 hover:text-gray-900 hover:bg-gray-50"
                }`}
              >
                Monthly billing
              </button>
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 pb-16">
        {/* Pricing Cards */}
        <div className="grid lg:grid-cols-3 md:grid-cols-2 gap-8 mb-16">
          {PRICING_PLANS.map((plan) => {
            const isCurrentPlan =
              plan.id === "free"
                ? true // Free luôn = Current Plan
                : isPlanActive(plan.name); // Paid plans check như bình thường

            const expiryInfo = getPlanExpiryInfo(plan.name);
            const isPopular = plan.popular;
            const yearlyPrice =
              billingCycle === "yearly" ? plan.price * 12 * 0.8 : plan.price;
            const monthlyPrice = plan.price;
            const savingsAmount =
              billingCycle === "yearly" ? monthlyPrice * 12 - yearlyPrice : 0;
            const savings = savingsAmount > 0 ? savingsAmount.toFixed(2) : "0";

            return (
              <div key={plan.id} className="relative h-full">
                {/* Popular Badge */}
                {isPopular && !isCurrentPlan && (
                  <div className="absolute -top-4 left-1/2 transform -translate-x-1/2 z-10">
                    <span className="bg-gradient-to-r from-purple-500 to-indigo-500 text-white px-8 py-2 rounded-full text-sm font-semibold shadow-lg min-w-[140px] text-center">
                      ⭐ Most Popular
                    </span>
                  </div>
                )}

                {/* Current Plan Badge */}
                {isCurrentPlan && (
                  <div className="absolute -top-4 left-1/2 transform -translate-x-1/2 z-10">
                    <span className="bg-green-500 text-white px-8 py-2 rounded-full text-sm font-semibold shadow-lg min-w-[140px] text-center">
                      Current Plan
                    </span>
                  </div>
                )}

                {/* Card Content */}
                <div
                  className={`bg-white rounded-3xl shadow-xl border h-full flex flex-col ${
                    isPopular
                      ? "border-purple-200 ring-4 ring-purple-100"
                      : "border-gray-200"
                  } ${
                    isCurrentPlan
                      ? "border-green-200 ring-4 ring-green-100"
                      : ""
                  }`}
                >
                  {/* Header */}
                  <div className="p-8 text-center">
                    <h3 className="text-2xl font-bold text-gray-900 mb-2">
                      {plan.name}
                    </h3>
                    <p className="text-gray-600 mb-6">{plan.description}</p>

                    {/* Price */}
                    <div className="mb-6">
                      {plan.price === 0 ? (
                        <div className="text-5xl font-bold text-gray-900">
                          Free
                        </div>
                      ) : (
                        <div>
                          <div className="text-5xl font-bold text-gray-900">
                            $
                            {billingCycle === "yearly"
                              ? yearlyPrice.toFixed(2)
                              : monthlyPrice.toFixed(2)}
                            <span className="text-lg text-gray-600 font-normal">
                              /{billingCycle === "yearly" ? "year" : "month"}
                            </span>
                          </div>
                          {billingCycle === "yearly" && (
                            <div className="text-sm text-gray-600 mt-2">
                              Per{" "}
                              {plan.id === "teams"
                                ? "teams/education"
                                : "premium"}
                              , billed annually
                            </div>
                          )}
                          {billingCycle === "yearly" && savingsAmount > 0 && (
                            <div className="text-green-600 font-semibold mt-2">
                              💰 Save ${savings}/year
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Features */}
                  <div className="px-8 flex-grow">
                    <div className="mb-8">
                      <h4 className="font-semibold text-gray-900 mb-4">
                        What&apos;s included:
                      </h4>
                      <ul className="space-y-3">
                        {plan.features.map((feature, index) => (
                          <li key={index} className="flex items-start">
                            <svg
                              className="w-5 h-5 text-green-500 mr-3 mt-0.5 flex-shrink-0"
                              fill="none"
                              stroke="currentColor"
                              viewBox="0 0 24 24"
                            >
                              <path
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                strokeWidth={2}
                                d="M5 13l4 4L19 7"
                              />
                            </svg>
                            <span className="text-gray-700">{feature}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>
                  {/* Expiry Info for Current Plan */}
                  {isCurrentPlan && expiryInfo && (
                    <div className="px-8 pb-4">
                      <div className="bg-green-50 border border-green-200 rounded-lg p-3">
                        <div className="text-sm text-green-800">
                          <strong>Valid until:</strong>{" "}
                          {new Date(expiryInfo.expiryDate).toLocaleDateString()}
                        </div>
                        <div className="text-xs text-green-600 mt-1">
                          {expiryInfo.daysUntilExpiry > 0
                            ? `${expiryInfo.daysUntilExpiry} days remaining`
                            : "Expired"}
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Buttons - Aligned at bottom */}
                  <div className="p-8 pt-0 mt-auto">
                    <div className="space-y-4">
                      {isCurrentPlan ? (
                        <button
                          disabled
                          className="w-full bg-green-100 text-green-800 font-semibold py-4 px-6 rounded-xl cursor-not-allowed"
                        >
                          Current Plan
                        </button>
                      ) : (
                        <button
                          onClick={() => handleSelectPlan(plan)}
                          className={`w-full font-semibold py-4 px-6 rounded-xl transition-all duration-300 ${
                            isPopular
                              ? "bg-gradient-to-r from-purple-600 to-indigo-600 text-white hover:from-purple-700 hover:to-indigo-700 shadow-lg"
                              : "bg-gray-900 text-white hover:bg-gray-800"
                          }`}
                        >
                          Sign up
                        </button>
                      )}

                      <button className="w-full text-gray-600 hover:text-gray-900 font-medium py-2 transition-colors duration-300">
                        Learn more
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* User Info & Navigation */}
        <div className="bg-white rounded-3xl shadow-xl border border-gray-200 p-8 max-w-3xl mx-auto mb-16">
          <div className="flex items-center justify-center mb-6">
            <div className="w-16 h-16 bg-gradient-to-r from-indigo-500 to-purple-500 rounded-full flex items-center justify-center mr-4 shadow-lg">
              <span className="text-white font-bold text-xl">
                {user.firstname?.charAt(0) || user.email?.charAt(0)}
              </span>
            </div>
            <div className="text-left">
              <p className="font-semibold text-gray-900 text-lg">
                {user.firstname} {user.lastname}
              </p>
              <p className="text-gray-600">{user.email}</p>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <Button
              variant="outline"
              onClick={handleViewSubscriptions}
              className="flex items-center justify-center px-6 py-3 rounded-xl border-2 border-indigo-200 text-indigo-600 hover:bg-indigo-50 transition-all duration-300 font-medium"
            >
              <svg
                className="w-5 h-5 mr-2"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"
                />
              </svg>
              Active Subscriptions
            </Button>
            <Button
              variant="outline"
              onClick={handleViewHistory}
              className="flex items-center justify-center px-6 py-3 rounded-xl border-2 border-purple-200 text-purple-600 hover:bg-purple-50 transition-all duration-300 font-medium"
            >
              <svg
                className="w-5 h-5 mr-2"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"
                />
              </svg>
              Payment History
            </Button>
          </div>
        </div>

        {/* Features Comparison */}
        <div className="max-w-5xl mx-auto">
          <h2 className="text-4xl font-bold text-center bg-gradient-to-r from-indigo-600 to-purple-600 bg-clip-text text-transparent mb-12">
            Why Choose Our Platform?
          </h2>
          <div className="grid md:grid-cols-3 gap-8">
            <div className="text-center group">
              <div className="w-16 h-16 bg-gradient-to-r from-indigo-500 to-purple-500 rounded-2xl flex items-center justify-center mx-auto mb-6 shadow-lg group-hover:scale-110 transition-transform duration-300">
                <svg
                  className="w-8 h-8 text-white"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z"
                  />
                </svg>
              </div>
              <h3 className="font-bold text-gray-900 mb-3 text-xl">
                Secure & Private
              </h3>
              <p className="text-gray-600 leading-relaxed">
                End-to-end encryption ensures your notes stay private and secure
                with bank-level protection.
              </p>
            </div>

            <div className="text-center group">
              <div className="w-16 h-16 bg-gradient-to-r from-blue-500 to-cyan-500 rounded-2xl flex items-center justify-center mx-auto mb-6 shadow-lg group-hover:scale-110 transition-transform duration-300">
                <svg
                  className="w-8 h-8 text-white"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M13 10V3L4 14h7v7l9-11h-7z"
                  />
                </svg>
              </div>
              <h3 className="font-bold text-gray-900 mb-3 text-xl">
                Lightning Fast
              </h3>
              <p className="text-gray-600 leading-relaxed">
                Instant sync across all your devices with real-time
                collaboration and zero latency.
              </p>
            </div>

            <div className="text-center group">
              <div className="w-16 h-16 bg-gradient-to-r from-emerald-500 to-teal-500 rounded-2xl flex items-center justify-center mx-auto mb-6 shadow-lg group-hover:scale-110 transition-transform duration-300">
                <svg
                  className="w-8 h-8 text-white"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M18.364 5.636l-3.536 3.536m0 5.656l3.536 3.536M9.172 9.172L5.636 5.636m3.536 9.192L5.636 18.364M12 12h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
                  />
                </svg>
              </div>
              <h3 className="font-bold text-gray-900 mb-3 text-xl">
                24/7 Support
              </h3>
              <p className="text-gray-600 leading-relaxed">
                Get expert help whenever you need it with our dedicated priority
                support team.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

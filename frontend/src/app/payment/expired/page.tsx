// app/payment/expired/page.tsx - With Sidebar Integration v2
"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Sidebar from "@/components/Sidebar";
import { PaymentAPI } from "../lib/payment-api";
import { ExpiredPlan, User } from "../types/payment";
import { Card } from "../components/ui/Card";
import { Button } from "../components/ui/Button";
import { getUserFromToken } from "../lib/auth";
import { toast } from "react-toastify";
import { UserAPI } from "../lib/user-api";

export default function ExpiredPlansPage() {
  const router = useRouter();
  const [, setUser] = useState<User | null>(null);
  const [expiredPlans, setExpiredPlans] = useState<ExpiredPlan[]>([]);
  const [loading, setLoading] = useState(true);
  const [totalExpiredPlans, setTotalExpiredPlans] = useState(0);

  // Sidebar states
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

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

  const getExpiryBadgeColor = (daysExpired: number): string => {
    if (daysExpired <= 7) {
      return "bg-yellow-100 text-yellow-800 border-yellow-200";
    } else if (daysExpired <= 30) {
      return "bg-orange-100 text-orange-800 border-orange-200";
    } else {
      return "bg-red-100 text-red-800 border-red-200";
    }
  };

  useEffect(() => {
    const currentUser = getUserFromToken();
    if (!currentUser) {
      router.push("/login");
      return;
    }
    setUser(currentUser);
    loadExpiredPlans(currentUser);
  }, [router]);

  const loadExpiredPlans = async (currentUser: User) => {
    try {
      const userId = currentUser.userid || currentUser.sub;
      const result = await PaymentAPI.getUserExpiredPlans(userId);

      setExpiredPlans(result.expiredPlans);
      setTotalExpiredPlans(result.totalExpiredPlans);
    } catch (error) {
      console.error("Error loading expired plans:", error);
    } finally {
      setLoading(false);
    }
  };
  const handleViewHistory = () => {
    router.push("/payment/history");
  };

  const handleRenewPlan = async (plan: ExpiredPlan) => {
    try {
      const currentUser = getUserFromToken();
      if (!currentUser) {
        router.push("/login");
        return;
      }

      const userId = currentUser.userid || currentUser.sub;
      const userProfile = await UserAPI.getUserProfile(userId);

      // Check nếu user đang có premium active
      if (
        userProfile.role === "premium" &&
        userProfile.subscriptionTier === "premium" &&
        userProfile.daysUntilExpiry !== undefined &&
        userProfile.daysUntilExpiry > 0
      ) {
        // ✅ Sử dụng react-toastify thay vì alert
        toast.warning(
          `You are already subscribed to ${plan.subscriptionType}. Your current subscription will expire in ${userProfile.daysUntilExpiry} days.`,
          {
            position: "top-right",
            autoClose: 5000,
            hideProgressBar: false,
            closeOnClick: true,
            pauseOnHover: true,
            draggable: true,
          }
        );
        return;
      }

      // Nếu hết hạn, proceed với renew bình thường
      const params = new URLSearchParams({
        planId: plan.subscriptionType.toLowerCase(),
        billingCycle: plan.billingCycle === 1 ? "monthly" : "yearly",
        renewal: "true",
      });

      router.push(`/payment/checkout?${params.toString()}`);
    } catch (error) {
      console.error("Error checking user status:", error);

      // Hiển thị error toast
      toast.error("Error checking subscription status. Please try again.");

      // Fallback: vẫn cho phép renew
      const params = new URLSearchParams({
        planId: plan.subscriptionType.toLowerCase(),
        billingCycle: plan.billingCycle === 1 ? "monthly" : "yearly",
        renewal: "true",
      });

      router.push(`/payment/checkout?${params.toString()}`);
    }
  };

  const handleBackToPayment = () => {
    router.push("/payment");
  };

  if (loading) {
    return (
      <div className="flex">
        <Sidebar
          sidebarCollapsed={sidebarCollapsed}
          setSidebarCollapsed={setSidebarCollapsed}
        />
        <div
          className={`flex-1 transition-all duration-300 ${
            sidebarCollapsed ? "ml-20" : "ml-64"
          }`}
        >
          <div className="min-h-screen bg-gray-50 flex items-center justify-center">
            <div className="text-center">
              <div className="animate-spin rounded-full h-12 w-12 border-4 border-gray-200 border-t-red-600 mx-auto mb-4"></div>
              <p className="text-gray-600">Loading expired plans...</p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex">
      {/* Sidebar */}
      <Sidebar
        sidebarCollapsed={sidebarCollapsed}
        setSidebarCollapsed={setSidebarCollapsed}
      />

      {/* Main Content */}
      <div
        className={`flex-1 transition-all duration-300 ${
          sidebarCollapsed ? "ml-20" : "ml-64"
        }`}
      >
        <div className="min-h-screen bg-gray-50 py-8">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            {/* Header */}
            <div className="mb-8">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div>
                  <h1 className="text-3xl font-bold text-gray-900">
                    📅 Expired Subscriptions
                  </h1>
                </div>
                <div className="flex gap-3">
                  <Button
                    onClick={handleViewHistory}
                    variant="outline"
                    className="flex items-center gap-2 px-4 py-2 border border-gray-300 rounded-lg bg-white text-gray-700 hover:bg-gray-50 transition-colors"
                  >
                    📊 Payment History
                  </Button>
                  <Button
                    onClick={handleBackToPayment}
                    variant="primary"
                    className="flex items-center gap-2 px-4 py-2 bg-purple-600 hover:bg-purple-700 text-white rounded-lg hover:bg-red-700 transition-colors"
                  >
                    Upgrade Plans
                  </Button>
                </div>
              </div>
            </div>

            {/* Summary Card */}
            <Card className="mb-8 bg-gradient-to-r from-red-50 to-white border-l-4 border-l-red-500 shadow-sm">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div className="flex items-center gap-4">
                  <div className="w-16 h-16 bg-red-100 rounded-full flex items-center justify-center flex-shrink-0">
                    <span className="text-2xl">⏰</span>
                  </div>
                  <div>
                    <h2 className="text-xl font-bold text-gray-900">
                      {totalExpiredPlans} Expired Plan
                      {totalExpiredPlans !== 1 ? "s" : ""}
                    </h2>
                    <p className="text-gray-600">
                      {totalExpiredPlans > 0
                        ? "Renew your subscriptions to regain access to premium features"
                        : "All your subscriptions are active!"}
                    </p>
                  </div>
                </div>
                {/* {totalExpiredPlans > 0 && (
                  <Button
                    onClick={handleBackToPayment}
                    className="bg-red-600 hover:bg-red-700 text-white px-6 py-2 rounded-lg transition-colors flex items-center gap-2"
                  >
                    🔄 Renew All
                  </Button>
                )} */}
              </div>
            </Card>

            {/* Content */}
            {expiredPlans.length === 0 ? (
              /* Success State */
              <Card className="text-center py-16 bg-white shadow-sm">
                <div className="w-20 h-20 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-6">
                  <svg
                    className="w-10 h-10 text-green-600"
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
                <h3 className="text-2xl font-bold text-gray-900 mb-2">
                  🎉 No Expired Plans!
                </h3>
                <p className="text-gray-600 mb-6">
                  All your subscriptions are currently active. Keep enjoying our
                  premium features!
                </p>
              </Card>
            ) : (
              /* Expired Plans List */
              <div className="space-y-6">
                {expiredPlans.map((plan) => (
                  <Card
                    key={plan.transactionId}
                    className="bg-white shadow-sm hover:shadow-md transition-shadow duration-200 border-l-4 border-l-red-500"
                  >
                    <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-6">
                      <div className="flex-1">
                        {/* Plan Header */}
                        <div className="flex flex-col sm:flex-row sm:items-center gap-4 mb-6">
                          <div className="flex items-center gap-4">
                            <div className="w-12 h-12 bg-red-100 rounded-lg flex items-center justify-center flex-shrink-0">
                              <span className="text-red-600 font-bold text-lg">
                                {plan.subscriptionType.charAt(0)}
                              </span>
                            </div>
                            <div>
                              <h3 className="text-xl font-bold text-gray-900">
                                {plan.subscriptionType} Plan
                              </h3>
                              <p className="text-gray-600">
                                {plan.billingCycle === 1 ? "Monthly" : "Yearly"}{" "}
                                subscription
                              </p>
                            </div>
                          </div>
                          <div
                            className={`px-3 py-1 rounded-full text-sm font-medium border ${getExpiryBadgeColor(
                              plan.daysExpired
                            )} flex-shrink-0`}
                          >
                            ⚠️ Expired {plan.daysExpired} day
                            {plan.daysExpired !== 1 ? "s" : ""} ago
                          </div>
                        </div>

                        {/* Plan Details Grid */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 mb-6">
                          <div>
                            <label className="block text-xs font-medium text-gray-500 uppercase tracking-wider mb-1">
                              Original Amount
                            </label>
                            <p className="text-lg font-semibold text-gray-900">
                              {formatCurrency(plan.amount)}
                            </p>
                          </div>

                          <div>
                            <label className="block text-xs font-medium text-gray-500 uppercase tracking-wider mb-1">
                              Purchase Date
                            </label>
                            <p className="text-sm font-medium text-gray-900">
                              {formatDate(plan.completedAt)}
                            </p>
                          </div>

                          <div>
                            <label className="block text-xs font-medium text-gray-500 uppercase tracking-wider mb-1">
                              Expired Date
                            </label>
                            <p className="text-sm font-medium text-red-600">
                              {formatDate(plan.expiryDate)}
                            </p>
                          </div>
                        </div>

                        {/* Expiry Warning */}
                        <div className="bg-red-50 border border-red-200 rounded-lg p-4">
                          <div className="flex items-start gap-3">
                            <svg
                              className="w-5 h-5 text-red-500 flex-shrink-0 mt-0.5"
                              fill="currentColor"
                              viewBox="0 0 20 20"
                            >
                              <path
                                fillRule="evenodd"
                                d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7 4a1 1 0 11-2 0 1 1 0 012 0zm-1-9a1 1 0 00-1 1v4a1 1 0 102 0V6a1 1 0 00-1-1z"
                                clipRule="evenodd"
                              />
                            </svg>
                            <div>
                              <h4 className="text-sm font-medium text-red-800">
                                Subscription Expired
                              </h4>
                              <p className="text-sm text-red-700 mt-1">
                                Your {plan.subscriptionType} subscription
                                expired {plan.daysExpired} day
                                {plan.daysExpired !== 1 ? "s" : ""} ago. Renew
                                now to regain access to premium features.
                              </p>
                            </div>
                          </div>
                        </div>
                      </div>

                      {/* Action Buttons */}
                      <div className="flex flex-row lg:flex-col gap-3 lg:min-w-[140px]">
                        {plan.canRenew && (
                          <Button
                            onClick={() => handleRenewPlan(plan)}
                            className="bg-red-600 hover:bg-red-700 text-white px-4 py-2 rounded-lg transition-colors flex items-center justify-center gap-2 flex-1 lg:flex-none"
                          >
                            🔄 Renew Plan
                          </Button>
                        )}

                        {/* <Button
                          onClick={handleBackToPayment}
                          className="border border-gray-300 bg-white text-gray-700 hover:bg-gray-50 px-4 py-2 rounded-lg transition-colors flex items-center justify-center gap-2 flex-1 lg:flex-none"
                        >
                          ⬆️ Upgrade
                        </Button> */}
                      </div>
                    </div>
                  </Card>
                ))}
              </div>
            )}

            {/* Bottom CTA
            {expiredPlans.length > 0 && (
              <Card className="mt-8 bg-gradient-to-r from-purple-50 to-indigo-50 border-purple-200 shadow-sm">
                <div className="text-center py-8">
                  <h3 className="text-2xl font-bold text-gray-900 mb-2">
                    Don&apos;t Miss Out on Premium Features! 🚀
                  </h3>
                  <p className="text-gray-600 mb-6 max-w-2xl mx-auto">
                    Renew your subscription today to regain access to unlimited atoms, 
                    full AI assistant, advanced analytics, and more premium features.
                  </p>
                  <div className="flex flex-col sm:flex-row justify-center gap-4">
                    <Button
                      onClick={handleBackToPayment}
                      className="bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-700 hover:to-indigo-700 text-white px-8 py-3 rounded-lg transition-all flex items-center justify-center gap-2"
                    >
                      🔄 Renew Subscriptions
                    </Button>
                    <Button
                      onClick={handleViewHistory}
                      className="border border-gray-300 bg-white text-gray-700 hover:bg-gray-50 px-8 py-3 rounded-lg transition-colors flex items-center justify-center gap-2"
                    >
                      📊 View Full History
                    </Button>
                  </div>
                </div>
              </Card>
            )} */}
          </div>
        </div>
      </div>
    </div>
  );
}

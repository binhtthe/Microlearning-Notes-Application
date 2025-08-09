"use client";

import React, { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Sidebar from "@/components/Sidebar";
import {
  PricingPlan,
  User,
  ActivePlan,
  UserProfileResponse,
} from "./types/payment";
import { getUserFromToken } from "./lib/auth";
import { PaymentAPI } from "./lib/payment-api";
import { UserAPI } from "./lib/user-api";

const PRICING_PLANS: PricingPlan[] = [
  {
    id: "free",
    name: "Free",
    price: 0,
    billingCycle: 1,
    description: "Perfect for getting started",
    features: ["Up to 100 atoms", "3 knowledge maps", "Community support"],
  },
  {
    id: "premium",
    name: "Premium",
    price: 5.99,
    billingCycle: 1,
    description: "Everything you need to excel",
    features: [
      "Unlimited atoms",
      "Unlimited knowledge maps",
      "Advanced analytics",
    ],
    popular: true,
  },
];

export default function PaymentPage() {
  const router = useRouter();
  const [billingCycle, setBillingCycle] = useState<"monthly" | "yearly">(
    "yearly"
  );
  const [user, setUser] = useState<User | null>(null);
  const [activePlans, setActivePlans] = useState<ActivePlan[]>([]);
  const [loading, setLoading] = useState(true);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [userProfile, setUserProfile] = useState<UserProfileResponse | null>(
    null
  );
  useEffect(() => {
    const initializeUser = async () => {
      try {
        const currentUser = getUserFromToken();
        if (!currentUser) {
          router.push("/login");
          return;
        }
        setUser(currentUser);
        await loadActivePlans(currentUser);
        await loadUserProfile(currentUser);

        // ✅ THÊM DÒNG NÀY: Check và downgrade nếu cần
        await checkUserStatusAndDowngrade(currentUser);
      } catch (error) {
        console.error("Error initializing user:", error);
      } finally {
        setLoading(false);
      }
    };
    initializeUser();
   const handlePaymentSuccess = async (event: Event) => {
      if (user) {
        console.log("🔄 Payment success detected, refreshing user data...");
        
        // Cast event to CustomEvent để access detail
        const customEvent = event as CustomEvent;
        if (customEvent?.detail?.transactionId) {
          console.log("📋 Transaction ID:", customEvent.detail.transactionId);
        }
        
        // Refresh user data
        await loadUserProfile(user);
        await loadActivePlans(user);
        
        console.log("✅ User data refreshed successfully");
      }
    };

    window.addEventListener("paymentSuccess", handlePaymentSuccess);

    return () => {
      window.removeEventListener("paymentSuccess", handlePaymentSuccess);
    };
  }, [router]);

  const loadUserProfile = async (currentUser: User) => {
    try {
      const userId = currentUser.userid || currentUser.sub;
      const profile = await UserAPI.getUserProfile(userId);
      setUserProfile(profile);
    } catch (error) {
      console.error("Error loading user profile:", error);
      // Fallback to token data if API fails
      setUserProfile(null);
    }
  };

  const loadActivePlans = async (currentUser: User) => {
    try {
      const userId = currentUser.userid || currentUser.sub;
      const result = await PaymentAPI.getUserActivePlans(userId);
      setActivePlans(result.activePlans);
    } catch (error) {
      console.error("Error loading active plans:", error);
    }
  };

  const checkUserStatusAndDowngrade = async (currentUser: User) => {
    try {
      const userId = currentUser.userid || currentUser.sub;
      const profile = await UserAPI.getUserProfile(userId);

      // Check nếu cần downgrade
      if (
        profile.daysUntilExpiry !== undefined &&
        profile.daysUntilExpiry <= 0 &&
        profile.role === "premium" &&
        profile.subscriptionTier !== "free"
      ) {
        console.log(`Auto-downgrading user ${userId} on payment page`);

        // Call downgrade API
        await UserAPI.downgradeUser(userId);

        // Reload active plans để update UI
        await loadActivePlans(currentUser);
      }
    } catch (error) {
      // Silent failure
      console.error("Auto-downgrade on payment page failed:", error);
    }
  };

  // Thay vì check user.role, chỉ dựa vào activePlans
  // Thay vì check user.role, chỉ dựa vào activePlans
  const isPlanActive = (planName: string): boolean => {
    if (!user) return planName.toLowerCase() === "free";

    if (planName.toLowerCase() === "free") {
      // ✅ SỬA: Dựa vào userProfile thay vì user.role
      const currentRole = userProfile?.role || user.role;
      return (
        currentRole === "basic" ||
        currentRole === "free" ||
        !activePlans.some(
          (plan) =>
            plan.subscriptionType.toLowerCase() === "premium" && plan.isActive
        )
      );
    }

    if (planName.toLowerCase() === "premium") {
      // ✅ SỬA: Dựa vào userProfile thay vì user.role
      const currentRole = userProfile?.role || user.role;
      return (
        currentRole === "premium" &&
        activePlans.some(
          (plan) =>
            plan.subscriptionType.toLowerCase() === "premium" && plan.isActive
        )
      );
    }

    return false;
  };

  const getPlanExpiryInfo = (planName: string): ActivePlan | null => {
    return (
      activePlans.find(
        (plan) => plan.subscriptionType.toLowerCase() === planName.toLowerCase()
      ) || null
    );
  };

  const getCurrentPlanName = (): string => {
    if (!user) return "Free";

    // ✅ SỬA: Dựa vào userProfile thay vì user.role
    const currentRole = userProfile?.role || user.role;

    // Nếu role là basic → return Free (override activePlans)
    if (currentRole === "basic" || currentRole === "free") {
      return "Free";
    }

    // Nếu role là premium → check activePlans để confirm
    if (currentRole === "premium") {
      const premiumPlan = activePlans.find(
        (plan) =>
          plan.subscriptionType.toLowerCase() === "premium" && plan.isActive
      );
      return premiumPlan ? "Premium" : "Free";
    }

    return "Free";
  };
  const handleManagePlan = () => {
    router.push("/payment/history");
  };

  const handleSelectPlan = (plan: PricingPlan) => {
    if (!user) {
      router.push("/login");
      return;
    }

    if (isPlanActive(plan.name)) {
      const expiryInfo = getPlanExpiryInfo(plan.name);
      const expiryDate = expiryInfo
        ? new Date(expiryInfo.expiryDate).toLocaleDateString()
        : "";

      alert(
        `You're already enjoying ${plan.name}! Subscription active until ${expiryDate}.`
      );
      return;
    }

    const params = new URLSearchParams({
      planId: plan.id,
      billingCycle,
    });
    router.push(`/payment/checkout?${params.toString()}`);
  };

  if (loading) {
    return (
      <div className="flex">
        <Sidebar
          sidebarCollapsed={sidebarCollapsed}
          setSidebarCollapsed={setSidebarCollapsed}
        />
        <div
          className={`flex-1 ${
            sidebarCollapsed ? "ml-20" : "ml-64"
          } transition-all`}
        >
          <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-slate-50 via-blue-50 to-indigo-50"></div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen bg-gradient-to-br from-slate-50 via-blue-50 to-indigo-50">
      <Sidebar
        sidebarCollapsed={sidebarCollapsed}
        setSidebarCollapsed={setSidebarCollapsed}
      />
      <div
        className={`flex-1 transition-all duration-300 ${
          sidebarCollapsed ? "ml-20" : "ml-64"
        }`}
      >
        <div className="py-12 px-6 max-w-6xl mx-auto">
          {/* Header Section */}
          <div className="text-center mb-16">
            {/* Manage Plan Section */}
            <div className="flex justify-center items-center gap-4 mb-8 flex-wrap">
              <div className="flex items-center gap-3 bg-white/60 backdrop-blur-sm rounded-full px-4 py-2 border border-gray-200/50">
                <div className="w-8 h-8 bg-gradient-to-r from-indigo-600 to-purple-600 rounded-full flex items-center justify-center text-white font-semibold text-sm">
                  U
                </div>
                <span className="text-sm text-gray-700 font-medium">
                  Current Plan: {getCurrentPlanName()}
                </span>
              </div>
              <button
                onClick={handleManagePlan}
                className="flex items-center gap-2 bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-700 hover:to-purple-700 text-white px-6 py-2 rounded-full transition-all duration-300 font-medium text-sm shadow-lg hover:shadow-xl hover:-translate-y-0.5"
              >
                <svg
                  className="w-4 h-4"
                  fill="currentColor"
                  viewBox="0 0 20 20"
                >
                  <path
                    fillRule="evenodd"
                    d="M11.49 3.17c-.38-1.56-2.6-1.56-2.98 0a1.532 1.532 0 01-2.286.948c-1.372-.836-2.942.734-2.106 2.106.54.886.061 2.042-.947 2.287-1.561.379-1.561 2.6 0 2.978a1.532 1.532 0 01.947 2.287c-.836 1.372.734 2.942 2.106 2.106a1.532 1.532 0 012.287.947c.379 1.561 2.6 1.561 2.978 0a1.533 1.533 0 012.287-.947c1.372.836 2.942-.734 2.106-2.106a1.533 1.533 0 01.947-2.287c1.561-.379 1.561-2.6 0-2.978a1.532 1.532 0 01-.947-2.287c.836-1.372-.734-2.942-2.106-2.106a1.532 1.532 0 01-2.287-.947zM10 13a3 3 0 100-6 3 3 0 000 6z"
                    clipRule="evenodd"
                  ></path>
                </svg>
                Manage Plan
              </button>
            </div>

            <h1 className="text-4xl font-semibold text-gray-800 mb-4">
              Choose the plan that fits you
            </h1>
            <p className="text-lg text-gray-600 mb-10">
              Select your preferred billing cycle and find the perfect solution
              for your needs
            </p>

            {/* Billing Toggle */}
            <div className="inline-flex bg-white rounded-full p-1 shadow-lg border border-gray-100">
              <button
                className={`relative px-6 py-3 rounded-full font-medium transition-all duration-300 ${
                  billingCycle === "yearly"
                    ? "bg-gradient-to-r from-indigo-600 to-purple-600 text-white shadow-md"
                    : "text-gray-600 hover:text-gray-800"
                }`}
                onClick={() => setBillingCycle("yearly")}
              >
                Yearly
                {billingCycle === "yearly" && (
                  <span className="absolute -top-2 -right-2 bg-teal-500 text-white text-xs px-2 py-1 rounded-full font-semibold">
                    Save 20%
                  </span>
                )}
              </button>
              <button
                className={`px-6 py-3 rounded-full font-medium transition-all duration-300 ${
                  billingCycle === "monthly"
                    ? "bg-gradient-to-r from-indigo-600 to-purple-600 text-white shadow-md"
                    : "text-gray-600 hover:text-gray-800"
                }`}
                onClick={() => setBillingCycle("monthly")}
              >
                Monthly
              </button>
            </div>
          </div>

          {/* Pricing Cards */}
          <div className="grid lg:grid-cols-2 gap-6 mb-16 max-w-4xl mx-auto">
            {PRICING_PLANS.map((plan) => {
              const isCurrentPlan = isPlanActive(plan.name);
              const expiryInfo = getPlanExpiryInfo(plan.name);
              const isPremiumActive = isPlanActive("Premium");
              const shouldShowCurrentPlanBadge =
                isCurrentPlan && (plan.name !== "Free" || !isPremiumActive);
              const shouldShowGetStartedButton =
                !isCurrentPlan &&
                !(plan.name === "Free") && // Free không bao giờ được click khi là current
                !isPremiumActive;

              const price =
                billingCycle === "yearly"
                  ? (plan.price * 12 * 0.8).toFixed(2)
                  : plan.price.toFixed(2);

              return (
                <div
                  key={plan.id}
                  className={`relative bg-white rounded-2xl px-3 py-4 shadow-lg border transition-all duration-300 hover:shadow-xl hover:-translate-y-1 flex flex-col h-full ${
                    plan.id === "free"
                      ? "border-emerald-200 bg-gradient-to-br from-emerald-50 to-teal-50"
                      : "border-indigo-200 bg-gradient-to-br from-indigo-50 to-purple-50"
                  }`}
                >
                  {/* Badge - CHỈ hiển thị khi thực sự là current plan */}
                  {shouldShowCurrentPlanBadge && (
                    <div className="absolute -top-3 right-6 bg-teal-500 text-white px-4 py-1 rounded-full text-sm font-semibold">
                      Current Plan
                    </div>
                  )}

                  {plan.popular && !isCurrentPlan && (
                    <div className="absolute -top-3 right-6 bg-gradient-to-r from-indigo-600 to-purple-600 text-white px-4 py-1 rounded-full text-sm font-semibold">
                      Most Popular
                    </div>
                  )}

                  {/* Plan Icon */}
                  <div
                    className={`w-12 h-12 rounded-full flex items-center justify-center text-xl mb-2 ${
                      plan.id === "free"
                        ? "bg-gradient-to-br from-emerald-400 to-teal-400"
                        : "bg-gradient-to-br from-indigo-500 to-purple-500"
                    }`}
                  >
                    {plan.id === "free" ? (
                      <span className="text-white">☮</span>
                    ) : (
                      <span className="text-white">🎯</span>
                    )}
                  </div>

                  {/* Plan Details */}
                  <div className="mb-3 flex-grow">
                    <h3 className="text-xl font-semibold text-gray-800 mb-2">
                      {plan.name}
                    </h3>
                    <p className="text-gray-600 text-sm mb-2 leading-relaxed">
                      {plan.description}
                    </p>

                    {/* Price */}
                    <div className="mb-3">
                      {plan.price === 0 ? (
                        <div className="text-sm text-gray-600 leading-relaxed">
                          No cost to get started
                        </div>
                      ) : (
                        <div>
                          <div className="flex items-baseline">
                            <span className="text-3xl font-bold text-gray-800">
                              ${price}
                            </span>
                            <span className="text-base text-gray-500 ml-1">
                              USD
                            </span>
                          </div>
                          <div className="text-xs text-gray-600 mt-1 leading-relaxed">
                            Per user, per month, billed{" "}
                            {billingCycle === "yearly" ? "annually" : "monthly"}
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Features */}
                    <div className="mb-3">
                      <h4 className="text-base font-semibold text-gray-800 mb-2">
                        Features included:
                      </h4>
                      <ul className="space-y-2">
                        {plan.features.map((feature, idx) => (
                          <li key={idx} className="flex items-center">
                            <div className="w-4 h-4 bg-gradient-to-r from-teal-400 to-blue-500 rounded-full flex items-center justify-center mr-2 flex-shrink-0">
                              <svg
                                className="w-2.5 h-2.5 text-white"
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
                            <span className="text-gray-700 text-sm leading-relaxed">
                              {feature}
                            </span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>

                  {/* Action Button */}
                  {shouldShowGetStartedButton && (
                    <button
                      onClick={() => handleSelectPlan(plan)}
                      className={`w-full py-2 px-3 rounded-lg font-medium transition-all duration-300 ${
                        plan.id === "free"
                          ? "bg-gradient-to-r from-emerald-500 to-teal-500 text-white hover:from-emerald-600 hover:to-teal-600 shadow-md hover:shadow-lg"
                          : "bg-gradient-to-r from-indigo-600 to-purple-600 text-white hover:from-indigo-700 hover:to-purple-700 shadow-md hover:shadow-lg"
                      }`}
                    >
                      Get Started →
                    </button>
                  )}

                  {/* Expiry Info - CHỈ hiển thị khi có thông tin hết hạn */}
                  {isCurrentPlan && expiryInfo && expiryInfo.expiryDate && (
                    <div className="mt-2 bg-gradient-to-r from-teal-50 to-emerald-50 border border-teal-200 rounded-lg p-2">
                      <div className="flex items-center">
                        <div className="w-5 h-5 bg-teal-100 rounded-full flex items-center justify-center mr-2">
                          <svg
                            className="w-3 h-3 text-teal-600"
                            fill="currentColor"
                            viewBox="0 0 20 20"
                          >
                            <path
                              fillRule="evenodd"
                              d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z"
                              clipRule="evenodd"
                            />
                          </svg>
                        </div>
                        <div>
                          <p className="font-semibold text-teal-800 text-xs">
                            Active until{" "}
                            {new Date(expiryInfo.expiryDate).toLocaleDateString(
                              "en-US"
                            )}
                          </p>
                          <p className="text-xs text-teal-600">
                            Thank you for trusting our service!
                          </p>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Ready Section */}
          <div className="text-center bg-white rounded-2xl p-8 shadow-lg">
            <h3 className="text-xl font-semibold text-gray-800 mb-3">
              Ready to Get Started?
            </h3>
            <p className="text-gray-600 mb-6">
              Choose the plan that best fits your needs and start your journey
              with us today.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

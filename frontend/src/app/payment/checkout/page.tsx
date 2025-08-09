"use client";

import React, {
  useState,
  useEffect,
  Suspense,
  useCallback,
  useRef,
} from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Sidebar from "@/components/Sidebar";
import { Card } from "../components/ui/Card";
import { StripeCheckout } from "../components/StripeCheckout";
import { PricingPlan, User } from "../types/payment";
import { getUserFromToken } from "../lib/auth";
import { UserAPI } from "../lib/user-api";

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

function CheckoutContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [user, setUser] = useState<User | null>(null);
  const [error, setError] = useState<string>("");
  const [paymentStep, setPaymentStep] = useState<
    "review" | "payment" | "processing"
  >("review");
  const [agreeToTerms, setAgreeToTerms] = useState(false);
  const [isProcessingPayment, setIsProcessingPayment] = useState(false);
  const [paymentCompleted, setPaymentCompleted] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const processedRef = useRef(false);
  const initializedRef = useRef(false);

  // Parse URL parameters
  const planId = searchParams.get("planId");
  const billingCycle =
    (searchParams.get("billingCycle") as "monthly" | "yearly") || "yearly";

  const selectedPlan = PRICING_PLANS.find((p) => p.id === planId);

  const checkUserStatusBeforeCheckout = useCallback(
    async (currentUser: User) => {
      try {
        const userId = currentUser.userid || currentUser.sub;
        const profile = await UserAPI.getUserProfile(userId);

        // Check nếu user expired và cần downgrade
        if (
          profile.daysUntilExpiry !== undefined &&
          profile.daysUntilExpiry <= 0 &&
          profile.role === "premium" &&
          profile.subscriptionTier !== "free"
        ) {
          console.log(
            `Auto-downgrading expired user ${userId} before checkout`
          );

          // Downgrade user
          await UserAPI.downgradeUser(userId);

          // Redirect về payment page với message
          router.push("/payment");
          return false; // Indicate checkout should be prevented
        }

        return true; // Checkout có thể continue
      } catch (error) {
        console.error("Auto-downgrade before checkout failed:", error);
        return true; // Continue checkout nếu check fails
      }
    },
    [router]
  );

  useEffect(() => {
    if (initializedRef.current) return;
    initializedRef.current = true;

    const initializeCheckout = async () => {
      const currentUser = getUserFromToken();
      if (!currentUser) {
        router.push("/login");
        return;
      }

      // Redirect if no plan selected
      if (!selectedPlan) {
        router.push("/payment");
        return;
      }

      // ✅ THÊM: Check user status before allowing checkout
      const canProceed = await checkUserStatusBeforeCheckout(currentUser);
      if (!canProceed) {
        return; // User was redirected, don't continue
      }

      setUser(currentUser);
    };

    initializeCheckout();
  }, [router, selectedPlan, checkUserStatusBeforeCheckout]); // ✅ THÊM dependency

  const calculatePrice = useCallback(() => {
    if (!selectedPlan || selectedPlan.price === 0) return 0;

    if (billingCycle === "yearly") {
      return selectedPlan.price * 12 * 0.8; // 20% discount
    }
    return selectedPlan.price;
  }, [selectedPlan, billingCycle]);

  const calculateSavings = useCallback(() => {
    if (!selectedPlan || billingCycle !== "yearly") return 0;
    const yearlyFullPrice = selectedPlan.price * 12;
    const yearlyDiscountPrice = yearlyFullPrice * 0.8;
    return yearlyFullPrice - yearlyDiscountPrice;
  }, [selectedPlan, billingCycle]);

  const formatCurrency = (amount: number) => {
    if (amount === 0) return "Free";
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: "USD",
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(amount);
  };

  // ✅ FIXED: Prevent double processing with better state management
  const handlePaymentSuccess = useCallback(
    (transactionId: string) => {
      // Prevent multiple success calls
      if (processedRef.current || isProcessingPayment || paymentCompleted) {
        if (process.env.NODE_ENV === "development") {
          console.log(
            "Payment already processed, ignoring duplicate success call"
          );
        }
        return;
      }

      processedRef.current = true;
      setIsProcessingPayment(true);
      setPaymentCompleted(true);
      setError("");
      setPaymentStep("processing");

      if (process.env.NODE_ENV === "development") {
        console.log("✅ Payment success handled, redirecting...");
      }

      // Redirect to success page after a short delay
      setTimeout(() => {
        router.push(`/payment/success?transactionId=${transactionId}`);
      }, 2000);
    },
    [router, isProcessingPayment, paymentCompleted]
  );

  // ✅ FIXED: Better error handling with state reset
  const handlePaymentError = useCallback((errorMessage: string) => {
    if (process.env.NODE_ENV === "development") {
      console.log("❌ Payment error:", errorMessage);
    }

    setError(errorMessage);
    setPaymentStep("review");
    setIsProcessingPayment(false);
    setPaymentCompleted(false);
    processedRef.current = false;
  }, []);

  // ✅ Cleanup on unmount
  useEffect(() => {
    return () => {
      processedRef.current = false;
      setIsProcessingPayment(false);
      setPaymentCompleted(false);
      initializedRef.current = false;
    };
  }, []);

  // Show loading state while initializing
  if (!user || !selectedPlan) {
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
          <div className="min-h-screen flex items-center justify-center">
            <div className="text-center">
              <div className="animate-spin rounded-full h-12 w-12 border-3 border-blue-200 border-t-blue-600 mx-auto mb-4"></div>
              <p className="text-gray-600">Loading checkout...</p>
            </div>
          </div>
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
        <div className="py-8 px-6">
          <div className="max-w-6xl mx-auto">
            {/* Progress Steps */}
            <div className="flex items-center justify-center mb-8">
              <div className="flex items-center space-x-4">
                <div className="flex items-center justify-center w-8 h-8 rounded-full bg-blue-600 text-white font-medium text-sm">
                  1
                </div>
                <span className="text-sm font-medium text-blue-600">
                  Personal Details
                </span>

                <div className="w-12 h-0.5 bg-blue-600"></div>

                <div className="flex items-center justify-center w-8 h-8 rounded-full bg-blue-600 text-white font-medium text-sm">
                  2
                </div>
                <span className="text-sm font-medium text-blue-600">
                  Payment
                </span>

                <div className="w-12 h-0.5 bg-gray-300"></div>

                <div className="flex items-center justify-center w-8 h-8 rounded-full bg-gray-300 text-white font-medium text-sm">
                  3
                </div>
                <span className="text-sm font-medium text-gray-400">
                  Complete
                </span>
              </div>
            </div>

            {paymentStep === "processing" ? (
              <div className="text-center py-12">
                <div className="animate-spin rounded-full h-16 w-16 border-4 border-blue-200 border-t-blue-600 mx-auto mb-6"></div>
                <h2 className="text-2xl font-bold text-gray-900 mb-4">
                  Processing Payment...
                </h2>
                <p className="text-gray-600">
                  Please wait while we process your payment.
                </p>
              </div>
            ) : (
              <div className="grid lg:grid-cols-3 gap-8">
                {/* Main Content */}
                <div className="lg:col-span-2">
                  <h1 className="text-2xl font-bold text-gray-900 mb-10">
                    Checkout
                  </h1>

                  {/* Subscription Hold Notice */}
                  <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4 mb-6 flex items-start space-x-3">
                    <div className="bg-yellow-400 rounded-full p-1 mt-0.5">
                      <svg
                        className="w-4 h-4 text-white"
                        fill="currentColor"
                        viewBox="0 0 20 20"
                      >
                        <path
                          fillRule="evenodd"
                          d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a1 1 0 000 2v3a1 1 0 001 1h1a1 1 0 100-2v-3a1 1 0 00-1-1H9z"
                          clipRule="evenodd"
                        />
                      </svg>
                    </div>
                    <div>
                      <h3 className="font-semibold text-yellow-800">
                        Your Subscription is on Hold
                      </h3>
                      <p className="text-sm text-yellow-700">
                        We&apos;ll hold your {selectedPlan.name} plan selection
                        until payment is complete. If you have any questions,
                        we&apos;ll get back to you.
                      </p>
                    </div>
                  </div>

                  {/* Account Information */}
                  <Card className="p-6 mb-6 bg-white">
                    <h2 className="text-lg font-semibold text-gray-900 mb-8">
                      Account Information
                    </h2>

                    <div className="bg-green-50 border border-green-200 rounded-lg p-4 mb-6 flex items-center space-x-3">
                      <div className="bg-green-500 rounded-full p-1">
                        <svg
                          className="w-4 h-4 text-white"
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
                      <p className="text-green-800 font-medium">
                        Account verified! Ready to upgrade to{" "}
                        {selectedPlan.name}.
                      </p>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">
                          Full Name
                        </label>
                        <input
                          type="text"
                          value={`${user.firstname || ""} ${
                            user.lastname || ""
                          }`.trim()}
                          className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-blue-500 focus:border-blue-500 bg-gray-50"
                          readOnly
                        />
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">
                          Email
                        </label>
                        <input
                          type="email"
                          value={user.email || ""}
                          className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-blue-500 focus:border-blue-500 bg-gray-50"
                          readOnly
                        />
                      </div>
                    </div>
                  </Card>

                  {/* Payment Detail */}
                  <Card className="p-6 mb-6 bg-white">
                    <h2 className="text-lg font-semibold text-gray-900 mb-8">
                      Payment Detail
                    </h2>
                    <p className="text-sm text-gray-600 mb-6">
                      Complete your payment below using your preferred payment
                      method.
                    </p>

                    {/* ✅ FIXED: Always render StripeCheckout, use disabled prop instead of conditional rendering */}
                    <div className="py-4">
                      <StripeCheckout
                        amount={calculatePrice()}
                        subscriptionType={selectedPlan.name}
                        billingCycle={billingCycle === "yearly" ? 12 : 1}
                        user={user}
                        onSuccess={handlePaymentSuccess}
                        onError={handlePaymentError}
                        disabled={
                          !agreeToTerms ||
                          isProcessingPayment ||
                          paymentCompleted
                        }
                      />
                    </div>
                  </Card>

                  {/* Cancellation Policy */}
                  <Card className="p-6 mb-6 bg-white">
                    <div className="flex items-start space-x-2">
                      <div className="bg-yellow-100 rounded-full p-2 mt-0.5">
                        <svg
                          className="w-5 h-5 text-yellow-600"
                          fill="currentColor"
                          viewBox="0 0 20 20"
                        >
                          <path
                            fillRule="evenodd"
                            d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a1 1 0 000 2v3a1 1 0 001 1h1a1 1 0 100-2v-3a1 1 0 00-1-1H9z"
                            clipRule="evenodd"
                          />
                        </svg>
                      </div>
                      <div>
                        <h3 className="font-semibold text-gray-900 mb-3">
                          Cancellation Policy
                        </h3>
                        <p className="text-sm text-gray-600 mb-3">
                          You can cancel your subscription at any time. If you
                          cancel, your subscription will remain active until the
                          end of your current billing period. No refunds will be
                          provided for partial billing periods, but you&apos;ll
                          retain access to all premium features until
                          expiration.
                        </p>
                      </div>
                    </div>
                  </Card>

                  {/* Terms Agreement */}
                  <div className="flex items-start space-x-3 mb-6">
                    <input
                      type="checkbox"
                      id="terms"
                      checked={agreeToTerms}
                      onChange={(e) => setAgreeToTerms(e.target.checked)}
                      className="mt-1 h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded"
                      disabled={isProcessingPayment || paymentCompleted}
                    />
                    <label htmlFor="terms" className="text-sm text-gray-600">
                      I agree to the{" "}
                      <a href="#" className="text-blue-600 hover:underline">
                        Terms & Conditions
                      </a>{" "}
                      and{" "}
                      <a href="#" className="text-blue-600 hover:underline">
                        Privacy Policy
                      </a>
                    </label>
                  </div>

                  {/* Error Message */}
                  {error && (
                    <div className="mb-4 p-4 bg-red-50 border border-red-200 rounded-lg">
                      <div className="flex items-center justify-between">
                        <p className="text-sm text-red-700">{error}</p>
                        <button
                          onClick={() => setError("")}
                          className="text-red-400 hover:text-red-600"
                        >
                          <svg
                            className="w-4 h-4"
                            fill="none"
                            stroke="currentColor"
                            viewBox="0 0 24 24"
                          >
                            <path
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              strokeWidth={2}
                              d="M6 18L18 6M6 6l12 12"
                            />
                          </svg>
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                {/* Summary Sidebar */}
                <div className="lg:col-span-1">
                  <Card className="p-6 sticky top-6 bg-white">
                    <h2 className="text-lg font-semibold text-gray-900 mb-4">
                      Summary
                    </h2>

                    <div className="space-y-4 mb-6">
                      <div className="flex justify-between text-sm">
                        <span className="text-gray-600">Service:</span>
                        <span className="font-medium">{selectedPlan.name}</span>
                      </div>
                      <div className="flex justify-between text-sm">
                        <span className="text-gray-600">Billing:</span>
                        <span className="font-medium capitalize">
                          {billingCycle}
                        </span>
                      </div>
                      <div className="flex justify-between text-sm">
                        <span className="text-gray-600">Plan Features:</span>
                        <span className="font-medium text-right">
                          {selectedPlan.features.length} features
                        </span>
                      </div>
                    </div>

                    <div className="border-t pt-8">
                      <h3 className="font-semibold text-gray-900 mb-7">
                        Price Details
                      </h3>

                      <div className="space-y-2 mb-4">
                        <div className="flex justify-between text-sm">
                          <span className="text-gray-600">
                            {selectedPlan.name} subscription
                          </span>
                          <span className="font-medium">
                            {billingCycle === "yearly"
                              ? formatCurrency(selectedPlan.price * 12)
                              : formatCurrency(selectedPlan.price)}
                          </span>
                        </div>

                        {billingCycle === "yearly" && (
                          <div className="flex justify-between text-sm">
                            <span className="text-gray-600">
                              Yearly discount (20%)
                            </span>
                            <span className="font-medium text-green-600">
                              -{formatCurrency(calculateSavings())}
                            </span>
                          </div>
                        )}
                      </div>

                      {billingCycle === "yearly" && calculateSavings() > 0 && (
                        <div className="text-xs text-green-600 bg-green-50 p-2 rounded-lg mb-4">
                          💰 You save {formatCurrency(calculateSavings())} with
                          yearly billing!
                        </div>
                      )}

                      <div className="border-t pt-3">
                        <div className="flex justify-between items-center">
                          <span className="text-lg font-bold text-gray-900">
                            Total
                          </span>
                          <div className="text-right">
                            <span className="text-sm text-gray-600 mr-1">
                              USD
                            </span>
                            <span className="text-xl font-bold text-gray-900">
                              {formatCurrency(calculatePrice())}
                            </span>
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Account Info */}
                    <div className="border-t pt-8 mt-10">
                      <h3 className="font-semibold text-gray-900 mb-7 text-sm">
                        Account
                      </h3>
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
                          <p className="text-gray-600 text-xs">{user.email}</p>
                        </div>
                      </div>
                    </div>
                  </Card>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export default function CheckoutPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen bg-gradient-to-br from-slate-50 via-blue-50 to-indigo-50">
          <div className="w-64">
            {" "}
            {/* Placeholder for sidebar */}
            <div className="animate-pulse bg-gray-200 h-full"></div>
          </div>
          <div className="flex-1 ml-64">
            <div className="min-h-screen flex items-center justify-center">
              <div className="text-center">
                <div className="animate-spin rounded-full h-12 w-12 border-3 border-blue-200 border-t-blue-600 mx-auto mb-4"></div>
                <p className="text-gray-600">Loading checkout...</p>
              </div>
            </div>
          </div>
        </div>
      }
    >
      <CheckoutContent />
    </Suspense>
  );
}

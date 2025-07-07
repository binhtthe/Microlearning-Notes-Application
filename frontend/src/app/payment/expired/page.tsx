// app/payment/expired/page.tsx - TRANG MỚI
'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { PaymentAPI } from '../lib/payment-api';
import { ExpiredPlan, User } from '../types/payment';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { getUserFromToken } from '../lib/auth';

export default function ExpiredPlansPage() {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [expiredPlans, setExpiredPlans] = useState<ExpiredPlan[]>([]);
  const [loading, setLoading] = useState(true);
  const [totalExpiredPlans, setTotalExpiredPlans] = useState(0);

  // Helper functions
  const formatCurrency = (amount: number, currency: string = 'USD'): string => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: currency,
    }).format(amount);
  };

  const formatDate = (dateString: string): string => {
    return new Intl.DateTimeFormat('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(dateString));
  };

  const getExpiryBadgeColor = (daysExpired: number): string => {
    if (daysExpired <= 7) {
      return 'bg-yellow-100 text-yellow-800 border-yellow-200';
    } else if (daysExpired <= 30) {
      return 'bg-orange-100 text-orange-800 border-orange-200';
    } else {
      return 'bg-red-100 text-red-800 border-red-200';
    }
  };

  useEffect(() => {
    const currentUser = getUserFromToken();
    if (!currentUser) {
      router.push('/login');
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
      console.error('Error loading expired plans:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleRenewPlan = (plan: ExpiredPlan) => {
    // Redirect to payment page with the plan info
    const params = new URLSearchParams({
      planId: plan.subscriptionType.toLowerCase(),
      billingCycle: plan.billingCycle === 1 ? 'monthly' : 'yearly',
      renewal: 'true'
    });
    
    router.push(`/payment/checkout?${params.toString()}`);
  };

  const handleViewHistory = () => {
    router.push('/payment/history');
  };

  const handleBackToPayment = () => {
    router.push('/payment');
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-red-50 via-white to-orange-50 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-red-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Loading expired plans...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-red-50 via-white to-orange-50 py-8">
      <div className="max-w-6xl mx-auto px-4">
        {/* Header */}
        <div className="mb-8">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h1 className="text-3xl font-bold text-gray-900 mb-2">
                📅 Expired Subscriptions
              </h1>
              <p className="text-gray-600">
                View and renew your expired subscription plans
              </p>
            </div>
            <div className="flex gap-3">
              <Button
                onClick={handleViewHistory}
                variant="outline"
              >
                📊 Payment History
              </Button>
              <Button
                onClick={handleBackToPayment}
                variant="primary"
              >
                ⬆️ Upgrade Plans
              </Button>
            </div>
          </div>
          
          {user && (
            <p className="text-gray-600">
              Expired plans for <span className="font-medium">{user.email}</span>
            </p>
          )}
        </div>

        {/* Summary Card */}
        <Card className="mb-8 bg-gradient-to-r from-red-50 to-orange-50 border-red-200">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-4">
              <div className="w-16 h-16 bg-red-100 rounded-full flex items-center justify-center">
                <span className="text-2xl">⏰</span>
              </div>
              <div>
                <h2 className="text-xl font-bold text-gray-900">
                  {totalExpiredPlans} Expired Plan{totalExpiredPlans !== 1 ? 's' : ''}
                </h2>
                <p className="text-gray-600">
                  {totalExpiredPlans > 0 
                    ? 'Renew your subscriptions to regain access to premium features'
                    : 'All your subscriptions are active!'
                  }
                </p>
              </div>
            </div>
            {totalExpiredPlans > 0 && (
              <Button
                onClick={handleBackToPayment}
                variant="primary"
                className="bg-red-600 hover:bg-red-700"
              >
                🔄 Renew All
              </Button>
            )}
          </div>
        </Card>

        {/* Expired Plans List */}
        {expiredPlans.length === 0 ? (
          <Card className="text-center py-16">
            <div className="w-20 h-20 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-6">
              <svg className="w-10 h-10 text-green-600" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
              </svg>
            </div>
            <h3 className="text-2xl font-bold text-gray-900 mb-2">
              🎉 No Expired Plans!
            </h3>
            <p className="text-gray-600 mb-6">
              All your subscriptions are currently active. Keep enjoying our premium features!
            </p>
            <div className="flex justify-center space-x-3">
              <Button onClick={handleViewHistory} variant="outline">
                View Payment History
              </Button>
              <Button onClick={handleBackToPayment} variant="primary">
                Explore More Plans
              </Button>
            </div>
          </Card>
        ) : (
          <div className="space-y-6">
            {expiredPlans.map((plan) => (
              <Card key={plan.transactionId} className="hover:shadow-lg transition-shadow duration-200 border-l-4 border-l-red-500">
                <div className="flex items-center justify-between">
                  <div className="flex-1">
                    {/* Plan Header */}
                    <div className="flex items-center space-x-4 mb-4">
                      <div className="w-12 h-12 bg-red-100 rounded-lg flex items-center justify-center">
                        <span className="text-red-600 font-bold text-lg">
                          {plan.subscriptionType.charAt(0)}
                        </span>
                      </div>
                      <div>
                        <h3 className="text-xl font-bold text-gray-900">
                          {plan.subscriptionType} Plan
                        </h3>
                        <p className="text-gray-600">
                          {plan.billingCycle === 1 ? 'Monthly' : 'Yearly'} subscription
                        </p>
                      </div>
                      <div className={`px-3 py-1 rounded-full text-sm font-medium border ${getExpiryBadgeColor(plan.daysExpired)}`}>
                        ⚠️ Expired {plan.daysExpired} day{plan.daysExpired !== 1 ? 's' : ''} ago
                      </div>
                    </div>

                    {/* Plan Details Grid */}
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-4">
                      <div>
                        <label className="text-xs font-medium text-gray-500 uppercase tracking-wider">
                          Original Amount
                        </label>
                        <p className="text-lg font-semibold text-gray-900">
                          {formatCurrency(plan.amount)}
                        </p>
                      </div>
                      
                      <div>
                        <label className="text-xs font-medium text-gray-500 uppercase tracking-wider">
                          Purchase Date
                        </label>
                        <p className="text-sm font-medium text-gray-900">
                          {formatDate(plan.completedAt)}
                        </p>
                      </div>
                      
                      <div>
                        <label className="text-xs font-medium text-gray-500 uppercase tracking-wider">
                          Expired Date
                        </label>
                        <p className="text-sm font-medium text-red-600">
                          {formatDate(plan.expiryDate)}
                        </p>
                      </div>
                      
                      <div>
                        <label className="text-xs font-medium text-gray-500 uppercase tracking-wider">
                          Transaction ID
                        </label>
                        <p className="text-xs font-mono text-gray-600">
                          {plan.transactionId.slice(-12)}...
                        </p>
                      </div>
                    </div>

                    {/* Expiry Warning */}
                    <div className="bg-red-50 border border-red-200 rounded-lg p-4 mb-4">
                      <div className="flex items-start">
                        <svg className="w-5 h-5 text-red-500 mr-3 mt-0.5" fill="currentColor" viewBox="0 0 20 20">
                          <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7 4a1 1 0 11-2 0 1 1 0 012 0zm-1-9a1 1 0 00-1 1v4a1 1 0 102 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
                        </svg>
                        <div>
                          <h4 className="text-sm font-medium text-red-800">Subscription Expired</h4>
                          <p className="text-sm text-red-700 mt-1">
                            Your {plan.subscriptionType} subscription expired {plan.daysExpired} day{plan.daysExpired !== 1 ? 's' : ''} ago. 
                            Renew now to regain access to premium features.
                          </p>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Action Buttons */}
                  <div className="flex flex-col space-y-3 ml-6">
                    {plan.canRenew && (
                      <Button
                        onClick={() => handleRenewPlan(plan)}
                        variant="primary"
                        className="bg-red-600 hover:bg-red-700 min-w-[140px]"
                      >
                        🔄 Renew Plan
                      </Button>
                    )}
                    
                    <Button
                      onClick={handleBackToPayment}
                      variant="outline"
                      className="min-w-[140px]"
                    >
                      ⬆️ Upgrade
                    </Button>
                  </div>
                </div>
              </Card>
            ))}
          </div>
        )}

        {/* Bottom CTA */}
        {expiredPlans.length > 0 && (
          <Card className="mt-8 bg-gradient-to-r from-purple-50 to-indigo-50 border-purple-200">
            <div className="text-center py-8">
              <h3 className="text-2xl font-bold text-gray-900 mb-2">
                Don&apos;t Miss Out on Premium Features! 🚀
              </h3>
              <p className="text-gray-600 mb-6 max-w-2xl mx-auto">
                Renew your subscription today to regain access to unlimited atoms, 
                full AI assistant, advanced analytics, and more premium features.
              </p>
              <div className="flex justify-center space-x-4">
                <Button
                  onClick={handleBackToPayment}
                  variant="primary"
                  size="lg"
                  className="bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-700 hover:to-indigo-700"
                >
                  🔄 Renew Subscriptions
                </Button>
                <Button
                  onClick={handleViewHistory}
                  variant="outline"
                  size="lg"
                >
                  📊 View Full History
                </Button>
              </div>
            </div>
          </Card>
        )}
      </div>
    </div>
  );
}
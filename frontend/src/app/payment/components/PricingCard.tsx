// components/PricingCard.tsx
'use client';

import React from 'react';
import { PricingPlan } from '../types/payment';

interface PricingCardProps {
  plan: PricingPlan;
  billingCycle: 'monthly' | 'yearly';
  onSelectPlan: (plan: PricingPlan) => void;
  loading?: boolean;
}

export const PricingCard: React.FC<PricingCardProps> = ({
  plan,
  billingCycle,
  onSelectPlan,
  loading = false
}) => {
  const isYearly = billingCycle === 'yearly';
  const monthlyPrice = plan.price;
  
  // Calculate prices properly
  const getDisplayPrice = () => {
    if (plan.price === 0) return 0;
    if (isYearly) {
      // Yearly price with 20% discount
      return (monthlyPrice * 12 * 0.8);
    }
    return monthlyPrice;
  };

  const formatCurrency = (amount: number) => {
    if (amount === 0) return 'Free';
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    }).format(amount);
  };

  const getSavingsAmount = () => {
    if (isYearly && plan.price > 0) {
      const yearlyFullPrice = monthlyPrice * 12;
      const yearlyDiscountPrice = yearlyFullPrice * 0.8;
      return yearlyFullPrice - yearlyDiscountPrice;
    }
    return 0;
  };

  const isCurrentPlan = plan.id === 'free';
  const isPopular = plan.popular;

  return (
    <div className={`relative bg-white rounded-3xl shadow-xl border-2 transition-all duration-300 hover:shadow-2xl hover:scale-105 ${
      isPopular ? 'border-indigo-500 ring-4 ring-indigo-100' : 'border-gray-200'
    } ${isCurrentPlan ? 'ring-4 ring-green-100 border-green-300' : ''}`}>
      
      {/* Popular Badge */}
      {isPopular && (
        <div className="absolute -top-4 left-1/2 transform -translate-x-1/2">
          <span className="bg-gradient-to-r from-indigo-600 to-purple-600 text-white px-6 py-2 rounded-full text-sm font-semibold shadow-lg">
            ⭐ Most Popular
          </span>
        </div>
      )}

      {/* Current Plan Badge */}
      {isCurrentPlan && (
        <div className="absolute -top-4 left-1/2 transform -translate-x-1/2">
          <span className="bg-green-500 text-white px-6 py-2 rounded-full text-sm font-semibold shadow-lg">
            Current Plan
          </span>
        </div>
      )}

      <div className="p-8">
        {/* Plan Name */}
        <div className="text-center mb-6">
          <h3 className="text-2xl font-bold text-gray-900 mb-2">{plan.name}</h3>
          <p className="text-gray-600">{plan.description}</p>
        </div>

        {/* Pricing */}
        <div className="text-center mb-8">
          {plan.price === 0 ? (
            <div className="flex items-baseline justify-center">
              <span className="text-5xl font-bold text-gray-900">Free</span>
            </div>
          ) : (
            <>
              <div className="flex items-baseline justify-center mb-2">
                <span className="text-5xl font-bold text-gray-900">
                  {formatCurrency(getDisplayPrice())}
                </span>
                <span className="text-xl text-gray-500 ml-2">
                  /{isYearly ? 'year' : 'month'}
                </span>
              </div>
              
              <div className="text-sm text-gray-500">
                {isYearly ? (
                  <div>
                    <div>Per {plan.name.toLowerCase()}, billed annually</div>
                    {getSavingsAmount() > 0 && (
                      <div className="text-green-600 font-semibold mt-1 flex items-center justify-center">
                        <svg className="w-4 h-4 mr-1" fill="currentColor" viewBox="0 0 20 20">
                          <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                        </svg>
                        Save {formatCurrency(getSavingsAmount())}/year
                      </div>
                    )}
                  </div>
                ) : (
                  `Per ${plan.name.toLowerCase()}, billed monthly`
                )}
              </div>
            </>
          )}
        </div>

        {/* Features */}
        <div className="mb-8">
          <h4 className="font-semibold text-gray-900 text-center mb-4">
           What&apos;s included:
          </h4>
          <ul className="space-y-3">
            {plan.features.map((feature, index) => (
              <li key={index} className="flex items-start">
                <svg className="w-5 h-5 text-green-500 mr-3 mt-0.5 flex-shrink-0" fill="currentColor" viewBox="0 0 20 20">
                  <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                </svg>
                <span className="text-gray-700 leading-relaxed">{feature}</span>
              </li>
            ))}
          </ul>
        </div>

        {/* CTA Buttons */}
        <div className="space-y-3">
          <button
            onClick={() => onSelectPlan(plan)}
            disabled={loading || isCurrentPlan}
            className={`w-full py-4 px-6 rounded-xl font-semibold transition-all duration-300 ${
              isCurrentPlan
                ? 'bg-green-100 text-green-800 cursor-not-allowed'
                : isPopular
                ? 'bg-gradient-to-r from-indigo-600 to-purple-600 text-white hover:from-indigo-700 hover:to-purple-700 shadow-lg hover:shadow-xl transform hover:scale-105'
                : 'bg-gray-900 text-white hover:bg-gray-800 shadow-lg hover:shadow-xl transform hover:scale-105'
            } ${loading ? 'opacity-50 cursor-not-allowed' : ''}`}
          >
            {loading ? (
              <div className="flex items-center justify-center">
                <svg className="animate-spin -ml-1 mr-3 h-5 w-5 text-white" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                </svg>
                Creating payment...
              </div>
            ) : isCurrentPlan ? (
              'Current Plan'
            ) : plan.price === 0 ? (
              'Get Started'
            ) : (
              'Sign up'
            )}
          </button>

          {!isCurrentPlan && (
            <button
              className="w-full py-3 px-6 rounded-xl font-medium text-gray-600 hover:text-gray-900 hover:bg-gray-50 transition-all duration-300 border border-gray-200"
              onClick={() => window.open('/learn-more', '_blank')}
            >
              Learn more
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
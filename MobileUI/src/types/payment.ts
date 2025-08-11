/**
 * Payment Types for Mobile App
 * 
 * These types are adapted from the web frontend payment types
 * but optimized for mobile app usage patterns.
 */
// test
// User data structure matching mobile app's AuthContext
export interface User {
  userid: string;
  email: string;
  firstname: string;
  lastname: string;
  role: string;
  fullName?: string;
}

// Payment transaction status enum
export enum PaymentStatus {
  Pending = "Pending",
  Processing = "Processing", 
  Completed = "Completed",
  Failed = "Failed",
  Cancelled = "Cancelled",
  Refunded = "Refunded"
}

// Payment transaction interface
export interface PaymentTransaction {
  transactionId: string;
  userId: string;
  orderId: string;
  amount: number;
  currency: string;
  paymentMethod: string;
  status: PaymentStatus;
  vnpTxnRef: string;
  vnpTransactionNo: string;
  vnpResponseCode: string;
  vnpOrderInfo: string;
  createdAt: string;
  updatedAt?: string;
  completedAt?: string;
  failureReason?: string;
  subscriptionType: string;
  billingCycle: number;
}

// Subscription information
export interface SubscriptionInfo {
  subscriptionType: string;
  billingCycle: number;
  amount: number;
  completedAt?: string;
  expiryDate?: string;
  isActive: boolean;
}

// Active plan information
export interface ActivePlan {
  subscriptionType: string;
  isActive: boolean;
  expiryDate: string;
  daysUntilExpiry: number;
  transactionId: string;
}

// Payment statistics
export interface PaymentStats {
  totalTransactions: number;
  totalAmount: number;
  completedTransactions: number;
  failedTransactions: number;
  pendingTransactions: number;
  currency: string;
}

// Expired plan information
export interface ExpiredPlan {
  subscriptionType: string;
  billingCycle: number;
  amount: number;
  expiryDate: string;
  transactionId: string;
  daysSinceExpiry: number;
}

// API Response types
export interface UserActivePlansResponse {
  activePlans: ActivePlan[];
}

export interface UserExpiredPlansResponse {
  expiredPlans: ExpiredPlan[];
  totalExpiredPlans: number;
}

export interface UserSubscriptionsResponse {
  subscriptions: SubscriptionInfo[];
}

// User profile response
export interface UserProfileResponse {
  userId: string;
  email: string;
  firstName: string;
  lastName: string;
  role: string;
  subscriptionTier: string;
  subscriptionExpiry: string;
  isActive: boolean;
  daysUntilExpiry?: number;
}

// Pricing plan (for display purposes only - no payment processing)
export interface PricingPlan {
  id: string;
  name: string;
  price: number;
  billingCycle: number; // 1 = monthly, 12 = yearly
  description: string;
  features: string[];
  popular?: boolean;
}

// Filter types for payment history
export type PaymentFilter = "all" | "completed" | "failed" | "pending";

// Constants
export const UserRoles = {
  Basic: 'basic',
  Premium: 'premium',
  Teams: 'teams',
  Free: 'free'
} as const;

export const SubscriptionTiers = {
  Free: 'free',
  Premium: 'premium', 
  Teams: 'teams'
} as const;

// Utility type for API responses
export interface ApiResponse<T> {
  data: T | null;
  error: Error | null;
  status: number;
}

// Payment status color mapping for UI
export const PaymentStatusColors = {
  [PaymentStatus.Completed]: {
    bg: '#dcfce7',
    text: '#166534',
    border: '#bbf7d0'
  },
  [PaymentStatus.Pending]: {
    bg: '#fef3c7',
    text: '#92400e',
    border: '#fde68a'
  },
  [PaymentStatus.Processing]: {
    bg: '#dbeafe',
    text: '#1e40af',
    border: '#bfdbfe'
  },
  [PaymentStatus.Failed]: {
    bg: '#fee2e2',
    text: '#dc2626',
    border: '#fecaca'
  },
  [PaymentStatus.Cancelled]: {
    bg: '#f3f4f6',
    text: '#6b7280',
    border: '#d1d5db'
  },
  [PaymentStatus.Refunded]: {
    bg: '#f0f9ff',
    text: '#0369a1',
    border: '#bae6fd'
  }
} as const;

// Helper functions for formatting
export const formatCurrency = (amount: number, currency: string = 'USD'): string => {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: currency,
  }).format(amount);
};

export const formatDate = (dateString: string): string => {
  return new Date(dateString).toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
};

export const formatDateTime = (dateString: string): string => {
  return new Date(dateString).toLocaleString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
};

// Calculate expiry date based on completion date and billing cycle
export const calculateExpiryDate = (completedAt: string, billingCycle: number): string => {
  const completedDate = new Date(completedAt);
  const expiryDate = new Date(completedDate);
  expiryDate.setMonth(expiryDate.getMonth() + billingCycle);
  return expiryDate.toISOString();
};

// Check if a transaction can be deleted (only certain statuses)
export const canDeleteTransaction = (transaction: PaymentTransaction): boolean => {
  return [
    PaymentStatus.Pending,
    PaymentStatus.Failed,
    PaymentStatus.Cancelled
  ].includes(transaction.status);
};

// Get days until expiry
export const getDaysUntilExpiry = (expiryDate: string): number => {
  const expiry = new Date(expiryDate);
  const now = new Date();
  const diffTime = expiry.getTime() - now.getTime();
  const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
  return diffDays;
};

// Check if subscription is expiring soon (within 7 days)
export const isExpiringSoon = (expiryDate: string): boolean => {
  const daysUntilExpiry = getDaysUntilExpiry(expiryDate);
  return daysUntilExpiry <= 7 && daysUntilExpiry > 0;
};

// Check if subscription is expired
export const isExpired = (expiryDate: string): boolean => {
  return getDaysUntilExpiry(expiryDate) <= 0;
};

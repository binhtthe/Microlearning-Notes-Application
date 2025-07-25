// app/payment/types/payment.ts

export interface User {
  sub: string;
  userid: string;
  email: string;
  firstname: string;
  lastname: string;
  role: string;
  nbf: number;
  exp: number;
  iat: number;
  avatar?: string;
}

export interface PricingPlan {
  id: string;
  name: string;
  price: number;
  billingCycle: number; // 1 = monthly, 12 = yearly
  description: string;
  features: string[];
  popular?: boolean;
}

export interface CreatePaymentRequest {
  userId: string;
  amount: number;
  subscriptionType: string;
  billingCycle: number;
}

export interface ActivePlan {
  subscriptionType: string;
  isActive: boolean;
  expiryDate: string;
  daysUntilExpiry: number;
  transactionId: string;
}

export interface UserActivePlansResponse {
  activePlans: ActivePlan[];
}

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

export enum PaymentStatus {
  Pending = "Pending",
  Processing = "Processing",
  Completed = "Completed",
  Failed = "Failed",
  Cancelled = "Cancelled",
  Refunded = "Refunded"
}

export interface SubscriptionInfo {
  subscriptionType: string;
  billingCycle: number;
  amount: number;
  completedAt?: string;
  expiryDate?: string;
  isActive: boolean;
}

export interface PaymentStats {
  userId: string;
  totalTransactions: number;
  completedTransactions: number;
  failedTransactions: number;
  pendingTransactions: number;
  totalAmountSpent: number;
  activeSubscriptions: number;
  firstPaymentDate?: string;
  lastPaymentDate?: string;
}

export interface VnPayCallbackParams {
  vnp_Amount?: string;
  vnp_BankCode?: string;
  vnp_BankTranNo?: string;
  vnp_CardType?: string;
  vnp_OrderInfo?: string;
  vnp_PayDate?: string;
  vnp_ResponseCode?: string;
  vnp_TmnCode?: string;
  vnp_TransactionNo?: string;
  vnp_TransactionStatus?: string;
  vnp_TxnRef?: string;
  vnp_SecureHash?: string;
}

export interface UserProfile {
  userId: string;
  email: string;
  firstName: string;
  lastName: string;
  role: 'basic' | 'premium' | 'teams';
  subscriptionTier: 'free' | 'premium' | 'teams';
  subscriptionExpiry: string;
  isActive: boolean;
  daysUntilExpiry?: number;
}

export interface ExpiredPlan {
  transactionId: string;
  subscriptionType: string;
  billingCycle: number;
  amount: number;
  completedAt: string;
  expiryDate: string;
  daysExpired: number;
  isExpired: boolean;
  canRenew: boolean;
}

export interface ExpiredPlansResponse {
  userId: string;
  totalExpiredPlans: number;
  expiredPlans: ExpiredPlan[];
}

export interface DeleteTransactionResponse {
  transactionId: string;
  success: boolean;
  message: string;
  deletedAt: string;
}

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

// ✅ STRIPE TYPES
export interface CreateStripePaymentRequest {
  userId: string;
  amount: number;
  subscriptionType: string;
  billingCycle: number;
}

export interface CreateStripePaymentResponse {
  clientSecret: string;
  paymentIntentId: string;
  transactionId: string;
  success: boolean;
  message: string;
}

export interface ConfirmPaymentRequest {
  paymentIntentId: string;
  transactionId: string;
}

export interface StripePaymentResponse {
  success: boolean;
  paymentIntentId: string;
  status: string;
  message: string;
}

// ✅ STRIPE CHECKOUT COMPONENT PROPS
export interface StripeCheckoutProps {
  amount: number;
  subscriptionType: string;
  billingCycle: number;
  user: User;
  onSuccess: (transactionId: string) => void;
  onError: (errorMessage: string) => void;
  disabled?: boolean; // NEW: Add disabled prop to prevent double submissions
}

// Giữ lại VNPay types cho backward compatibility
export interface CreatePaymentResponse {
  paymentUrl?: string; // VNPay legacy
  clientSecret?: string; // Stripe new
  paymentIntentId?: string; // Stripe new
  transactionId: string;
  success: boolean;
  message: string;
}
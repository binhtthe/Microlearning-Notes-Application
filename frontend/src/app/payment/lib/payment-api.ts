// app/payment/lib/payment-api.ts - CẬP NHẬT FILE HIỆN TẠI
import {
  PaymentTransaction,
  SubscriptionInfo,
  CreateStripePaymentRequest,
  CreateStripePaymentResponse,
  ConfirmPaymentRequest,
  StripePaymentResponse,
  PaymentStats,
  UserActivePlansResponse
} from '../types/payment';
import { getAuthHeaders } from './auth';

const API_BASE_URL = 'https://2s042tnyea.execute-api.ap-southeast-1.amazonaws.com';

// Define specific response types for methods that were using 'any'
interface PaymentVerificationResponse {
  verified: boolean;
  transactionId: string;
  status: 'verified' | 'failed' | 'pending';
  amount?: number;
  currency?: string;
  timestamp?: string;
  errorMessage?: string;
}

interface PaymentCancellationResponse {
  cancelled: boolean;
  transactionId: string;
  refundId?: string;
  refundAmount?: number;
  status: 'cancelled' | 'refund_pending' | 'refund_completed' | 'failed';
  message?: string;
  timestamp?: string;
}

// ✨ THÊM RESPONSE TYPES MỚI
interface DeleteTransactionResponse {
  transactionId: string;
  success: boolean;
  message: string;
  deletedAt: string;
}

interface ExpiredPlan {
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

interface ExpiredPlansResponse {
  userId: string;
  totalExpiredPlans: number;
  expiredPlans: ExpiredPlan[];
}

export class PaymentAPI {
   static async createPayment(request: CreateStripePaymentRequest): Promise<CreateStripePaymentResponse> {
    const response = await fetch(`${API_BASE_URL}/payment/create`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify(request)
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new Error(errorData.message || `Failed to create payment: ${response.statusText}`);
    }

    return response.json();
  }
   static async confirmPayment(request: ConfirmPaymentRequest): Promise<StripePaymentResponse> {
    const response = await fetch(`${API_BASE_URL}/payment/confirm`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify(request)
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new Error(errorData.message || `Failed to confirm payment: ${response.statusText}`);
    }

    return response.json();
  }

  static async getPaymentStatusByRef(vnpTxnRef: string): Promise<PaymentTransaction> {
    const response = await fetch(`${API_BASE_URL}/payment/status/ref/${vnpTxnRef}`, {
      method: 'GET',
      headers: getAuthHeaders()
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new Error(errorData.message || `Failed to get payment status by ref: ${response.statusText}`);
    }

    return response.json();
  }

  static async getPaymentStatus(transactionId: string): Promise<PaymentTransaction> {
    const response = await fetch(`${API_BASE_URL}/payment/status/${transactionId}`, {
      method: 'GET',
      headers: getAuthHeaders()
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new Error(errorData.message || `Failed to get payment status: ${response.statusText}`);
    }

    return response.json();
  }

  static async getUserSubscriptions(userId: string): Promise<{ subscriptions: SubscriptionInfo[] }> {
    const response = await fetch(`${API_BASE_URL}/payment/subscriptions/${userId}`, {
      method: 'GET',
      headers: getAuthHeaders()
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new Error(errorData.message || `Failed to get subscriptions: ${response.statusText}`);
    }

    return response.json();
  }

  static async getPaymentHistory(userId: string): Promise<PaymentTransaction[]> {
    const response = await fetch(`${API_BASE_URL}/payment/history/${userId}`, {
      method: 'GET',
      headers: getAuthHeaders()
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new Error(errorData.message || `Failed to get payment history: ${response.statusText}`);
    }

    return response.json();
  }

  static async verifyPayment(transactionId: string): Promise<PaymentVerificationResponse> {
    const response = await fetch(`${API_BASE_URL}/payment/verify/${transactionId}`, {
      method: 'POST',
      headers: getAuthHeaders()
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new Error(errorData.message || `Failed to verify payment: ${response.statusText}`);
    }

    return response.json();
  }

  static async cancelPayment(transactionId: string): Promise<PaymentCancellationResponse> {
    const response = await fetch(`${API_BASE_URL}/payment/cancel/${transactionId}`, {
      method: 'POST',
      headers: getAuthHeaders()
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new Error(errorData.message || `Failed to cancel payment: ${response.statusText}`);
    }

    return response.json();
  }

  static async getPaymentStats(userId: string): Promise<PaymentStats> {
    const response = await fetch(`${API_BASE_URL}/payment/stats/${userId}`, {
      method: 'GET',
      headers: getAuthHeaders()
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new Error(errorData.message || `Failed to get payment stats: ${response.statusText}`);
    }

    return response.json();
  }

  static async getUserActivePlans(userId: string): Promise<UserActivePlansResponse> {
    const response = await fetch(`${API_BASE_URL}/payment/user/${userId}/active-plans`, {
      method: 'GET',
      headers: getAuthHeaders()
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new Error(errorData.message || `Failed to get user active plans: ${response.statusText}`);
    }

    return response.json();
  }

  // ✨ THÊM 2 API METHODS MỚI

  /**
   * Xóa giao dịch (chỉ cho phép xóa giao dịch Pending hoặc Failed)
   */
  static async deleteTransaction(transactionId: string): Promise<DeleteTransactionResponse> {
    const response = await fetch(`${API_BASE_URL}/payment/transaction/${transactionId}`, {
      method: 'DELETE',
      headers: getAuthHeaders()
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new Error(errorData.error || `Failed to delete transaction: ${response.statusText}`);
    }

    return response.json();
  }

  /**
   * Lấy danh sách các gói đã hết hạn của user
   */
  static async getUserExpiredPlans(userId: string): Promise<ExpiredPlansResponse> {
    const response = await fetch(`${API_BASE_URL}/payment/user/${userId}/expired-plans`, {
      method: 'GET',
      headers: getAuthHeaders()
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new Error(errorData.error || `Failed to get user expired plans: ${response.statusText}`);
    }

    return response.json();
  }
}
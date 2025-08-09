/**
 * Payment Service for Mobile App
 * 
 * This service handles all payment-related API calls including:
 * - Fetching payment history
 * - Getting subscription information
 * - Retrieving user payment statistics
 * 
 * Note: This service ONLY handles data retrieval - no payment processing
 * as mobile payments will be handled through Google Play Store.
 */

import { api } from './client';
import {
  PaymentTransaction,
  PaymentStats,
  SubscriptionInfo,
  ActivePlan,
  ExpiredPlan,
  UserActivePlansResponse,
  UserExpiredPlansResponse,
  UserSubscriptionsResponse,
  UserProfileResponse,
  ApiResponse
} from '../../types/payment';

/**
 * Payment Service Class
 * 
 * Provides methods to interact with payment-related endpoints
 * using the mobile app's API client patterns.
 */
export class PaymentService {
  
  /**
   * Get payment history for a user
   * @param userId - The user ID to fetch payment history for
   * @returns Promise with array of payment transactions
   */
  static async getPaymentHistory(userId: string): Promise<ApiResponse<PaymentTransaction[]>> {
    console.log('📊 [PaymentService] Fetching payment history for user:', userId);
    
    try {
      const response = await api.get<PaymentTransaction[]>(`/payment/history/${userId}`);
      
      if (response.error) {
        console.error('❌ [PaymentService] Failed to fetch payment history:', response.error);
        return response;
      }
      
      console.log('✅ [PaymentService] Payment history fetched successfully:', {
        transactionCount: response.data?.length || 0
      });
      
      return response;
    } catch (error) {
      console.error('💥 [PaymentService] Error fetching payment history:', error);
      return {
        data: null,
        error: error instanceof Error ? error : new Error('Failed to fetch payment history'),
        status: 0
      };
    }
  }

  /**
   * Get payment statistics for a user
   * @param userId - The user ID to fetch payment stats for
   * @returns Promise with payment statistics
   */
  static async getPaymentStats(userId: string): Promise<ApiResponse<PaymentStats>> {
    console.log('📈 [PaymentService] Fetching payment stats for user:', userId);
    
    try {
      const response = await api.get<PaymentStats>(`/payment/stats/${userId}`);
      
      if (response.error) {
        console.error('❌ [PaymentService] Failed to fetch payment stats:', response.error);
        return response;
      }
      
      console.log('✅ [PaymentService] Payment stats fetched successfully:', response.data);
      
      return response;
    } catch (error) {
      console.error('💥 [PaymentService] Error fetching payment stats:', error);
      return {
        data: null,
        error: error instanceof Error ? error : new Error('Failed to fetch payment stats'),
        status: 0
      };
    }
  }

  /**
   * Get user's active subscriptions
   * @param userId - The user ID to fetch subscriptions for
   * @returns Promise with subscription information
   */
  static async getUserSubscriptions(userId: string): Promise<ApiResponse<SubscriptionInfo[]>> {
    console.log('📋 [PaymentService] Fetching subscriptions for user:', userId);
    
    try {
      const response = await api.get<UserSubscriptionsResponse>(`/payment/subscriptions/${userId}`);
      
      if (response.error) {
        console.error('❌ [PaymentService] Failed to fetch subscriptions:', response.error);
        return {
          data: null,
          error: response.error,
          status: response.status
        };
      }
      
      console.log('✅ [PaymentService] Subscriptions fetched successfully:', {
        subscriptionCount: response.data?.subscriptions?.length || 0
      });
      
      return {
        data: response.data?.subscriptions || [],
        error: null,
        status: response.status
      };
    } catch (error) {
      console.error('💥 [PaymentService] Error fetching subscriptions:', error);
      return {
        data: null,
        error: error instanceof Error ? error : new Error('Failed to fetch subscriptions'),
        status: 0
      };
    }
  }

  /**
   * Get user's active plans
   * @param userId - The user ID to fetch active plans for
   * @returns Promise with active plans
   */
  static async getUserActivePlans(userId: string): Promise<ApiResponse<ActivePlan[]>> {
    console.log('🎯 [PaymentService] Fetching active plans for user:', userId);
    
    try {
      const response = await api.get<UserActivePlansResponse>(`/payment/user/${userId}/active-plans`);
      
      if (response.error) {
        console.error('❌ [PaymentService] Failed to fetch active plans:', response.error);
        return {
          data: null,
          error: response.error,
          status: response.status
        };
      }
      
      console.log('✅ [PaymentService] Active plans fetched successfully:', {
        planCount: response.data?.activePlans?.length || 0
      });
      
      return {
        data: response.data?.activePlans || [],
        error: null,
        status: response.status
      };
    } catch (error) {
      console.error('💥 [PaymentService] Error fetching active plans:', error);
      return {
        data: null,
        error: error instanceof Error ? error : new Error('Failed to fetch active plans'),
        status: 0
      };
    }
  }

  /**
   * Get user's expired plans
   * @param userId - The user ID to fetch expired plans for
   * @returns Promise with expired plans
   */
  static async getUserExpiredPlans(userId: string): Promise<ApiResponse<UserExpiredPlansResponse>> {
    console.log('📅 [PaymentService] Fetching expired plans for user:', userId);
    
    try {
      const response = await api.get<UserExpiredPlansResponse>(`/payment/user/${userId}/expired-plans`);
      
      if (response.error) {
        console.error('❌ [PaymentService] Failed to fetch expired plans:', response.error);
        return response;
      }
      
      console.log('✅ [PaymentService] Expired plans fetched successfully:', {
        expiredPlanCount: response.data?.expiredPlans?.length || 0,
        totalExpiredPlans: response.data?.totalExpiredPlans || 0
      });
      
      return response;
    } catch (error) {
      console.error('💥 [PaymentService] Error fetching expired plans:', error);
      return {
        data: null,
        error: error instanceof Error ? error : new Error('Failed to fetch expired plans'),
        status: 0
      };
    }
  }

  /**
   * Get payment status for a specific transaction
   * @param transactionId - The transaction ID to check status for
   * @returns Promise with payment transaction details
   */
  static async getPaymentStatus(transactionId: string): Promise<ApiResponse<PaymentTransaction>> {
    console.log('🔍 [PaymentService] Fetching payment status for transaction:', transactionId);
    
    try {
      const response = await api.get<PaymentTransaction>(`/payment/status/${transactionId}`);
      
      if (response.error) {
        console.error('❌ [PaymentService] Failed to fetch payment status:', response.error);
        return response;
      }
      
      console.log('✅ [PaymentService] Payment status fetched successfully:', {
        transactionId: response.data?.transactionId,
        status: response.data?.status
      });
      
      return response;
    } catch (error) {
      console.error('💥 [PaymentService] Error fetching payment status:', error);
      return {
        data: null,
        error: error instanceof Error ? error : new Error('Failed to fetch payment status'),
        status: 0
      };
    }
  }

  /**
   * Get user profile with subscription information
   * @param userId - The user ID to fetch profile for
   * @returns Promise with user profile and subscription details
   */
  static async getUserProfile(userId: string): Promise<ApiResponse<UserProfileResponse>> {
    console.log('👤 [PaymentService] Fetching user profile for user:', userId);
    
    try {
      const response = await api.get<UserProfileResponse>(`/payment/user/${userId}/profile`);
      
      if (response.error) {
        console.error('❌ [PaymentService] Failed to fetch user profile:', response.error);
        return response;
      }
      
      console.log('✅ [PaymentService] User profile fetched successfully:', {
        userId: response.data?.userId,
        subscriptionTier: response.data?.subscriptionTier,
        isActive: response.data?.isActive
      });
      
      return response;
    } catch (error) {
      console.error('💥 [PaymentService] Error fetching user profile:', error);
      return {
        data: null,
        error: error instanceof Error ? error : new Error('Failed to fetch user profile'),
        status: 0
      };
    }
  }

  /**
   * Delete a payment transaction (only for certain statuses)
   * @param transactionId - The transaction ID to delete
   * @returns Promise with deletion result
   */
  static async deleteTransaction(transactionId: string): Promise<ApiResponse<{ success: boolean; message: string }>> {
    console.log('🗑️ [PaymentService] Deleting transaction:', transactionId);
    
    try {
      const response = await api.delete<{ success: boolean; message: string }>(`/payment/transaction/${transactionId}`);
      
      if (response.error) {
        console.error('❌ [PaymentService] Failed to delete transaction:', response.error);
        return response;
      }
      
      console.log('✅ [PaymentService] Transaction deleted successfully:', response.data);
      
      return response;
    } catch (error) {
      console.error('💥 [PaymentService] Error deleting transaction:', error);
      return {
        data: null,
        error: error instanceof Error ? error : new Error('Failed to delete transaction'),
        status: 0
      };
    }
  }
}

// Export default instance for convenience
export const paymentService = PaymentService;

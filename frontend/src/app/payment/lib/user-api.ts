// app/payment/lib/user-api.ts
import { getAuthHeaders } from './auth';
import { UserProfileResponse } from '../types/payment';

const API_BASE_URL = 'https://2s042tnyea.execute-api.ap-southeast-1.amazonaws.com';

export class UserAPI {
  /**
   * Lấy thông tin user profile bao gồm role và subscription status
   */
  static async getUserProfile(userId: string): Promise<UserProfileResponse> {
    const response = await fetch(`${API_BASE_URL}/payment/user/${userId}/profile`, {
      method: 'GET',
      headers: getAuthHeaders()
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new Error(errorData.error || `Failed to get user profile: ${response.statusText}`);
    }

    return response.json();
  }

  /**
   * Downgrade user về basic (admin function)
   */
  static async downgradeUser(userId: string): Promise<{ 
    message: string; 
    newRole: string; 
    newSubscriptionTier: string;
    userId: string;
    updatedAt: string;
  }> {
    const response = await fetch(`${API_BASE_URL}/payment/user/${userId}/downgrade`, {
      method: 'POST',
      headers: getAuthHeaders()
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new Error(errorData.error || `Failed to downgrade user: ${response.statusText}`);
    }

    return response.json();
  }
}
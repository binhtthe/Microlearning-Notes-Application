/**
 * User Profile Service
 * 
 * This service handles all user profile related API calls including
 * fetching user data, updating profile information, and managing user preferences.
 */

import { api } from './client';

// API Configuration
const API_BASE_URL = 'https://2s042tnyea.execute-api.ap-southeast-1.amazonaws.com';

/**
 * Process avatar URL to handle different formats (S3 keys, full URLs, etc.)
 * @param avatarUrl - Raw avatar URL from backend
 * @returns Processed avatar URL or null if invalid
 */
const processAvatarUrl = (avatarUrl: string | undefined): string | null => {
  if (!avatarUrl || avatarUrl.trim() === '') return null;

  // If it's already a full URL (including S3 URLs), return as-is
  if (avatarUrl.startsWith('http')) {
    return avatarUrl;
  }

  // If it's an S3 key (starts with 'avatars/'), construct full URL
  if (avatarUrl.startsWith('avatars/')) {
    return `${API_BASE_URL}/images/${avatarUrl}`;
  }

  // If it's a relative path, construct full URL
  if (avatarUrl.startsWith('/')) {
    return `${API_BASE_URL}${avatarUrl}`;
  }

  // For any other format, treat as S3 key and construct URL
  return `${API_BASE_URL}/images/avatars/${avatarUrl}`;
};

// Backend response formats (camelCase with backend configured)
export interface UserProfileResponse {
  userId: string;
  email: string;
  firstName: string;
  lastName: string;
  createdAt: string;
  lastLogin: string;
  isVerified: boolean;
  subscriptionTier: string;
  subscriptionExpiry: string;
  avatar: string;
  timezone: string;
  language: string;
  bio: string;
  updatedAt: string;
  fullName: string;
}

export interface UserPreferenceResponse {
  userId: string;
  optimalStudyTimes: number;
  reviewDifficulty: string;
  dailyReviewGoal: number;
  notificationSettings: string;
  learningStyles: string[];
  reviewMode: string;
  autoExtractAtoms: boolean;
  updatedAt: string;
}

export interface UserUpdateRequest {
  firstName?: string;
  lastName?: string;
  bio?: string;
  avatar?: string;
  timezone?: string;
  language?: string;
}

// Backend request format (camelCase JSON with backend configured for camelCase)
export interface BackendUserUpdateRequest {
  user?: {
    firstName?: string;
    lastName?: string;
  };
  profile?: {
    avatar?: string;
    timezone?: string;
    language?: string;
    bio?: string;
  };
}

export interface UserPreferenceUpdateRequest {
  optimalStudyTimes?: number;
  reviewDifficulty?: string;
  dailyReviewGoal?: number;
  notificationSettings?: string;
  learningStyles?: string[];
  reviewMode?: string;
  autoExtractAtoms?: boolean;
}

export interface ApiResponse<T> {
  success: boolean;
  data?: T;
  message?: string;
  error?: string;
  timestamp?: string;
}

// UI-friendly interfaces (camelCase for frontend use)
export interface UserProfile {
  userId: string;
  email: string;
  firstName: string;
  lastName: string;
  fullName: string;
  createdAt: string;
  lastLogin: string;
  isVerified: boolean;
  subscriptionTier: string;
  subscriptionExpiry: string;
  avatar: string;
  timezone: string;
  language: string;
  bio: string;
  updatedAt: string;
}

export interface UserPreference {
  userId: string;
  optimalStudyTimes: number;
  reviewDifficulty: string;
  dailyReviewGoal: number;
  notificationSettings: string;
  learningStyles: string[];
  reviewMode: string;
  autoExtractAtoms: boolean;
  updatedAt: string;
}

/**
 * User Service Class
 */
export class UserService {
  /**
   * Get user profile by user ID
   * @param userId - The user ID to fetch profile for
   * @returns Promise with user profile data
   */
  async getUserProfile(userId: string): Promise<ApiResponse<UserProfileResponse>> {
    try {
      const endpoint = `/users/profile/${encodeURIComponent(userId)}`;
      console.log('📡 Fetching user profile:', endpoint);
      
      const response = await api.get<ApiResponse<UserProfileResponse>>(endpoint);
      
      console.log('📥 User profile response:', response);
      
      if (response.error) {
        console.error('❌ API Error:', response.error.message);
        return {
          success: false,
          message: response.error.message || 'Failed to fetch user profile'
        };
      }
      
      if (!response.data) {
        console.error('❌ No data received from API');
        return { success: false, message: 'No data received from server' };
      }
      
      console.log('✅ User profile fetched successfully');
      return response.data;
    } catch (error) {
      console.error('❌ Network error fetching user profile:', error);
      return {
        success: false,
        message: 'Network error occurred while fetching user profile'
      };
    }
  }

  /**
   * Update user profile
   * @param userId - The user ID to update
   * @param updates - The profile updates to apply
   * @returns Promise with updated user profile data
   */
  async updateUserProfile(userId: string, updates: UserUpdateRequest): Promise<ApiResponse<UserProfileResponse>> {
    try {
      const endpoint = `/users/profile/${encodeURIComponent(userId)}`;
      
      // Convert to backend format (camelCase JSON)
      const backendRequest: BackendUserUpdateRequest = {
        user: {
          firstName: updates.firstName,
          lastName: updates.lastName,
        },
        profile: {
          avatar: updates.avatar,
          timezone: updates.timezone,
          language: updates.language,
          bio: updates.bio,
        }
      };
      
      console.log('📡 Updating user profile:', endpoint);
      console.log('📡 Frontend updates:', updates);
      console.log('📡 Backend request:', backendRequest);
      
      const response = await api.put<ApiResponse<UserProfileResponse>>(endpoint, backendRequest);
      
      console.log('📥 User profile update response:', response);
      
      if (response.error) {
        console.error('❌ API Error:', response.error.message);
        return {
          success: false,
          message: response.error.message || 'Failed to update user profile'
        };
      }
      
      if (!response.data) {
        console.error('❌ No data received from API');
        return { success: false, message: 'No data received from server' };
      }
      
      console.log('✅ User profile updated successfully');
      return response.data;
    } catch (error) {
      console.error('❌ Network error updating user profile:', error);
      return {
        success: false,
        message: 'Network error occurred while updating user profile'
      };
    }
  }

  /**
   * Get user preferences by user ID
   * @param userId - The user ID to fetch preferences for
   * @returns Promise with user preferences data
   */
  async getUserPreferences(userId: string): Promise<ApiResponse<UserPreferenceResponse>> {
    try {
      const endpoint = `/users/preferences/${encodeURIComponent(userId)}`;
      console.log('📡 Fetching user preferences:', endpoint);
      
      const response = await api.get<ApiResponse<UserPreferenceResponse>>(endpoint);
      
      console.log('📥 User preferences response:', response);
      
      if (response.error) {
        console.error('❌ API Error:', response.error.message);
        return {
          success: false,
          message: response.error.message || 'Failed to fetch user preferences'
        };
      }
      
      if (!response.data) {
        console.error('❌ No data received from API');
        return { success: false, message: 'No data received from server' };
      }
      
      console.log('✅ User preferences fetched successfully');
      return response.data;
    } catch (error) {
      console.error('❌ Network error fetching user preferences:', error);
      return {
        success: false,
        message: 'Network error occurred while fetching user preferences'
      };
    }
  }

  /**
   * Update user preferences
   * @param userId - The user ID to update preferences for
   * @param updates - The preference updates to apply
   * @returns Promise with updated user preferences data
   */
  async updateUserPreferences(userId: string, updates: UserPreferenceUpdateRequest): Promise<ApiResponse<UserPreferenceResponse>> {
    try {
      const endpoint = `/users/preferences/${encodeURIComponent(userId)}`;
      console.log('📡 Updating user preferences:', endpoint, updates);
      
      const response = await api.put<ApiResponse<UserPreferenceResponse>>(endpoint, updates);
      
      console.log('📥 User preferences update response:', response);
      
      if (response.error) {
        console.error('❌ API Error:', response.error.message);
        return {
          success: false,
          message: response.error.message || 'Failed to update user preferences'
        };
      }
      
      if (!response.data) {
        console.error('❌ No data received from API');
        return { success: false, message: 'No data received from server' };
      }
      
      console.log('✅ User preferences updated successfully');
      return response.data;
    } catch (error) {
      console.error('❌ Network error updating user preferences:', error);
      return {
        success: false,
        message: 'Network error occurred while updating user preferences'
      };
    }
  }

  /**
   * Convert backend UserProfileResponse to UI-friendly UserProfile
   * @param backendProfile - Backend profile with PascalCase fields
   * @returns UserProfile with camelCase fields
   */
  convertToUserProfile(backendProfile: UserProfileResponse): UserProfile {
    // Process avatar URL and log for debugging
    const processedAvatar = processAvatarUrl(backendProfile.avatar);
    console.log('🖼️ [USER_SERVICE] Avatar processing:', {
      original: backendProfile.avatar,
      processed: processedAvatar,
      hasOriginal: !!backendProfile.avatar,
      hasProcessed: !!processedAvatar
    });

    return {
      userId: backendProfile.userId,
      email: backendProfile.email,
      firstName: backendProfile.firstName,
      lastName: backendProfile.lastName,
      fullName: backendProfile.fullName,
      createdAt: backendProfile.createdAt,
      lastLogin: backendProfile.lastLogin,
      isVerified: backendProfile.isVerified,
      subscriptionTier: backendProfile.subscriptionTier,
      subscriptionExpiry: backendProfile.subscriptionExpiry,
      avatar: processedAvatar || '', // Keep as empty string if no valid avatar
      timezone: backendProfile.timezone,
      language: backendProfile.language,
      bio: backendProfile.bio,
      updatedAt: backendProfile.updatedAt,
    };
  }

  /**
   * Convert backend UserPreferenceResponse to UI-friendly UserPreference
   * @param backendPreference - Backend preference with PascalCase fields
   * @returns UserPreference with camelCase fields
   */
  convertToUserPreference(backendPreference: UserPreferenceResponse): UserPreference {
    return {
      userId: backendPreference.userId,
      optimalStudyTimes: backendPreference.optimalStudyTimes,
      reviewDifficulty: backendPreference.reviewDifficulty,
      dailyReviewGoal: backendPreference.dailyReviewGoal,
      notificationSettings: backendPreference.notificationSettings,
      learningStyles: backendPreference.learningStyles,
      reviewMode: backendPreference.reviewMode,
      autoExtractAtoms: backendPreference.autoExtractAtoms,
      updatedAt: backendPreference.updatedAt,
    };
  }

  /**
   * Format relative time (e.g., "2 days ago")
   * @param dateString - ISO date string to format
   * @returns Formatted relative time string
   */
  formatRelativeTime(dateString: string): string {
    const date = new Date(dateString);
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

    if (diffDays === 0) return 'Today';
    if (diffDays === 1) return '1 day ago';
    if (diffDays < 7) return `${diffDays} days ago`;
    if (diffDays < 14) return '1 week ago';
    if (diffDays < 30) return `${Math.floor(diffDays / 7)} weeks ago`;
    return `${Math.floor(diffDays / 30)} months ago`;
  }

  /**
   * Format subscription tier for display
   * @param tier - Subscription tier string
   * @returns Formatted tier name
   */
  formatSubscriptionTier(tier: string): string {
    const tierMap: { [key: string]: string } = {
      'free': 'Free',
      'basic': 'Basic',
      'premium': 'Premium',
      'pro': 'Pro'
    };
    return tierMap[tier.toLowerCase()] || tier;
  }

  /**
   * Get subscription status
   * @param tier - Subscription tier
   * @param expiryDate - Subscription expiry date
   * @returns Subscription status info
   */
  getSubscriptionStatus(tier: string, expiryDate: string): { status: string; color: string; message: string } {
    const expiry = new Date(expiryDate);
    const now = new Date();
    const isExpired = expiry < now;
    const daysUntilExpiry = Math.ceil((expiry.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));

    if (tier.toLowerCase() === 'free') {
      return { status: 'Free', color: '#6B7280', message: 'Upgrade to unlock more features' };
    }

    if (isExpired) {
      return { status: 'Expired', color: '#EF4444', message: 'Your subscription has expired' };
    }

    if (daysUntilExpiry <= 7) {
      return { status: 'Expiring Soon', color: '#F59E0B', message: `Expires in ${daysUntilExpiry} days` };
    }

    return { status: 'Active', color: '#10B981', message: `Active until ${expiry.toLocaleDateString()}` };
  }

  /**
   * Get user initials from profile
   * @param profile - User profile object
   * @returns User initials (e.g., "JD" for John Doe)
   */
  getUserInitials(profile: UserProfile | null): string {
    if (!profile) return 'U';

    const firstName = profile.firstName?.trim() || '';
    const lastName = profile.lastName?.trim() || '';

    if (firstName && lastName) {
      return `${firstName.charAt(0)}${lastName.charAt(0)}`.toUpperCase();
    }

    if (firstName) {
      return firstName.charAt(0).toUpperCase();
    }

    if (lastName) {
      return lastName.charAt(0).toUpperCase();
    }

    // Fallback to email or fullName
    const email = profile.email?.trim() || '';
    const fullName = profile.fullName?.trim() || '';

    if (fullName) {
      const nameParts = fullName.split(' ').filter(part => part.length > 0);
      if (nameParts.length >= 2) {
        return `${nameParts[0].charAt(0)}${nameParts[nameParts.length - 1].charAt(0)}`.toUpperCase();
      }
      return nameParts[0].charAt(0).toUpperCase();
    }

    if (email) {
      return email.charAt(0).toUpperCase();
    }

    return 'U';
  }

  /**
   * Upload user avatar
   * @param userId - The user ID to upload avatar for
   * @param imageUri - Local image URI from image picker
   * @returns Promise with uploaded avatar URL
   */
  async uploadUserAvatar(userId: string, imageUri: string): Promise<ApiResponse<{ url: string }>> {
    try {
      const endpoint = `/users/profile/${encodeURIComponent(userId)}/avatar`;

      // Create FormData for file upload
      const formData = new FormData();

      // Get file extension from URI
      const fileExtension = imageUri.split('.').pop()?.toLowerCase() || 'jpg';
      const fileName = `avatar_${Date.now()}.${fileExtension}`;

      // Add file to FormData
      formData.append('file', {
        uri: imageUri,
        type: `image/${fileExtension === 'jpg' ? 'jpeg' : fileExtension}`,
        name: fileName,
      } as any);

      console.log('📡 [AVATAR_UPLOAD] Starting upload:', {
        endpoint,
        fileName,
        fileExtension,
        imageUri: imageUri.substring(0, 50) + '...',
        userId
      });

      const response = await api.postFormData<ApiResponse<{ url: string }>>(endpoint, formData);

      console.log('📥 [AVATAR_UPLOAD] Upload response:', {
        success: response.data?.success,
        hasUrl: !!response.data?.data?.url,
        url: response.data?.data?.url,
        error: response.error?.message
      });

      if (response.error) {
        console.error('❌ [AVATAR_UPLOAD] API Error:', response.error.message);
        return {
          success: false,
          message: response.error.message || 'Failed to upload avatar'
        };
      }

      if (!response.data) {
        console.error('❌ [AVATAR_UPLOAD] No data received from API');
        return { success: false, message: 'No data received from server' };
      }

      if (!response.data.data?.url) {
        console.error('❌ [AVATAR_UPLOAD] No URL in response data');
        return { success: false, message: 'No avatar URL returned from server' };
      }

      console.log('✅ [AVATAR_UPLOAD] Avatar uploaded successfully:', response.data.data.url);
      return response.data;
    } catch (error) {
      console.error('❌ [AVATAR_UPLOAD] Network error uploading avatar:', error);
      return {
        success: false,
        message: 'Network error occurred while uploading avatar'
      };
    }
  }

  /**
   * Delete user account
   * @param userId - The user ID to delete
   * @returns Promise with deletion status
   */
  async deleteAccount(userId: string): Promise<ApiResponse<boolean>> {
    try {
      const endpoint = `/users/${encodeURIComponent(userId)}`;
      console.log('📡 Deleting user account:', endpoint);
      
      const response = await api.delete<ApiResponse<boolean>>(endpoint);
      
      console.log('📥 Delete account response:', response);
      
      if (response.error) {
        console.error('❌ API Error:', response.error.message);
        return {
          success: false,
          message: response.error.message || 'Failed to delete account'
        };
      }
      
      if (!response.data) {
        console.error('❌ No data received from API');
        return { success: false, message: 'No data received from server' };
      }
      
      console.log('✅ Account deleted successfully');
      return response.data;
    } catch (error) {
      console.error('❌ Network error deleting account:', error);
      return {
        success: false,
        message: 'Network error occurred while deleting account'
      };
    }
  }
}

// Export singleton instance
export const userService = new UserService();
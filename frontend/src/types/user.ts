export interface UserProfile {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  avatar?: string;
  timezone?: string;
  language?: string;
  bio?: string;
  createdAt: string;
  updatedAt: string;
  subscriptionTier?: string;
  isVerified?: boolean;
  lastLogin?: string;
}

export interface UpdateUserProfileRequest {
  firstName: string;
  lastName: string;
  email: string;
  avatar?: string;
  timezone?: string;
  language?: string;
  bio?: string;
}

export interface ApiResponse<T> {
  success: boolean;
  data?: T;
  message?: string;
} 
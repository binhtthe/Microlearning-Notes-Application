export interface UserProfile {
  UserId: string;
  Email: string;
  FirstName: string;
  LastName: string;
  CreatedAt: string;
  LastLogin: string;
  IsVerified: boolean;
  SubscriptionTier: string;
  SubscriptionExpiry: string;
  Avatar: string;
  Timezone: string;
  Language: string;
  Bio: string;
}

export interface UpdateUserProfileRequest {
  Email?: string;
  FirstName?: string;
  LastName?: string;
  IsVerified?: boolean;
  SubscriptionTier?: string;
  SubscriptionExpiry?: string;
  LastLogin?: string;
  Avatar?: string;
  Timezone?: string;
  Language?: string;
  Bio?: string;
}

export interface ApiResponse<T> {
  Success: boolean;
  Data?: T;
  Message?: string;
  Error?: string;
  Timestamp?: string;
} 
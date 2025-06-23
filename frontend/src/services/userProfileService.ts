import { UserProfile, UpdateUserProfileRequest, ApiResponse } from '@/types/user';

const API_BASE_URL = 'https://2s042tnyea.execute-api.ap-southeast-1.amazonaws.com';
const DEFAULT_AVATAR = '/images/default-avatar.png';

const processAvatarUrl = (avatarUrl: string | undefined): string => {
  if (!avatarUrl) return DEFAULT_AVATAR;
  
  // Nếu là URL đầy đủ
  if (avatarUrl.startsWith('http')) {
    return avatarUrl;
  }
  
  // Nếu là key S3
  if (avatarUrl.startsWith('avatars/')) {
    return `${API_BASE_URL}/images/${avatarUrl}`;
  }
  
  return DEFAULT_AVATAR;
};

export const userProfileService = {
  async getUserProfile(userId: string): Promise<ApiResponse<UserProfile>> {
    try {
      const response = await fetch(`${API_BASE_URL}/users/profile/${userId}`);
      const data = await response.json();
      
      // Xử lý URL ảnh nếu có dữ liệu
      if (data.success && data.data) {
        data.data.avatar = processAvatarUrl(data.data.avatar);
      }
      
      return data;
    } catch (error) {
      console.error('Error fetching user profile:', error);
      throw error;
    }
  },

  async updateUserProfile(userId: string, profile: UpdateUserProfileRequest): Promise<ApiResponse<UserProfile>> {
    try {
      const url = `${API_BASE_URL}/users/profile/${userId}`;
      
      // Tạo request body theo đúng format của UpdateUserWithProfileRequest
      const requestBody = {
        user: {
          firstName: profile.firstName,
          lastName: profile.lastName,
          email: profile.email
        },
        profile: {
          bio: profile.bio,
          avatar: profile.avatar,
          timezone: profile.timezone,
          language: profile.language
        }
      };
      
      const response = await fetch(url, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(requestBody),
      });
      
      const data = await response.json();
      
      if (data.success && data.data) {
        data.data.avatar = processAvatarUrl(data.data.avatar);
      }
      
      return data;
    } catch (error) {
      console.error('Error updating user profile:', error);
      throw error;
    }
  },

  async deleteUserAccount(userId: string): Promise<ApiResponse<void>> {
    try {
      const response = await fetch(`${API_BASE_URL}/users/profile/${userId}`, {
        method: 'DELETE',
      });
      const data = await response.json();
      return data;
    } catch (error) {
      console.error('Error deleting user account:', error);
      throw error;
    }
  },

  async uploadUserAvatar(userId: string, file: File): Promise<ApiResponse<{ url: string }>> {
    const formData = new FormData();
    formData.append('file', file);
    try {
      const response = await fetch(`${API_BASE_URL}/users/profile/${userId}/avatar`, {
        method: 'POST',
        body: formData,
      });
      const data = await response.json();
      // Nếu data.url tồn tại, trả về đúng format cho frontend
      if (data.url) {
        return { success: true, data: { url: data.url } };
      }
      return data;
    } catch (error) {
      console.error('Error uploading avatar:', error);
      throw error;
    }
  },
}; 
/**
 * Notification Service
 * 
 * This service handles all notification-related API calls including
 * fetching notifications, managing preferences, and creating notifications.
 */

import { api } from './client';
import * as SecureStore from 'expo-secure-store';
import { 
  Notification, 
  NotificationPreferences, 
  CreateNotificationRequest,
  CreateFromTemplateRequest,
  UpdateNotificationPreferencesRequest,
  GetNotificationsRequest,
  ApiResponse,
  PaginatedResponse,
  NotificationTemplate
} from '../../types/notification';

// Storage keys
const USER_DATA_KEY = 'notesprint_user_data';

/**
 * Get current user ID from stored user data
 */
async function getCurrentUserId(): Promise<string | null> {
  try {
    const userData = await SecureStore.getItemAsync(USER_DATA_KEY);
    if (userData) {
      const parsed = JSON.parse(userData);
      return parsed.userid || parsed.id || null;
    }
    return null;
  } catch (error) {
    console.error('Error getting current user ID:', error);
    return null;
  }
}

/**
 * Notification Service Class
 */
export class NotificationService {
  private baseUrl: string;

  constructor() {
    this.baseUrl = '/notifications';
  }

  /**
   * Get notifications for the current user
   */
  async getNotifications(params?: Omit<GetNotificationsRequest, 'userId'>): Promise<ApiResponse<PaginatedResponse<Notification>>> {
    try {
      const userId = await getCurrentUserId();
      if (!userId) {
        return {
          success: false,
          message: 'User not authenticated'
        };
      }

      const queryParams = new URLSearchParams();
      queryParams.append('userId', userId);
      
      if (params?.status) {
        params.status.forEach(status => queryParams.append('status', status));
      }
      if (params?.type) {
        params.type.forEach(type => queryParams.append('type', type));
      }
      if (params?.limit) {
        queryParams.append('limit', params.limit.toString());
      }
      if (params?.lastEvaluatedKey) {
        queryParams.append('lastEvaluatedKey', params.lastEvaluatedKey);
      }

      console.log('📡 Fetching notifications:', `${this.baseUrl}?${queryParams.toString()}`);
      
      const response = await api.get<ApiResponse<PaginatedResponse<Notification>>>(`${this.baseUrl}?${queryParams.toString()}`);
      
      if (response.error) {
        console.error('❌ API Error:', response.error.message);
        return {
          success: false,
          message: response.error.message || 'Failed to fetch notifications'
        };
      }
      
      if (!response.data) {
        console.error('❌ No data received from API');
        return { success: false, message: 'No data received from server' };
      }
      
      console.log('✅ Notifications fetched successfully');
      return response.data;
    } catch (error) {
      console.error('❌ Network error fetching notifications:', error);
      return {
        success: false,
        message: 'Network error occurred while fetching notifications'
      };
    }
  }

  /**
   * Get a specific notification by ID
   */
  async getNotificationById(notificationId: string): Promise<ApiResponse<Notification>> {
    try {
      const userId = await getCurrentUserId();
      if (!userId) {
        return {
          success: false,
          message: 'User not authenticated'
        };
      }

      const endpoint = `${this.baseUrl}/${notificationId}?userId=${userId}`;
      console.log('📡 Fetching notification:', endpoint);
      
      const response = await api.get<ApiResponse<Notification>>(endpoint);
      
      if (response.error) {
        console.error('❌ API Error:', response.error.message);
        return {
          success: false,
          message: response.error.message || 'Failed to fetch notification'
        };
      }
      
      if (!response.data) {
        console.error('❌ No data received from API');
        return { success: false, message: 'No data received from server' };
      }
      
      console.log('✅ Notification fetched successfully');
      return response.data;
    } catch (error) {
      console.error('❌ Network error fetching notification:', error);
      return {
        success: false,
        message: 'Network error occurred while fetching notification'
      };
    }
  }

  /**
   * Create a new notification
   */
  async createNotification(request: Omit<CreateNotificationRequest, 'userId'>): Promise<ApiResponse<Notification>> {
    try {
      const userId = await getCurrentUserId();
      if (!userId) {
        return {
          success: false,
          message: 'User not authenticated'
        };
      }

      const payload: CreateNotificationRequest = {
        ...request,
        userId
      };

      console.log('📡 Creating notification:', this.baseUrl, payload);
      
      const response = await api.post<ApiResponse<Notification>>(this.baseUrl, payload);
      
      if (response.error) {
        console.error('❌ API Error:', response.error.message);
        return {
          success: false,
          message: response.error.message || 'Failed to create notification'
        };
      }
      
      if (!response.data) {
        console.error('❌ No data received from API');
        return { success: false, message: 'No data received from server' };
      }
      
      console.log('✅ Notification created successfully');
      return response.data;
    } catch (error) {
      console.error('❌ Network error creating notification:', error);
      return {
        success: false,
        message: 'Network error occurred while creating notification'
      };
    }
  }

  /**
   * Create notification from template
   */
  async createFromTemplate(request: Omit<CreateFromTemplateRequest, 'userId'>): Promise<ApiResponse<Notification>> {
    try {
      const userId = await getCurrentUserId();
      if (!userId) {
        return {
          success: false,
          message: 'User not authenticated'
        };
      }

      const payload: CreateFromTemplateRequest = {
        ...request,
        userId
      };

      const endpoint = `${this.baseUrl}/from-template`;
      console.log('📡 Creating notification from template:', endpoint, payload);
      
      const response = await api.post<ApiResponse<Notification>>(endpoint, payload);
      
      if (response.error) {
        console.error('❌ API Error:', response.error.message);
        return {
          success: false,
          message: response.error.message || 'Failed to create notification from template'
        };
      }
      
      if (!response.data) {
        console.error('❌ No data received from API');
        return { success: false, message: 'No data received from server' };
      }
      
      console.log('✅ Notification created from template successfully');
      return response.data;
    } catch (error) {
      console.error('❌ Network error creating notification from template:', error);
      return {
        success: false,
        message: 'Network error occurred while creating notification from template'
      };
    }
  }

  /**
   * Mark notification as read
   */
  async markAsRead(notificationId: string): Promise<ApiResponse<Notification>> {
    try {
      const userId = await getCurrentUserId();
      if (!userId) {
        return {
          success: false,
          message: 'User not authenticated'
        };
      }

      const endpoint = `${this.baseUrl}/${notificationId}/read?userId=${userId}`;
      console.log('📡 Marking notification as read:', endpoint);
      
      const response = await api.put<ApiResponse<Notification>>(endpoint, {});
      
      if (response.error) {
        console.error('❌ API Error:', response.error.message);
        return {
          success: false,
          message: response.error.message || 'Failed to mark notification as read'
        };
      }
      
      if (!response.data) {
        console.error('❌ No data received from API');
        return { success: false, message: 'No data received from server' };
      }
      
      console.log('✅ Notification marked as read successfully');
      return response.data;
    } catch (error) {
      console.error('❌ Network error marking notification as read:', error);
      return {
        success: false,
        message: 'Network error occurred while marking notification as read'
      };
    }
  }

  /**
   * Dismiss notification
   */
  async dismissNotification(notificationId: string): Promise<ApiResponse<Notification>> {
    try {
      const userId = await getCurrentUserId();
      if (!userId) {
        return {
          success: false,
          message: 'User not authenticated'
        };
      }

      const endpoint = `${this.baseUrl}/${notificationId}/dismiss?userId=${userId}`;
      console.log('📡 Dismissing notification:', endpoint);

      const response = await api.put<ApiResponse<Notification>>(endpoint, {});

      if (response.error) {
        console.error('❌ API Error:', response.error.message);
        return {
          success: false,
          message: response.error.message || 'Failed to dismiss notification'
        };
      }

      if (!response.data) {
        console.error('❌ No data received from API');
        return { success: false, message: 'No data received from server' };
      }

      console.log('✅ Notification dismissed successfully');
      return response.data;
    } catch (error) {
      console.error('❌ Network error dismissing notification:', error);
      return {
        success: false,
        message: 'Network error occurred while dismissing notification'
      };
    }
  }

  /**
   * Get notification preferences
   */
  async getPreferences(): Promise<ApiResponse<NotificationPreferences>> {
    try {
      const userId = await getCurrentUserId();
      if (!userId) {
        return {
          success: false,
          message: 'User not authenticated'
        };
      }

      const endpoint = `/notification-preferences?userId=${userId}`;
      console.log('📡 Fetching notification preferences:', endpoint);

      const response = await api.get<ApiResponse<NotificationPreferences>>(endpoint);

      if (response.error) {
        console.error('❌ API Error:', response.error.message);
        return {
          success: false,
          message: response.error.message || 'Failed to fetch notification preferences'
        };
      }

      if (!response.data) {
        console.error('❌ No data received from API');
        return { success: false, message: 'No data received from server' };
      }

      console.log('✅ Notification preferences fetched successfully');
      return response.data;
    } catch (error) {
      console.error('❌ Network error fetching notification preferences:', error);
      return {
        success: false,
        message: 'Network error occurred while fetching notification preferences'
      };
    }
  }

  /**
   * Update notification preferences
   */
  async updatePreferences(preferences: UpdateNotificationPreferencesRequest): Promise<ApiResponse<NotificationPreferences>> {
    try {
      const userId = await getCurrentUserId();
      if (!userId) {
        return {
          success: false,
          message: 'User not authenticated'
        };
      }

      const endpoint = `/notification-preferences?userId=${userId}`;
      console.log('📡 Updating notification preferences:', endpoint, preferences);

      const response = await api.put<ApiResponse<NotificationPreferences>>(endpoint, preferences);

      if (response.error) {
        console.error('❌ API Error:', response.error.message);
        return {
          success: false,
          message: response.error.message || 'Failed to update notification preferences'
        };
      }

      if (!response.data) {
        console.error('❌ No data received from API');
        return { success: false, message: 'No data received from server' };
      }

      console.log('✅ Notification preferences updated successfully');
      return response.data;
    } catch (error) {
      console.error('❌ Network error updating notification preferences:', error);
      return {
        success: false,
        message: 'Network error occurred while updating notification preferences'
      };
    }
  }

  /**
   * Get unread notification count
   */
  async getUnreadCount(): Promise<number> {
    try {
      const response = await this.getNotifications({
        status: ['PENDING', 'SENT'],
        limit: 1
      });

      if (response.success && response.data) {
        return response.data.count;
      }
      return 0;
    } catch (error) {
      console.error('❌ Error fetching unread count:', error);
      return 0;
    }
  }

  /**
   * Mark multiple notifications as read
   */
  async markMultipleAsRead(notificationIds: string[]): Promise<ApiResponse<boolean>> {
    try {
      const promises = notificationIds.map(id => this.markAsRead(id));
      await Promise.all(promises);

      return {
        success: true,
        data: true,
        message: 'Notifications marked as read successfully'
      };
    } catch (error) {
      console.error('❌ Error marking multiple notifications as read:', error);
      return {
        success: false,
        message: 'Failed to mark notifications as read'
      };
    }
  }

  /**
   * Initialize default notification templates
   */
  async initializeTemplates(): Promise<ApiResponse<boolean>> {
    try {
      const endpoint = '/notification-templates/initialize';
      console.log('📡 Initializing notification templates:', endpoint);

      const response = await api.post<ApiResponse<boolean>>(endpoint, {});

      if (response.error) {
        console.error('❌ API Error:', response.error.message);
        return {
          success: false,
          message: response.error.message || 'Failed to initialize notification templates'
        };
      }

      if (!response.data) {
        console.error('❌ No data received from API');
        return { success: false, message: 'No data received from server' };
      }

      console.log('✅ Notification templates initialized successfully');
      return response.data;
    } catch (error) {
      console.error('❌ Network error initializing notification templates:', error);
      return {
        success: false,
        message: 'Network error occurred while initializing notification templates'
      };
    }
  }
}

// Export singleton instance
export const notificationService = new NotificationService();

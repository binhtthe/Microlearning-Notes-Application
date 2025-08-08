import axiosInstance, { getCurrentUserId } from '@/API/axiosInstance';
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
} from '@/types/notification';

/**
 * Notification Service
 * 
 * This service handles all notification-related API calls including
 * fetching notifications, managing preferences, and creating notifications.
 */
class NotificationService {
  private baseUrl: string;

  constructor() {
    this.baseUrl = '/notifications';
  }

  /**
   * Get notifications for the current user
   */
  async getNotifications(params?: Omit<GetNotificationsRequest, 'userId'>): Promise<ApiResponse<PaginatedResponse<Notification>>> {
    try {
      const userId = getCurrentUserId();
      if (!userId) {
        throw new Error('User not authenticated');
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

      const response = await axiosInstance.get(`${this.baseUrl}?${queryParams.toString()}`);
      return response.data;
    } catch (error) {
      console.error('Error fetching notifications:', error);
      throw error;
    }
  }

  /**
   * Get a specific notification by ID
   */
  async getNotificationById(notificationId: string): Promise<ApiResponse<Notification>> {
    try {
      const userId = getCurrentUserId();
      if (!userId) {
        throw new Error('User not authenticated');
      }

      const response = await axiosInstance.get(`${this.baseUrl}/${notificationId}?userId=${userId}`);
      return response.data;
    } catch (error) {
      console.error('Error fetching notification:', error);
      throw error;
    }
  }

  /**
   * Create a new notification
   */
  async createNotification(request: Omit<CreateNotificationRequest, 'userId'>): Promise<ApiResponse<Notification>> {
    try {
      const userId = getCurrentUserId();
      if (!userId) {
        throw new Error('User not authenticated');
      }

      const payload: CreateNotificationRequest = {
        ...request,
        userId
      };

      const response = await axiosInstance.post(this.baseUrl, payload);
      return response.data;
    } catch (error) {
      console.error('Error creating notification:', error);
      throw error;
    }
  }

  /**
   * Create notification from template
   */
  async createFromTemplate(request: Omit<CreateFromTemplateRequest, 'userId'>): Promise<ApiResponse<Notification>> {
    try {
      const userId = getCurrentUserId();
      if (!userId) {
        throw new Error('User not authenticated');
      }

      const payload: CreateFromTemplateRequest = {
        ...request,
        userId
      };

      const response = await axiosInstance.post(`${this.baseUrl}/from-template`, payload);
      return response.data;
    } catch (error) {
      console.error('Error creating notification from template:', error);
      throw error;
    }
  }

  /**
   * Mark notification as read
   */
  async markAsRead(notificationId: string): Promise<ApiResponse<Notification>> {
    try {
      const userId = getCurrentUserId();
      if (!userId) {
        throw new Error('User not authenticated');
      }

      const response = await axiosInstance.put(`${this.baseUrl}/${notificationId}/read?userId=${userId}`);
      return response.data;
    } catch (error) {
      console.error('Error marking notification as read:', error);
      throw error;
    }
  }

  /**
   * Dismiss notification
   */
  async dismissNotification(notificationId: string): Promise<ApiResponse<Notification>> {
    try {
      const userId = getCurrentUserId();
      if (!userId) {
        throw new Error('User not authenticated');
      }

      const response = await axiosInstance.put(`${this.baseUrl}/${notificationId}/dismiss?userId=${userId}`);
      return response.data;
    } catch (error) {
      console.error('Error dismissing notification:', error);
      throw error;
    }
  }

  /**
   * Get notification preferences
   */
  async getPreferences(): Promise<ApiResponse<NotificationPreferences>> {
    try {
      const userId = getCurrentUserId();
      if (!userId) {
        throw new Error('User not authenticated');
      }

      const response = await axiosInstance.get(`/notification-preferences?userId=${userId}`);
      return response.data;
    } catch (error) {
      console.error('Error fetching notification preferences:', error);
      throw error;
    }
  }

  /**
   * Update notification preferences
   */
  async updatePreferences(preferences: UpdateNotificationPreferencesRequest): Promise<ApiResponse<NotificationPreferences>> {
    try {
      const userId = getCurrentUserId();
      if (!userId) {
        throw new Error('User not authenticated');
      }

      const response = await axiosInstance.put(`/notification-preferences?userId=${userId}`, preferences);
      return response.data;
    } catch (error) {
      console.error('Error updating notification preferences:', error);
      throw error;
    }
  }

  /**
   * Initialize default notification templates
   */
  async initializeTemplates(): Promise<ApiResponse<boolean>> {
    try {
      const response = await axiosInstance.post('/notification-templates/initialize');
      return response.data;
    } catch (error) {
      console.error('Error initializing notification templates:', error);
      throw error;
    }
  }

  /**
   * Schedule notifications for a user
   */
  async scheduleNotifications(request: Omit<CreateFromTemplateRequest, 'userId'>): Promise<ApiResponse<Notification[]>> {
    try {
      const userId = getCurrentUserId();
      if (!userId) {
        throw new Error('User not authenticated');
      }

      const payload: CreateFromTemplateRequest = {
        ...request,
        userId
      };

      const response = await axiosInstance.post(`${this.baseUrl}/schedule`, payload);
      return response.data;
    } catch (error) {
      console.error('Error scheduling notifications:', error);
      throw error;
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
      console.error('Error fetching unread count:', error);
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
      console.error('Error marking multiple notifications as read:', error);
      throw error;
    }
  }
}

export const notificationService = new NotificationService();

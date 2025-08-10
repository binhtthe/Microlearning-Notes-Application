import { useState, useEffect, useCallback } from 'react';
import { notificationService } from '@/services/notificationService';
import { 
  Notification, 
  NotificationPreferences, 
  NotificationStatus, 
  NotificationType,
  GetNotificationsRequest 
} from '@/types/notification';

interface UseNotificationsOptions {
  autoRefresh?: boolean;
  refreshInterval?: number;
  initialFilter?: NotificationStatus | 'ALL';
  initialTypeFilter?: NotificationType | 'ALL';
  limit?: number;
}

interface UseNotificationsReturn {
  notifications: Notification[];
  preferences: NotificationPreferences | null;
  unreadCount: number;
  loading: boolean;
  refreshing: boolean;
  error: string | null;
  
  // Actions
  loadNotifications: (isRefresh?: boolean) => Promise<void>;
  loadPreferences: () => Promise<void>;
  markAsRead: (notificationId: string) => Promise<boolean>;
  dismissNotification: (notificationId: string) => Promise<boolean>;
  updatePreferences: (updates: Partial<NotificationPreferences>) => Promise<boolean>;
  refresh: () => Promise<void>;
  
  // Filters
  filter: NotificationStatus | 'ALL';
  setFilter: (filter: NotificationStatus | 'ALL') => void;
  typeFilter: NotificationType | 'ALL';
  setTypeFilter: (filter: NotificationType | 'ALL') => void;
}

export const useNotifications = (options: UseNotificationsOptions = {}): UseNotificationsReturn => {
  const {
    autoRefresh = true,
    refreshInterval = 30000, // 30 seconds
    initialFilter = 'ALL',
    initialTypeFilter = 'ALL',
    limit = 20
  } = options;

  // State
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [preferences, setPreferences] = useState<NotificationPreferences | null>(null);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<NotificationStatus | 'ALL'>(initialFilter);
  const [typeFilter, setTypeFilter] = useState<NotificationType | 'ALL'>(initialTypeFilter);

  // Load notifications
  const loadNotifications = useCallback(async (isRefresh = false) => {
    try {
      if (isRefresh) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }
      setError(null);

      const params: Omit<GetNotificationsRequest, 'userId'> = { limit };
      
      if (filter !== 'ALL') {
        params.status = [filter];
      }
      
      if (typeFilter !== 'ALL') {
        params.type = [typeFilter];
      }

      const response = await notificationService.getNotifications(params);
      
      if (response.success && response.data) {
        // Handle both API response formats: data.notifications or data.items
        const notificationArray = (response.data as { notifications?: unknown[]; items?: unknown[] }).notifications || (response.data as { notifications?: unknown[]; items?: unknown[] }).items || [];
        setNotifications(notificationArray as Notification[]);
      } else {
        setError(response.message || 'Failed to load notifications');
      }
    } catch (err) {
      setError('An error occurred while loading notifications');
      console.error('Error loading notifications:', err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [filter, typeFilter, limit]);

  // Load preferences
  const loadPreferences = useCallback(async () => {
    try {
      const response = await notificationService.getPreferences();
      
      if (response.success && response.data) {
        setPreferences(response.data);
      } else {
        console.error('Failed to load preferences:', response.message);
      }
    } catch (err) {
      console.error('Error loading preferences:', err);
    }
  }, []);

  // Load unread count
  const loadUnreadCount = useCallback(async () => {
    try {
      const count = await notificationService.getUnreadCount();
      setUnreadCount(count);
    } catch (err) {
      console.error('Error loading unread count:', err);
    }
  }, []);

  // Mark notification as read
  const markAsRead = useCallback(async (notificationId: string): Promise<boolean> => {
    try {
      const response = await notificationService.markAsRead(notificationId);
      if (response.success && response.data) {
        setNotifications(prev => 
          prev.map(n => 
            n.notificationId === notificationId 
              ? { ...n, status: 'read' as NotificationStatus, readAt: new Date().toISOString() }
              : n
          )
        );
        setUnreadCount(prev => Math.max(0, prev - 1));
        return true;
      }
      return false;
    } catch (err) {
      console.error('Error marking notification as read:', err);
      return false;
    }
  }, []);

  // Dismiss notification
  const dismissNotification = useCallback(async (notificationId: string): Promise<boolean> => {
    try {
      const response = await notificationService.dismissNotification(notificationId);
      if (response.success) {
        setNotifications(prev => 
          prev.filter(n => n.notificationId !== notificationId)
        );
        setUnreadCount(prev => Math.max(0, prev - 1));
        return true;
      }
      return false;
    } catch (err) {
      console.error('Error dismissing notification:', err);
      return false;
    }
  }, []);

  // Update preferences
  const updatePreferences = useCallback(async (updates: Partial<NotificationPreferences>): Promise<boolean> => {
    try {
      const response = await notificationService.updatePreferences(updates);
      if (response.success && response.data) {
        setPreferences(response.data);
        return true;
      }
      return false;
    } catch (err) {
      console.error('Error updating preferences:', err);
      return false;
    }
  }, []);

  // Refresh all data
  const refresh = useCallback(async () => {
    await Promise.all([
      loadNotifications(true),
      loadPreferences(),
      loadUnreadCount()
    ]);
  }, [loadNotifications, loadPreferences, loadUnreadCount]);

  // Effects
  useEffect(() => {
    loadNotifications();
    loadPreferences();
    loadUnreadCount();
  }, [loadNotifications, loadPreferences, loadUnreadCount]);

  useEffect(() => {
    if (autoRefresh) {
      const interval = setInterval(() => {
        loadUnreadCount();
      }, refreshInterval);

      return () => clearInterval(interval);
    }
  }, [autoRefresh, refreshInterval, loadUnreadCount]);

  return {
    notifications,
    preferences,
    unreadCount,
    loading,
    refreshing,
    error,
    
    // Actions
    loadNotifications,
    loadPreferences,
    markAsRead,
    dismissNotification,
    updatePreferences,
    refresh,
    
    // Filters
    filter,
    setFilter,
    typeFilter,
    setTypeFilter,
  };
};

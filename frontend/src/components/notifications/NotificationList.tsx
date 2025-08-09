'use client';

import React, { useState, useEffect } from 'react';
import { Bell, Check, X, Clock, AlertCircle, Info, Trophy, BookOpen, Settings } from 'lucide-react';
import { notificationService } from '@/services/notificationService';
import { Notification, NotificationType, NotificationStatus, NotificationPriority, UserVisibleNotificationStatus } from '@/types/notification';

interface NotificationListProps {
  className?: string;
  limit?: number;
  currentPage?: number;
  showFilters?: boolean;
  searchTerm?: string;
  typeFilter?: NotificationType | 'ALL';
  statusFilter?: UserVisibleNotificationStatus | 'ALL';
  priorityFilter?: NotificationPriority | 'ALL';
  onTotalChange?: (total: number) => void;
}

const NotificationList: React.FC<NotificationListProps> = ({
  className = '',
  limit = 10,
  currentPage = 1,
  searchTerm = '',
  typeFilter = 'ALL',
  statusFilter = 'ALL',
  priorityFilter = 'ALL',
  onTotalChange
}) => {
  const [notifications, setNotifications] = useState<Notification[]>([]);

  // Ensure notifications is always an array and apply client-side filtering
  const rawNotifications = Array.isArray(notifications) ? notifications : [];

  // Apply client-side filtering for search term and priority
  const filteredNotifications = rawNotifications.filter(notification => {
    // Search filter
    if (searchTerm) {
      const searchLower = searchTerm.toLowerCase();
      const titleMatch = notification.title?.toLowerCase().includes(searchLower);
      const bodyMatch = notification.body?.toLowerCase().includes(searchLower);
      if (!titleMatch && !bodyMatch) return false;
    }

    // Priority filter (client-side since API doesn't support priority filtering yet)
    if (priorityFilter !== 'ALL' && notification.priority !== priorityFilter) {
      return false;
    }

    return true;
  });

  const safeNotifications = filteredNotifications;
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    loadNotifications();
  }, [searchTerm, typeFilter, statusFilter, priorityFilter, limit, currentPage]);

  const loadNotifications = async () => {
    try {
      setLoading(true);
      setError(null);

      const params: any = {
        limit,
        // For pagination, we can use offset-based approach if the backend supports it
        // or implement client-side pagination for now
      };

      // Only allow user-visible status filters
      if (statusFilter !== 'ALL') {
        // Ensure we only filter by user-visible statuses (backend uses uppercase)
        const userVisibleStatuses = ['SENT', 'READ', 'DISMISSED'];
        if (userVisibleStatuses.includes(statusFilter)) {
          params.status = [statusFilter];
        }

      }

      if (typeFilter !== 'ALL') {
        params.type = [typeFilter];
      }

      const response = await notificationService.getNotifications(params);

      if (response.success && response.data) {
        // Handle both API response formats: data.notifications or data.items
        const notificationArray = (response.data as any).notifications || (response.data as any).items || [];
        const totalCount = (response.data as any).totalCount || (response.data as any).count || notificationArray.length;

        if (Array.isArray(notificationArray)) {
          setNotifications(notificationArray);
          setError(null); // Clear any previous errors

          // Notify parent component of total count for pagination
          if (onTotalChange) {
            onTotalChange(totalCount);
          }
        } else {
          console.warn('No notifications array found in response:', response);
          setNotifications([]);
          setError('No notifications found');
          if (onTotalChange) {
            onTotalChange(0);
          }
        }
      } else {
        console.warn('Unexpected notification response format:', response);
        setNotifications([]);
        setError(response.message || 'Failed to load notifications');
        if (onTotalChange) {
          onTotalChange(0);
        }
      }
    } catch (err) {
      setError('An error occurred while loading notifications');
      setNotifications([]); // Set safe default
      console.error('Error loading notifications:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleMarkAsRead = async (notificationId: string, event: React.MouseEvent) => {
    event.stopPropagation();
    
    try {
      const response = await notificationService.markAsRead(notificationId);
      if (response.success) {
        setNotifications(prev =>
          prev && Array.isArray(prev) ? prev.map(n =>
            n.notificationId === notificationId
              ? { ...n, status: 'READ' as NotificationStatus, readAt: new Date().toISOString() }
              : n
          ) : []
        );
      }
    } catch (err) {
      console.error('Error marking notification as read:', err);
    }
  };

  const handleDismiss = async (notificationId: string, event: React.MouseEvent) => {
    event.stopPropagation();
    
    try {
      const response = await notificationService.dismissNotification(notificationId);
      if (response.success) {
        setNotifications(prev =>
          prev && Array.isArray(prev) ? prev.filter(n => n.notificationId !== notificationId) : []
        );
      }
    } catch (err) {
      console.error('Error dismissing notification:', err);
    }
  };

  const getNotificationIcon = (type: NotificationType) => {
    switch (type) {
      case 'STUDY_REMINDER':
        return <Clock className="w-5 h-5 text-blue-500" />;
      case 'ACHIEVEMENT':
        return <Trophy className="w-5 h-5 text-yellow-500" />;
      case 'CONTENT_UPDATE':
        return <BookOpen className="w-5 h-5 text-green-500" />;
      case 'PROGRESS_ALERT':
        return <AlertCircle className="w-5 h-5 text-orange-500" />;
      case 'SYSTEM':
        return <Settings className="w-5 h-5 text-gray-500" />;
      default:
        return <Info className="w-5 h-5 text-blue-500" />;
    }
  };

  const getPriorityColor = (priority: string) => {
    switch (priority) {
      case 'URGENT':
        return 'bg-white border-l-4 border-l-red-500 shadow-sm hover:shadow-lg';
      case 'HIGH':
        return 'bg-white border-l-4 border-l-orange-500 shadow-sm hover:shadow-lg';
      case 'MEDIUM':
        return 'bg-white border-l-4 border-l-blue-500 shadow-sm hover:shadow-lg';
      case 'LOW':
        return 'bg-white border-l-4 border-l-gray-400 shadow-sm hover:shadow-lg';
      default:
        return 'bg-white border-l-4 border-l-gray-400 shadow-sm hover:shadow-lg';
    }
  };

  const getPriorityBadge = (priority: string) => {
    switch (priority) {
      case 'URGENT':
        return 'bg-red-50 text-red-700 ring-1 ring-red-200';
      case 'HIGH':
        return 'bg-orange-50 text-orange-700 ring-1 ring-orange-200';
      case 'MEDIUM':
        return 'bg-blue-50 text-blue-700 ring-1 ring-blue-200';
      case 'LOW':
        return 'bg-gray-50 text-gray-600 ring-1 ring-gray-200';
      default:
        return 'bg-gray-50 text-gray-600 ring-1 ring-gray-200';
    }
  };

  const getTypeIcon = (type: NotificationType) => {
    switch (type) {
      case 'STUDY_REMINDER':
        return { icon: '📚', color: 'bg-blue-50 text-blue-600 ring-1 ring-blue-200' };
      case 'ACHIEVEMENT':
        return { icon: '🏆', color: 'bg-yellow-50 text-yellow-600 ring-1 ring-yellow-200' };
      case 'CONTENT_UPDATE':
        return { icon: '📝', color: 'bg-green-50 text-green-600 ring-1 ring-green-200' };
      case 'PROGRESS_ALERT':
        return { icon: '⚡', color: 'bg-orange-50 text-orange-600 ring-1 ring-orange-200' };
      case 'SYSTEM':
        return { icon: '⚙️', color: 'bg-purple-50 text-purple-600 ring-1 ring-purple-200' };
      default:
        return { icon: '📢', color: 'bg-gray-50 text-gray-600 ring-1 ring-gray-200' };
    }
  };

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffMins = Math.floor(diffMs / (1000 * 60));
    const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
    const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

    if (diffMins < 1) return 'Just now';
    if (diffMins < 60) return `${diffMins}m ago`;
    if (diffHours < 24) return `${diffHours}h ago`;
    if (diffDays < 7) return `${diffDays}d ago`;
    return date.toLocaleDateString();
  };

  if (loading) {
    return (
      <div className={`flex items-center justify-center p-8 ${className}`}>
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-500"></div>
      </div>
    );
  }

  if (error) {
    return (
      <div className={`p-4 bg-red-50 border border-red-200 rounded-lg ${className}`}>
        <p className="text-red-600">{error}</p>
        <button 
          onClick={loadNotifications}
          className="mt-2 px-4 py-2 bg-red-600 text-white rounded hover:bg-red-700"
        >
          Retry
        </button>
      </div>
    );
  }

  return (
    <div className={`space-y-4 ${className}`}>
      {/* Only user-visible notifications are shown (SENT, READ, DISMISSED) */}
      {/* System-level statuses (PENDING, FAILED) are filtered out by the backend */}

      {safeNotifications.length === 0 ? (
        <div className="text-center py-16 flex flex-col items-center justify-center">
          <div className="w-20 h-20 mx-auto mb-6 bg-gradient-to-br from-blue-50 to-indigo-100 rounded-2xl flex items-center justify-center shadow-sm">
            <Bell className="w-10 h-10 text-blue-500" />
          </div>
          <h3 className="text-xl font-semibold text-gray-900 mb-3 text-center">All caught up!</h3>
          <p className="text-gray-500 max-w-sm mx-auto leading-relaxed text-center">
            You have no new notifications. We'll let you know when something important happens.
          </p>
          <div className="mt-6 flex items-center justify-center space-x-2 text-xs text-gray-400">
            <div className="w-2 h-2 bg-green-400 rounded-full animate-pulse"></div>
            <span>Notifications are enabled</span>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          {safeNotifications.map((notification) => {
            const typeInfo = getTypeIcon(notification.type);
            return (
              <div
                key={notification.notificationId}
                className={`
                  group relative rounded-2xl border border-gray-200 transition-all duration-300 ease-out
                  hover:border-gray-300 hover:shadow-xl hover:-translate-y-0.5
                  ${getPriorityColor(notification.priority)}
                  ${notification.status === 'READ' ? 'opacity-75' : ''}
                `}
              >
                {/* Main content area */}
                <div className="p-6">
                  {/* Header section */}
                  <div className="flex items-start justify-between mb-4">
                    <div className="flex items-start space-x-4 flex-1 min-w-0">
                      {/* Type icon with emoji */}
                      <div className={`flex-shrink-0 w-12 h-12 rounded-xl flex items-center justify-center text-lg ${typeInfo.color}`}>
                        <span className="text-xl">{typeInfo.icon}</span>
                      </div>

                      {/* Content */}
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center space-x-3 mb-2">
                          <h3 className="text-lg font-semibold text-gray-900 truncate">
                            {notification.title}
                          </h3>
                          {notification.status === 'SENT' && (
                            <div className="flex-shrink-0 w-2.5 h-2.5 bg-blue-500 rounded-full animate-pulse"></div>
                          )}
                        </div>
                        <p className="text-gray-600 leading-relaxed line-clamp-2 text-sm">
                          {notification.body}
                        </p>
                      </div>
                    </div>

                    {/* Action buttons */}
                    <div className="flex items-center space-x-2 ml-6 flex-shrink-0">
                      {notification.status !== 'READ' && (
                        <button
                          onClick={(e) => handleMarkAsRead(notification.notificationId, e)}
                          className="group/btn p-2.5 text-gray-400 hover:text-green-600 hover:bg-green-50 rounded-xl transition-all duration-200 hover:scale-105"
                          title="Mark as read"
                        >
                          <Check className="w-4 h-4" />
                        </button>
                      )}
                      <button
                        onClick={(e) => handleDismiss(notification.notificationId, e)}
                        className="group/btn p-2.5 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-xl transition-all duration-200 hover:scale-105"
                        title="Dismiss"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {/* Footer section */}
                  <div className="flex items-center justify-between pt-4 border-t border-gray-100">
                    <div className="flex items-center space-x-6 text-xs text-gray-500">
                      <div className="flex items-center space-x-1.5">
                        <div className="w-3 h-3 rounded-full bg-gray-200 flex items-center justify-center">
                          <div className="w-1 h-1 bg-gray-400 rounded-full"></div>
                        </div>
                        <span className="font-medium">{formatDate(notification.createdAt)}</span>
                      </div>
                      <div className="flex items-center space-x-1.5">
                        <div className="w-3 h-3 rounded-full bg-gray-200 flex items-center justify-center">
                          <div className="w-1 h-1 bg-gray-400 rounded-full"></div>
                        </div>
                        <span className="capitalize font-medium">
                          {notification.type.toLowerCase().replace('_', ' ')}
                        </span>
                      </div>
                    </div>

                    {/* Priority badge */}
                    <div className={`px-3 py-1.5 rounded-full text-xs font-semibold ${getPriorityBadge(notification.priority)}`}>
                      {notification.priority.toLowerCase()}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default NotificationList;

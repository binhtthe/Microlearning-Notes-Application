'use client';

import React, { useState, useEffect } from 'react';
import { Bell, Check, X, Clock, AlertCircle, Info, Trophy, BookOpen, Settings } from 'lucide-react';
import { notificationService } from '@/services/notificationService';
import { Notification, NotificationType, NotificationStatus } from '@/types/notification';

interface NotificationListProps {
  className?: string;
  limit?: number;
  showFilters?: boolean;
  onNotificationClick?: (notification: Notification) => void;
}

const NotificationList: React.FC<NotificationListProps> = ({
  className = '',
  limit = 20,
  showFilters = true,
  onNotificationClick
}) => {
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<NotificationStatus | 'ALL'>('ALL');
  const [typeFilter, setTypeFilter] = useState<NotificationType | 'ALL'>('ALL');

  useEffect(() => {
    loadNotifications();
  }, [filter, typeFilter, limit]);

  const loadNotifications = async () => {
    try {
      setLoading(true);
      setError(null);

      const params: any = { limit };
      
      if (filter !== 'ALL') {
        params.status = [filter];
      }
      
      if (typeFilter !== 'ALL') {
        params.type = [typeFilter];
      }

      const response = await notificationService.getNotifications(params);
      
      if (response.success && response.data) {
        setNotifications(response.data.items);
      } else {
        setError(response.message || 'Failed to load notifications');
      }
    } catch (err) {
      setError('An error occurred while loading notifications');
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
          prev.map(n => 
            n.notificationId === notificationId 
              ? { ...n, status: 'READ' as NotificationStatus, readAt: new Date().toISOString() }
              : n
          )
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
          prev.filter(n => n.notificationId !== notificationId)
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
        return 'border-l-red-500 bg-red-50';
      case 'HIGH':
        return 'border-l-orange-500 bg-orange-50';
      case 'MEDIUM':
        return 'border-l-yellow-500 bg-yellow-50';
      case 'LOW':
        return 'border-l-blue-500 bg-blue-50';
      default:
        return 'border-l-gray-500 bg-gray-50';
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
      {showFilters && (
        <div className="flex flex-wrap gap-4 p-4 bg-gray-50 rounded-lg">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Status</label>
            <select
              value={filter}
              onChange={(e) => setFilter(e.target.value as NotificationStatus | 'ALL')}
              className="px-3 py-2 border border-gray-300 rounded-md text-sm"
            >
              <option value="ALL">All</option>
              <option value="PENDING">Pending</option>
              <option value="SENT">Sent</option>
              <option value="READ">Read</option>
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Type</label>
            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value as NotificationType | 'ALL')}
              className="px-3 py-2 border border-gray-300 rounded-md text-sm"
            >
              <option value="ALL">All Types</option>
              <option value="STUDY_REMINDER">Study Reminders</option>
              <option value="ACHIEVEMENT">Achievements</option>
              <option value="CONTENT_UPDATE">Content Updates</option>
              <option value="PROGRESS_ALERT">Progress Alerts</option>
              <option value="SYSTEM">System</option>
            </select>
          </div>
        </div>
      )}

      {notifications.length === 0 ? (
        <div className="text-center py-8 text-gray-500">
          <Bell className="w-12 h-12 mx-auto mb-4 text-gray-300" />
          <p>No notifications found</p>
        </div>
      ) : (
        <div className="space-y-2">
          {notifications.map((notification) => (
            <div
              key={notification.notificationId}
              onClick={() => onNotificationClick?.(notification)}
              className={`
                p-4 border-l-4 rounded-lg cursor-pointer transition-all hover:shadow-md
                ${getPriorityColor(notification.priority)}
                ${notification.status === 'READ' ? 'opacity-75' : ''}
              `}
            >
              <div className="flex items-start justify-between">
                <div className="flex items-start space-x-3 flex-1">
                  {getNotificationIcon(notification.type)}
                  <div className="flex-1 min-w-0">
                    <h4 className="text-sm font-medium text-gray-900 truncate">
                      {notification.title}
                    </h4>
                    <p className="text-sm text-gray-600 mt-1 line-clamp-2">
                      {notification.body}
                    </p>
                    <div className="flex items-center space-x-4 mt-2 text-xs text-gray-500">
                      <span>{formatDate(notification.createdAt)}</span>
                      <span className="capitalize">{notification.type.toLowerCase().replace('_', ' ')}</span>
                      <span className="capitalize">{notification.priority.toLowerCase()}</span>
                    </div>
                  </div>
                </div>
                <div className="flex items-center space-x-2 ml-4">
                  {notification.status !== 'READ' && (
                    <button
                      onClick={(e) => handleMarkAsRead(notification.notificationId, e)}
                      className="p-1 text-gray-400 hover:text-green-600 transition-colors"
                      title="Mark as read"
                    >
                      <Check className="w-4 h-4" />
                    </button>
                  )}
                  <button
                    onClick={(e) => handleDismiss(notification.notificationId, e)}
                    className="p-1 text-gray-400 hover:text-red-600 transition-colors"
                    title="Dismiss"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default NotificationList;

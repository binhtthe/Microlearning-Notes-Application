import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  RefreshControl,
  ActivityIndicator,
  Alert,
  StyleSheet,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { notificationService } from '../../services/api';
import { Notification, NotificationType, NotificationStatus } from '../../types/notification';
import { colors } from '../../theme';

interface NotificationListProps {
  onNotificationPress?: (notification: Notification) => void;
  filter?: NotificationStatus | 'ALL';
  typeFilter?: NotificationType | 'ALL';
  limit?: number;
}

const NotificationList: React.FC<NotificationListProps> = ({
  onNotificationPress,
  filter = 'ALL',
  typeFilter = 'ALL',
  limit = 20,
}) => {
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    loadNotifications();
  }, [filter, typeFilter, limit]);

  const loadNotifications = async (isRefresh = false) => {
    try {
      if (isRefresh) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }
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
      setRefreshing(false);
    }
  };

  const handleRefresh = () => {
    loadNotifications(true);
  };

  const handleMarkAsRead = async (notificationId: string) => {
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
      Alert.alert('Error', 'Failed to mark notification as read');
    }
  };

  const handleDismiss = async (notificationId: string) => {
    try {
      const response = await notificationService.dismissNotification(notificationId);
      if (response.success) {
        setNotifications(prev => 
          prev.filter(n => n.notificationId !== notificationId)
        );
      }
    } catch (err) {
      console.error('Error dismissing notification:', err);
      Alert.alert('Error', 'Failed to dismiss notification');
    }
  };

  const getNotificationIcon = (type: NotificationType): keyof typeof Ionicons.glyphMap => {
    switch (type) {
      case 'STUDY_REMINDER':
        return 'time-outline';
      case 'ACHIEVEMENT':
        return 'trophy-outline';
      case 'CONTENT_UPDATE':
        return 'book-outline';
      case 'PROGRESS_ALERT':
        return 'alert-circle-outline';
      case 'SYSTEM':
        return 'settings-outline';
      default:
        return 'information-circle-outline';
    }
  };

  const getNotificationColor = (type: NotificationType) => {
    switch (type) {
      case 'STUDY_REMINDER':
        return colors.blue;
      case 'ACHIEVEMENT':
        return colors.yellow;
      case 'CONTENT_UPDATE':
        return colors.green;
      case 'PROGRESS_ALERT':
        return colors.orange;
      case 'SYSTEM':
        return colors.gray;
      default:
        return colors.blue;
    }
  };

  const getPriorityColor = (priority: string) => {
    switch (priority) {
      case 'URGENT':
        return colors.red;
      case 'HIGH':
        return colors.orange;
      case 'MEDIUM':
        return colors.yellow;
      case 'LOW':
        return colors.blue;
      default:
        return colors.gray;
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

  const renderNotificationItem = ({ item }: { item: Notification }) => {
    const iconName = getNotificationIcon(item.type);
    const iconColor = getNotificationColor(item.type);
    const priorityColor = getPriorityColor(item.priority);
    const isUnread = item.status !== 'READ';

    return (
      <TouchableOpacity
        style={[
          styles.notificationItem,
          { borderLeftColor: priorityColor },
          isUnread && styles.unreadItem
        ]}
        onPress={() => onNotificationPress?.(item)}
        activeOpacity={0.7}
      >
        <View style={styles.notificationContent}>
          <View style={styles.notificationHeader}>
            <View style={styles.iconContainer}>
              <Ionicons name={iconName} size={24} color={iconColor} />
            </View>
            <View style={styles.notificationInfo}>
              <Text style={[styles.title, isUnread && styles.unreadText]} numberOfLines={2}>
                {item.title}
              </Text>
              <Text style={styles.body} numberOfLines={3}>
                {item.body}
              </Text>
              <View style={styles.metaInfo}>
                <Text style={styles.metaText}>{formatDate(item.createdAt)}</Text>
                <Text style={styles.metaText}>•</Text>
                <Text style={styles.metaText}>{item.type.replace('_', ' ')}</Text>
                <Text style={styles.metaText}>•</Text>
                <Text style={styles.metaText}>{item.priority}</Text>
              </View>
            </View>
          </View>
          
          <View style={styles.actionButtons}>
            {isUnread && (
              <TouchableOpacity
                style={styles.actionButton}
                onPress={() => handleMarkAsRead(item.notificationId)}
              >
                <Ionicons name="checkmark" size={16} color={colors.green} />
              </TouchableOpacity>
            )}
            <TouchableOpacity
              style={styles.actionButton}
              onPress={() => handleDismiss(item.notificationId)}
            >
              <Ionicons name="close" size={16} color={colors.red} />
            </TouchableOpacity>
          </View>
        </View>
      </TouchableOpacity>
    );
  };

  const renderEmptyState = () => (
    <View style={styles.emptyState}>
      <Ionicons name="notifications-outline" size={64} color={colors.gray} />
      <Text style={styles.emptyText}>No notifications found</Text>
    </View>
  );

  const renderError = () => (
    <View style={styles.errorState}>
      <Text style={styles.errorText}>{error}</Text>
      <TouchableOpacity style={styles.retryButton} onPress={() => loadNotifications()}>
        <Text style={styles.retryText}>Retry</Text>
      </TouchableOpacity>
    </View>
  );

  if (loading && !refreshing) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={colors.blue} />
      </View>
    );
  }

  if (error && notifications.length === 0) {
    return renderError();
  }

  return (
    <FlatList
      data={notifications}
      renderItem={renderNotificationItem}
      keyExtractor={(item) => item.notificationId}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={handleRefresh} />
      }
      ListEmptyComponent={renderEmptyState}
      contentContainerStyle={notifications.length === 0 ? styles.emptyContainer : undefined}
      showsVerticalScrollIndicator={false}
    />
  );
};

const styles = StyleSheet.create({
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 32,
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  emptyState: {
    alignItems: 'center',
    padding: 32,
  },
  emptyText: {
    fontSize: 16,
    color: colors.gray,
    marginTop: 16,
  },
  errorState: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 32,
  },
  errorText: {
    fontSize: 16,
    color: colors.red,
    textAlign: 'center',
    marginBottom: 16,
  },
  retryButton: {
    backgroundColor: colors.red,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 8,
  },
  retryText: {
    color: 'white',
    fontWeight: '600',
  },
  notificationItem: {
    backgroundColor: 'white',
    marginHorizontal: 16,
    marginVertical: 4,
    borderRadius: 12,
    borderLeftWidth: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  unreadItem: {
    backgroundColor: '#f8fafc',
  },
  notificationContent: {
    padding: 16,
  },
  notificationHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  iconContainer: {
    marginRight: 12,
    marginTop: 2,
  },
  notificationInfo: {
    flex: 1,
  },
  title: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1f2937',
    marginBottom: 4,
  },
  unreadText: {
    fontWeight: '700',
  },
  body: {
    fontSize: 14,
    color: '#6b7280',
    lineHeight: 20,
    marginBottom: 8,
  },
  metaInfo: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  metaText: {
    fontSize: 12,
    color: '#9ca3af',
    marginRight: 8,
  },
  actionButtons: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    marginTop: 12,
  },
  actionButton: {
    padding: 8,
    marginLeft: 8,
  },
});

export default NotificationList;

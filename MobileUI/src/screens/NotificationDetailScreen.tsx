import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  SafeAreaView,
  StatusBar,
  Alert,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { StackNavigationProp } from '@react-navigation/stack';
import { RouteProp } from '@react-navigation/native';
import { notificationService } from '../services/api';
import { Notification, NotificationType } from '../types/notification';
import { colors } from '../theme';

type RootStackParamList = {
  Notifications: undefined;
  NotificationDetail: { notification: Notification };
};

type NotificationDetailScreenNavigationProp = StackNavigationProp<RootStackParamList, 'NotificationDetail'>;
type NotificationDetailScreenRouteProp = RouteProp<RootStackParamList, 'NotificationDetail'>;

interface Props {
  navigation: NotificationDetailScreenNavigationProp;
  route: NotificationDetailScreenRouteProp;
}

const NotificationDetailScreen: React.FC<Props> = ({ navigation, route }) => {
  const [notification, setNotification] = useState<Notification>(route.params.notification);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    // Mark as read when viewing
    if (notification.status !== 'read') {
      markAsRead();
    }
  }, []);

  const markAsRead = async () => {
    try {
      const response = await notificationService.markAsRead(notification.notificationId);
      if (response.success && response.data) {
        setNotification(response.data);
      }
    } catch (error) {
      console.error('Error marking notification as read:', error);
    }
  };

  const handleDismiss = async () => {
    Alert.alert(
      'Dismiss Notification',
      'Are you sure you want to dismiss this notification?',
      [
        {
          text: 'Cancel',
          style: 'cancel',
        },
        {
          text: 'Dismiss',
          style: 'destructive',
          onPress: async () => {
            try {
              setLoading(true);
              const response = await notificationService.dismissNotification(notification.notificationId);
              if (response.success) {
                navigation.goBack();
              } else {
                Alert.alert('Error', 'Failed to dismiss notification');
              }
            } catch (error) {
              console.error('Error dismissing notification:', error);
              Alert.alert('Error', 'Failed to dismiss notification');
            } finally {
              setLoading(false);
            }
          },
        },
      ]
    );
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
    return date.toLocaleString();
  };

  const iconName = getNotificationIcon(notification.type);
  const iconColor = getNotificationColor(notification.type);
  const priorityColor = getPriorityColor(notification.priority);

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" backgroundColor="white" />
      
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => navigation.goBack()}
        >
          <Ionicons name="arrow-back" size={24} color={colors.gray} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Notification</Text>
        <TouchableOpacity
          style={styles.dismissButton}
          onPress={handleDismiss}
          disabled={loading}
        >
          <Ionicons name="trash-outline" size={20} color={colors.red} />
        </TouchableOpacity>
      </View>

      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        {/* Priority Indicator */}
        <View style={[styles.priorityBar, { backgroundColor: priorityColor }]} />

        {/* Main Content */}
        <View style={styles.mainContent}>
          {/* Icon and Type */}
          <View style={styles.iconSection}>
            <View style={[styles.iconContainer, { backgroundColor: iconColor + '20' }]}>
              <Ionicons name={iconName} size={32} color={iconColor} />
            </View>
            <View style={styles.typeInfo}>
              <Text style={styles.typeText}>
                {notification.type.replace('_', ' ')}
              </Text>
              <Text style={styles.subtypeText}>
                {notification.subType.replace('_', ' ')}
              </Text>
            </View>
          </View>

          {/* Title */}
          <Text style={styles.title}>{notification.title}</Text>

          {/* Body */}
          <Text style={styles.body}>{notification.body}</Text>

          {/* Metadata */}
          <View style={styles.metadataSection}>
            <View style={styles.metadataRow}>
              <Text style={styles.metadataLabel}>Priority:</Text>
              <View style={[styles.priorityBadge, { backgroundColor: priorityColor }]}>
                <Text style={styles.priorityText}>{notification.priority}</Text>
              </View>
            </View>

            <View style={styles.metadataRow}>
              <Text style={styles.metadataLabel}>Status:</Text>
              <Text style={styles.metadataValue}>
                {notification.status.charAt(0).toUpperCase() + notification.status.slice(1).toLowerCase()}
              </Text>
            </View>

            <View style={styles.metadataRow}>
              <Text style={styles.metadataLabel}>Created:</Text>
              <Text style={styles.metadataValue}>
                {formatDate(notification.createdAt)}
              </Text>
            </View>

            {notification.scheduledFor && (
              <View style={styles.metadataRow}>
                <Text style={styles.metadataLabel}>Scheduled:</Text>
                <Text style={styles.metadataValue}>
                  {formatDate(notification.scheduledFor)}
                </Text>
              </View>
            )}

            {notification.sentAt && (
              <View style={styles.metadataRow}>
                <Text style={styles.metadataLabel}>Sent:</Text>
                <Text style={styles.metadataValue}>
                  {formatDate(notification.sentAt)}
                </Text>
              </View>
            )}

            {notification.readAt && (
              <View style={styles.metadataRow}>
                <Text style={styles.metadataLabel}>Read:</Text>
                <Text style={styles.metadataValue}>
                  {formatDate(notification.readAt)}
                </Text>
              </View>
            )}
          </View>

          {/* Additional Metadata */}
          {notification.metadata && Object.keys(notification.metadata).length > 0 && (
            <View style={styles.additionalMetadata}>
              <Text style={styles.sectionTitle}>Additional Information</Text>
              {Object.entries(notification.metadata).map(([key, value]) => (
                <View key={key} style={styles.metadataRow}>
                  <Text style={styles.metadataLabel}>{key}:</Text>
                  <Text style={styles.metadataValue}>
                    {typeof value === 'object' ? JSON.stringify(value) : String(value)}
                  </Text>
                </View>
              ))}
            </View>
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f8fafc',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: 'white',
    borderBottomWidth: 1,
    borderBottomColor: '#e5e7eb',
  },
  backButton: {
    padding: 4,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#1f2937',
  },
  dismissButton: {
    padding: 4,
  },
  content: {
    flex: 1,
  },
  priorityBar: {
    height: 4,
  },
  mainContent: {
    padding: 16,
  },
  iconSection: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
  },
  iconContainer: {
    width: 60,
    height: 60,
    borderRadius: 30,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 16,
  },
  typeInfo: {
    flex: 1,
  },
  typeText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1f2937',
    textTransform: 'capitalize',
  },
  subtypeText: {
    fontSize: 14,
    color: '#6b7280',
    textTransform: 'capitalize',
    marginTop: 2,
  },
  title: {
    fontSize: 24,
    fontWeight: '700',
    color: '#1f2937',
    marginBottom: 16,
    lineHeight: 32,
  },
  body: {
    fontSize: 16,
    color: '#374151',
    lineHeight: 24,
    marginBottom: 24,
  },
  metadataSection: {
    backgroundColor: 'white',
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#1f2937',
    marginBottom: 12,
  },
  metadataRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#f3f4f6',
  },
  metadataLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: '#6b7280',
    flex: 1,
  },
  metadataValue: {
    fontSize: 14,
    color: '#1f2937',
    flex: 2,
    textAlign: 'right',
  },
  priorityBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
  },
  priorityText: {
    fontSize: 12,
    fontWeight: '600',
    color: 'white',
  },
  additionalMetadata: {
    backgroundColor: 'white',
    borderRadius: 12,
    padding: 16,
  },
});

export default NotificationDetailScreen;

import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { notificationService } from '../../services/api';
import { colors } from '../../theme';

interface NotificationBadgeProps {
  onPress?: () => void;
  size?: 'small' | 'medium' | 'large';
  showCount?: boolean;
  style?: any;
}

const NotificationBadge: React.FC<NotificationBadgeProps> = ({
  onPress,
  size = 'medium',
  showCount = true,
  style,
}) => {
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    loadUnreadCount();
    
    // Load unread count every 30 seconds
    const interval = setInterval(loadUnreadCount, 30000);
    return () => clearInterval(interval);
  }, []);

  const loadUnreadCount = async () => {
    try {
      setLoading(true);
      const count = await notificationService.getUnreadCount();
      setUnreadCount(count);
    } catch (error) {
      console.error('Error loading unread count:', error);
    } finally {
      setLoading(false);
    }
  };

  const getSizeStyles = () => {
    switch (size) {
      case 'small':
        return {
          container: styles.smallContainer,
          icon: 20,
          badge: styles.smallBadge,
          badgeText: styles.smallBadgeText,
        };
      case 'large':
        return {
          container: styles.largeContainer,
          icon: 32,
          badge: styles.largeBadge,
          badgeText: styles.largeBadgeText,
        };
      default:
        return {
          container: styles.mediumContainer,
          icon: 24,
          badge: styles.mediumBadge,
          badgeText: styles.mediumBadgeText,
        };
    }
  };

  const sizeStyles = getSizeStyles();

  return (
    <TouchableOpacity
      style={[sizeStyles.container, style]}
      onPress={onPress}
      activeOpacity={0.7}
    >
      <Ionicons
        name="notifications-outline"
        size={sizeStyles.icon}
        color={colors.gray}
      />
      
      {showCount && unreadCount > 0 && (
        <View style={[styles.badge, sizeStyles.badge]}>
          <Text style={[styles.badgeText, sizeStyles.badgeText]}>
            {unreadCount > 99 ? '99+' : unreadCount.toString()}
          </Text>
        </View>
      )}
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  smallContainer: {
    padding: 4,
    position: 'relative',
  },
  mediumContainer: {
    padding: 8,
    position: 'relative',
  },
  largeContainer: {
    padding: 12,
    position: 'relative',
  },
  badge: {
    position: 'absolute',
    backgroundColor: colors.red,
    borderRadius: 10,
    minWidth: 20,
    height: 20,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: 'white',
  },
  smallBadge: {
    top: 0,
    right: 0,
    minWidth: 16,
    height: 16,
    borderRadius: 8,
  },
  mediumBadge: {
    top: 2,
    right: 2,
    minWidth: 20,
    height: 20,
    borderRadius: 10,
  },
  largeBadge: {
    top: 4,
    right: 4,
    minWidth: 24,
    height: 24,
    borderRadius: 12,
  },
  badgeText: {
    color: 'white',
    fontWeight: '700',
    textAlign: 'center',
  },
  smallBadgeText: {
    fontSize: 10,
  },
  mediumBadgeText: {
    fontSize: 12,
  },
  largeBadgeText: {
    fontSize: 14,
  },
});

export default NotificationBadge;

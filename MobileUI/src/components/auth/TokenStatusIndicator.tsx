/**
 * Token Status Indicator Component
 * 
 * A debug component that shows the current token status and allows manual refresh.
 * This can be used during development to monitor token health.
 */

import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { useTokenManager } from '../../hooks/auth/useTokenManager';
import { useAuth } from '../../context/AuthContext';
import { useTranslation } from '../../hooks/useTranslation';

interface TokenStatusIndicatorProps {
  showDetails?: boolean;
  style?: any;
}

export function TokenStatusIndicator({ showDetails = false, style }: TokenStatusIndicatorProps) {
  const { isAuthenticated, user } = useAuth();
  const { t } = useTranslation();

  // Only use TokenManager when authenticated to avoid unnecessary refresh attempts
  const tokenManagerHook = useTokenManager();
  const { tokenStatus, isRefreshing, lastRefreshTime, forceTokenCheck } = tokenManagerHook;

  // Don't show indicator if not authenticated or no token status
  if (!isAuthenticated || !tokenStatus) {
    return null;
  }

  const getStatusColor = () => {
    if (isRefreshing) return '#FFA500'; // Orange
    if (tokenStatus.isExpired) return '#FF4444'; // Red
    if (tokenStatus.needsCriticalRefresh) return '#FF8800'; // Dark Orange
    if (tokenStatus.shouldRefresh) return '#FFAA00'; // Yellow
    return '#44AA44'; // Green
  };

  const getStatusText = () => {
    if (isRefreshing) return t('mobile.refreshing');
    if (tokenStatus.isExpired) return t('mobile.expired');
    if (tokenStatus.needsCriticalRefresh) return t('mobile.critical');
    if (tokenStatus.shouldRefresh) return t('mobile.refreshSoon');
    return t('mobile.valid');
  };

  const formatTime = (seconds: number) => {
    if (seconds <= 0) return t('mobile.expired');
    const minutes = Math.floor(seconds / 60);
    const remainingSeconds = seconds % 60;
    if (minutes > 0) {
      return `${minutes}m ${remainingSeconds}s`;
    }
    return `${remainingSeconds}s`;
  };

  const formatLastRefresh = () => {
    if (lastRefreshTime === 0) return t('mobile.never');
    const secondsAgo = Math.floor((Date.now() - lastRefreshTime) / 1000);
    return `${secondsAgo}s ago`;
  };

  return (
    <View style={[styles.container, style]}>
      <View style={styles.statusRow}>
        <View style={[styles.statusDot, { backgroundColor: getStatusColor() }]} />
        <Text style={styles.statusText}>{getStatusText()}</Text>
        <TouchableOpacity 
          style={styles.refreshButton} 
          onPress={forceTokenCheck}
          disabled={isRefreshing}
        >
          <Text style={styles.refreshButtonText}>
            {isRefreshing ? '⟳' : '↻'}
          </Text>
        </TouchableOpacity>
      </View>
      
      {showDetails && (
        <View style={styles.detailsContainer}>
          <Text style={styles.detailText}>
            {t('mobile.user')}: {user?.firstname} {user?.lastname}
          </Text>
          <Text style={styles.detailText}>
            {t('mobile.timeUntilExpiry')}: {formatTime(tokenStatus.timeUntilExpiry)}
          </Text>
          <Text style={styles.detailText}>
            {t('mobile.lastRefresh')}: {formatLastRefresh()}
          </Text>
          <Text style={styles.detailText}>
            Status: {tokenStatus.isValid ? t('mobile.valid') : 'Invalid'}
          </Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: 'rgba(0, 0, 0, 0.8)',
    padding: 8,
    borderRadius: 8,
    margin: 4,
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginRight: 8,
  },
  statusText: {
    color: 'white',
    fontSize: 12,
    fontWeight: 'bold',
    flex: 1,
  },
  refreshButton: {
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 4,
    marginLeft: 8,
  },
  refreshButtonText: {
    color: 'white',
    fontSize: 14,
    fontWeight: 'bold',
  },
  detailsContainer: {
    marginTop: 8,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255, 255, 255, 0.2)',
  },
  detailText: {
    color: 'rgba(255, 255, 255, 0.8)',
    fontSize: 10,
    marginBottom: 2,
  },
});

export default TokenStatusIndicator;

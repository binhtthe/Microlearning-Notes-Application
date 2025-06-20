import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { useAuth } from '../../context/AuthContext';

interface TokenExpiryWarningProps {
  onRefresh?: () => void;
}

export const TokenExpiryWarning: React.FC<TokenExpiryWarningProps> = ({ onRefresh }) => {
  const { tokenExpiryWarning, refreshTokenWithRetry } = useAuth();

  const handleRefresh = async () => {
    try {
      await refreshTokenWithRetry();
      onRefresh?.();
    } catch (error) {
      console.error('Failed to refresh token:', error);
    }
  };

  if (!tokenExpiryWarning) {
    return null;
  }

  return (
    <View style={styles.container}>
      <View style={styles.warningBox}>
        <Text style={styles.warningText}>
          ⚠️ Your session will expire soon. Please refresh to continue.
        </Text>
        <TouchableOpacity style={styles.refreshButton} onPress={handleRefresh}>
          <Text style={styles.refreshButtonText}>Refresh Session</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    top: 50,
    left: 16,
    right: 16,
    zIndex: 1000,
  },
  warningBox: {
    backgroundColor: '#FEF3C7',
    borderColor: '#F59E0B',
    borderWidth: 1,
    borderRadius: 8,
    padding: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  warningText: {
    color: '#92400E',
    fontSize: 14,
    flex: 1,
    marginRight: 12,
  },
  refreshButton: {
    backgroundColor: '#F59E0B',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 6,
  },
  refreshButtonText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '600',
  },
}); 
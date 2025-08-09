/**
 * Subscription Card Component
 * 
 * A reusable component for displaying subscription information
 * including plan details, status, and expiry information.
 */

import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { ActivePlan, formatCurrency, formatDate, getDaysUntilExpiry, isExpiringSoon, isExpired } from '../../types/payment';
import { currentColors, BorderRadius, Typography, Shadows } from '../../constants';

interface SubscriptionCardProps {
  plan: ActivePlan;
  showExpiryWarning?: boolean;
}

export function SubscriptionCard({ plan, showExpiryWarning = true }: SubscriptionCardProps) {
  const daysUntilExpiry = getDaysUntilExpiry(plan.expiryDate);
  const expiringSoon = isExpiringSoon(plan.expiryDate);
  const expired = isExpired(plan.expiryDate);

  const getStatusColor = () => {
    if (expired) {
      return {
        bg: currentColors.errorLight,
        text: currentColors.error,
        border: currentColors.error,
      };
    }
    if (expiringSoon) {
      return {
        bg: currentColors.warningLight,
        text: currentColors.warning,
        border: currentColors.warning,
      };
    }
    return {
      bg: currentColors.successLight,
      text: currentColors.success,
      border: currentColors.success,
    };
  };

  const statusColor = getStatusColor();

  const getStatusText = () => {
    if (expired) {
      return `Expired ${Math.abs(daysUntilExpiry)} days ago`;
    }
    if (expiringSoon) {
      return `Expires in ${daysUntilExpiry} days`;
    }
    if (plan.isActive) {
      return `Active • ${daysUntilExpiry} days remaining`;
    }
    return 'Inactive';
  };

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <Text style={styles.planName}>{plan.subscriptionType}</Text>
          <View
            style={[
              styles.statusBadge,
              {
                backgroundColor: statusColor.bg,
                borderColor: statusColor.border,
              },
            ]}
          >
            <Text
              style={[
                styles.statusText,
                { color: statusColor.text },
              ]}
            >
              {getStatusText()}
            </Text>
          </View>
        </View>
      </View>

      {/* Details */}
      <View style={styles.details}>
        <View style={styles.detailRow}>
          <Text style={styles.detailLabel}>Expiry Date</Text>
          <Text style={styles.detailValue}>
            {formatDate(plan.expiryDate)}
          </Text>
        </View>

        <View style={styles.detailRow}>
          <Text style={styles.detailLabel}>Transaction ID</Text>
          <Text style={[styles.detailValue, styles.transactionId]} numberOfLines={1}>
            {plan.transactionId || 'N/A'}
          </Text>
        </View>
      </View>

      {/* Warning Message */}
      {showExpiryWarning && (expiringSoon || expired) && (
        <View
          style={[
            styles.warningContainer,
            {
              backgroundColor: statusColor.bg,
              borderColor: statusColor.border,
            },
          ]}
        >
          <Text
            style={[
              styles.warningText,
              { color: statusColor.text },
            ]}
          >
            {expired
              ? 'Your subscription has expired. Renew to continue enjoying premium features.'
              : 'Your subscription is expiring soon. Consider renewing to avoid interruption.'}
          </Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: currentColors.card,
    borderRadius: BorderRadius.lg,
    padding: 16,
    marginVertical: 8,
    borderWidth: 1,
    borderColor: currentColors.border,
    ...Shadows.sm,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 16,
  },
  headerLeft: {
    flex: 1,
  },
  planName: {
    fontSize: Typography.fontSize['2xl'],
    fontWeight: Typography.fontWeight.bold,
    color: currentColors.foreground,
    marginBottom: 8,
  },
  statusBadge: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    alignSelf: 'flex-start',
  },
  statusText: {
    fontSize: Typography.fontSize.sm,
    fontWeight: Typography.fontWeight.medium,
  },
  details: {
    marginBottom: 12,
  },
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  detailLabel: {
    fontSize: Typography.fontSize.base,
    color: currentColors.muted,
    fontWeight: Typography.fontWeight.medium,
  },
  detailValue: {
    fontSize: Typography.fontSize.base,
    color: currentColors.foreground,
    fontWeight: Typography.fontWeight.normal,
  },
  transactionId: {
    fontFamily: 'monospace',
    fontSize: Typography.fontSize.sm,
    maxWidth: 200,
    color: currentColors.muted,
  },
  warningContainer: {
    padding: 12,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    borderLeftWidth: 4,
  },
  warningText: {
    fontSize: Typography.fontSize.sm,
    fontWeight: Typography.fontWeight.medium,
    lineHeight: Typography.lineHeight.normal * Typography.fontSize.sm,
  },
});

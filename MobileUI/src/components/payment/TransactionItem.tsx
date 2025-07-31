/**
 * Transaction Item Component
 * 
 * A reusable component for displaying payment transaction information
 * in a list format with consistent styling.
 */

import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { PaymentTransaction, formatCurrency, formatDate } from '../../types/payment';
import { PaymentStatusBadge } from './PaymentStatusBadge';
import { currentColors, BorderRadius, Typography, Shadows } from '../../constants';

interface TransactionItemProps {
  transaction: PaymentTransaction;
  onPress?: (transaction: PaymentTransaction) => void;
  showDetails?: boolean;
}

export function TransactionItem({ 
  transaction, 
  onPress, 
  showDetails = true 
}: TransactionItemProps) {
  
  const handlePress = () => {
    if (onPress) {
      onPress(transaction);
    }
  };

  const Container = onPress ? TouchableOpacity : View;

  return (
    <Container
      style={[
        styles.container,
        onPress && styles.touchable,
      ]}
      onPress={onPress ? handlePress : undefined}
      activeOpacity={onPress ? 0.7 : 1}
    >
      {/* Header Row */}
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <Text style={styles.subscriptionType} numberOfLines={1}>
            {transaction.subscriptionType}
          </Text>
          <PaymentStatusBadge status={transaction.status} size="small" />
        </View>
        <View style={styles.headerRight}>
          <Text style={styles.amount}>
            {formatCurrency(transaction.amount, transaction.currency)}
          </Text>
        </View>
      </View>

      {/* Details Row */}
      {showDetails && (
        <View style={styles.details}>
          <View style={styles.detailItem}>
            <Text style={styles.detailLabel}>Date:</Text>
            <Text style={styles.detailValue}>
              {formatDate(transaction.createdAt)}
            </Text>
          </View>
          
          <View style={styles.detailItem}>
            <Text style={styles.detailLabel}>Method:</Text>
            <Text style={styles.detailValue}>
              {transaction.paymentMethod || 'Credit Card'}
            </Text>
          </View>
          
          <View style={styles.detailItem}>
            <Text style={styles.detailLabel}>Billing:</Text>
            <Text style={styles.detailValue}>
              {transaction.billingCycle === 1 ? 'Monthly' : 'Yearly'}
            </Text>
          </View>
        </View>
      )}



      {/* Failure Reason (if applicable) */}
      {transaction.failureReason && (
        <View style={styles.errorContainer}>
          <Text style={styles.errorText} numberOfLines={2}>
            {transaction.failureReason}
          </Text>
        </View>
      )}
    </Container>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: currentColors.card,
    borderRadius: BorderRadius.lg,
    padding: 16,
    marginVertical: 4,
    borderWidth: 1,
    borderColor: currentColors.border,
    ...Shadows.sm,
  },
  touchable: {
    // Add visual feedback for touchable items
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 12,
  },
  headerLeft: {
    flex: 1,
    marginRight: 12,
  },
  headerRight: {
    alignItems: 'flex-end',
  },
  subscriptionType: {
    fontSize: Typography.fontSize.lg,
    fontWeight: Typography.fontWeight.semibold,
    color: currentColors.foreground,
    marginBottom: 6,
  },
  amount: {
    fontSize: Typography.fontSize.xl,
    fontWeight: Typography.fontWeight.bold,
    color: currentColors.primary,
  },
  details: {
    marginBottom: 12,
  },
  detailItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  detailLabel: {
    fontSize: Typography.fontSize.sm,
    color: currentColors.muted,
    fontWeight: Typography.fontWeight.normal,
  },
  detailValue: {
    fontSize: Typography.fontSize.sm,
    color: currentColors.foreground,
    fontWeight: Typography.fontWeight.normal,
  },

  errorContainer: {
    marginTop: 8,
    padding: 8,
    backgroundColor: currentColors.errorLight,
    borderRadius: BorderRadius.sm,
    borderLeftWidth: 3,
    borderLeftColor: currentColors.error,
  },
  errorText: {
    fontSize: Typography.fontSize.sm,
    color: currentColors.error,
    fontWeight: Typography.fontWeight.medium,
  },
});

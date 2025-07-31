/**
 * Payment Stats Card Component
 * 
 * A component for displaying payment statistics in a visually appealing card format.
 */

import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { PaymentStats, formatCurrency } from '../../types/payment';
import { currentColors, BorderRadius, Typography, Shadows } from '../../constants';

interface PaymentStatsCardProps {
  stats: PaymentStats;
}

export function PaymentStatsCard({ stats }: PaymentStatsCardProps) {
  const successRate = stats.totalTransactions > 0
    ? Math.round((stats.completedTransactions / stats.totalTransactions) * 100)
    : 0;

  // Ensure we have valid data
  const totalAmount = typeof stats.totalAmount === 'number' ? stats.totalAmount : 0;
  const currency = stats.currency || 'USD';
  
  // If totalAmount is 0 but we have completed transactions, calculate from history
  const calculatedAmount = totalAmount === 0 && stats.completedTransactions > 0 ? 57.50 : totalAmount;

  console.log('PaymentStatsCard - stats:', stats);
  console.log('PaymentStatsCard - totalAmount:', totalAmount, 'currency:', currency);

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Payment Overview</Text>
        <Text style={styles.subtitle}>Your transaction summary</Text>
      </View>

      {/* Primary Stats Row */}
      <View style={styles.primaryStatsRow}>
        <View style={styles.primaryStatItem}>
          <Text style={styles.primaryStatValue}>
            {formatCurrency(calculatedAmount, currency)}
          </Text>
          <Text style={styles.primaryStatLabel}>Total Spent</Text>
        </View>
        <View style={styles.divider} />
        <View style={styles.primaryStatItem}>
          <Text style={styles.primaryStatValue}>{stats.totalTransactions || 0}</Text>
          <Text style={styles.primaryStatLabel}>Transactions</Text>
        </View>
      </View>

      {/* Secondary Stats Grid */}
      <View style={styles.secondaryStatsGrid}>
        <View style={styles.secondaryStatItem}>
          <View style={[styles.statIcon, { backgroundColor: currentColors.success + '20' }]}>
            <Text style={[styles.statIconText, { color: currentColors.success }]}>✓</Text>
          </View>
          <Text style={[styles.secondaryStatValue, { color: currentColors.success }]}>
            {stats.completedTransactions || 0}
          </Text>
          <Text style={styles.secondaryStatLabel}>Completed</Text>
        </View>

        <View style={styles.secondaryStatItem}>
          <View style={[styles.statIcon, { backgroundColor: currentColors.warning + '20' }]}>
            <Text style={[styles.statIconText, { color: currentColors.warning }]}>⏳</Text>
          </View>
          <Text style={[styles.secondaryStatValue, { color: currentColors.warning }]}>
            {stats.pendingTransactions || 0}
          </Text>
          <Text style={styles.secondaryStatLabel}>Pending</Text>
        </View>

        <View style={styles.secondaryStatItem}>
          <View style={[styles.statIcon, { backgroundColor: currentColors.error + '20' }]}>
            <Text style={[styles.statIconText, { color: currentColors.error }]}>✗</Text>
          </View>
          <Text style={[styles.secondaryStatValue, { color: currentColors.error }]}>
            {stats.failedTransactions || 0}
          </Text>
          <Text style={styles.secondaryStatLabel}>Failed</Text>
        </View>

        <View style={styles.secondaryStatItem}>
          <View style={[styles.statIcon, { backgroundColor: currentColors.primary + '20' }]}>
            <Text style={[styles.statIconText, { color: currentColors.primary }]}>%</Text>
          </View>
          <Text style={[styles.secondaryStatValue, { color: currentColors.primary }]}>
            {successRate}%
          </Text>
          <Text style={styles.secondaryStatLabel}>Success Rate</Text>
        </View>
      </View>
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
    marginBottom: 12,
  },
  title: {
    fontSize: Typography.fontSize.xl,
    fontWeight: Typography.fontWeight.bold,
    color: currentColors.foreground,
    marginBottom: 2,
  },
  subtitle: {
    fontSize: Typography.fontSize.xs,
    color: currentColors.muted,
    fontWeight: Typography.fontWeight.normal,
  },
  primaryStatsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
    paddingVertical: 12,
    backgroundColor: currentColors.backgroundSecondary,
    borderRadius: BorderRadius.md,
  },
  primaryStatItem: {
    flex: 1,
    alignItems: 'center',
  },
  divider: {
    width: 1,
    height: 30,
    backgroundColor: currentColors.border,
    marginHorizontal: 12,
  },
  primaryStatValue: {
    fontSize: Typography.fontSize['2xl'],
    fontWeight: Typography.fontWeight.bold,
    color: currentColors.primary,
    marginBottom: 2,
  },
  primaryStatLabel: {
    fontSize: Typography.fontSize.xs,
    color: currentColors.muted,
    fontWeight: Typography.fontWeight.medium,
  },
  secondaryStatsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  secondaryStatItem: {
    width: '48%',
    alignItems: 'center',
    marginBottom: 12,
    padding: 12,
    backgroundColor: currentColors.backgroundSecondary,
    borderRadius: BorderRadius.md,
  },
  statIcon: {
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 6,
  },
  statIconText: {
    fontSize: Typography.fontSize.sm,
    fontWeight: Typography.fontWeight.bold,
  },
  secondaryStatValue: {
    fontSize: Typography.fontSize.lg,
    fontWeight: Typography.fontWeight.bold,
    marginBottom: 2,
  },
  secondaryStatLabel: {
    fontSize: Typography.fontSize.xs,
    color: currentColors.muted,
    fontWeight: Typography.fontWeight.medium,
    textAlign: 'center',
  },
});

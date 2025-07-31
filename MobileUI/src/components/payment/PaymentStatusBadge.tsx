/**
 * Payment Status Badge Component
 * 
 * A reusable component for displaying payment status with appropriate colors
 * and styling based on the payment status.
 */

import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { PaymentStatus, PaymentStatusColors } from '../../types/payment';
import { currentColors, BorderRadius, Typography } from '../../constants';

interface PaymentStatusBadgeProps {
  status: PaymentStatus;
  size?: 'small' | 'medium' | 'large';
}

export function PaymentStatusBadge({ status, size = 'medium' }: PaymentStatusBadgeProps) {
  const statusColors = PaymentStatusColors[status];
  
  const getSizeStyles = () => {
    switch (size) {
      case 'small':
        return {
          paddingHorizontal: 6,
          paddingVertical: 2,
          fontSize: Typography.fontSize.xs,
        };
      case 'medium':
        return {
          paddingHorizontal: 8,
          paddingVertical: 4,
          fontSize: Typography.fontSize.sm,
        };
      case 'large':
        return {
          paddingHorizontal: 12,
          paddingVertical: 6,
          fontSize: Typography.fontSize.base,
        };
      default:
        return {
          paddingHorizontal: 8,
          paddingVertical: 4,
          fontSize: Typography.fontSize.sm,
        };
    }
  };

  const sizeStyles = getSizeStyles();

  return (
    <View
      style={[
        styles.badge,
        {
          backgroundColor: statusColors.bg,
          borderColor: statusColors.border,
          paddingHorizontal: sizeStyles.paddingHorizontal,
          paddingVertical: sizeStyles.paddingVertical,
        },
      ]}
    >
      <Text
        style={[
          styles.text,
          {
            color: statusColors.text,
            fontSize: sizeStyles.fontSize,
          },
        ]}
      >
        {status}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    alignSelf: 'flex-start',
  },
  text: {
    fontWeight: Typography.fontWeight.medium,
    textAlign: 'center',
  },
});

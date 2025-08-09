/**
 * Unified Payment Screen
 * 
 * Combines subscription details and payment history in a single screen
 * with tab-based navigation. This screen only shows data - no payment processing.
 */

import React, { useState, useEffect } from 'react';
import {
  StyleSheet,
  ScrollView,
  View,
  TouchableOpacity,
  RefreshControl,
  ActivityIndicator,
  Modal,
  Text,
  Alert,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { ThemedText, ThemedView } from '@/src/components/shared/common';
import { currentColors, Shadows, BorderRadius, Typography } from '@/src/constants';
import { paymentService } from '@/src/services/api/paymentService';
import { useAuth } from '@/src/context/AuthContext';
import { useToastContext } from '@/src/contexts/ToastContext';
import {
  PaymentTransaction,
  PaymentStats,
  ActivePlan,
  ExpiredPlan,
  UserProfileResponse,
  PaymentFilter,
  formatCurrency,
  formatDate,
  formatDateTime,
  getDaysUntilExpiry,
  isExpiringSoon,
  isExpired,
  canDeleteTransaction,
} from '@/src/types/payment';
import {
  TransactionItem,
  PaymentStatsCard,
  PaymentStatusBadge,
} from '@/src/components/payment';

// Tab types
type TabType = 'subscriptions' | 'history';

// User Profile Card Component
const UserProfileCard = ({ profile }: { profile: UserProfileResponse }) => {
  const daysUntilExpiry = profile.daysUntilExpiry || 0;
  const expiringSoon = daysUntilExpiry <= 7 && daysUntilExpiry > 0;
  const expired = daysUntilExpiry <= 0;

  const getStatusColor = () => {
    if (expired) return currentColors.error;
    if (expiringSoon) return currentColors.warning;
    return currentColors.success;
  };

  const getStatusText = () => {
    if (expired) return 'Expired';
    if (expiringSoon) return 'Expiring Soon';
    return 'Active';
  };

  return (
    <View style={styles.profileCard}>
      <View style={styles.profileHeader}>
        <View style={styles.profileInfo}>
          <Text style={styles.profileName}>
            {profile.firstName} {profile.lastName}
          </Text>
        </View>
        <View
          style={[
            styles.statusBadge,
            { backgroundColor: `${getStatusColor()}20`, borderColor: getStatusColor() },
          ]}
        >
          <Text style={[styles.statusText, { color: getStatusColor() }]}>
            {getStatusText()}
          </Text>
        </View>
      </View>

      <View style={styles.profileDetails}>
        <View style={styles.profileDetailRow}>
          <Text style={styles.profileDetailLabel}>Subscription Tier</Text>
          <Text style={styles.profileDetailValue}>
            {profile.subscriptionTier?.charAt(0).toUpperCase() + profile.subscriptionTier?.slice(1) || 'Free'}
          </Text>
        </View>

        <View style={styles.profileDetailRow}>
          <Text style={styles.profileDetailLabel}>Expiry Date</Text>
          <Text style={styles.profileDetailValue}>
            {formatDate(profile.subscriptionExpiry)}
          </Text>
        </View>

        {profile.daysUntilExpiry !== undefined && (
          <View style={styles.profileDetailRow}>
            <Text style={styles.profileDetailLabel}>Days Remaining</Text>
            <Text
              style={[
                styles.profileDetailValue,
                { color: getStatusColor(), fontWeight: Typography.fontWeight.semibold },
              ]}
            >
              {profile.daysUntilExpiry > 0 ? profile.daysUntilExpiry : 0} days
            </Text>
          </View>
        )}
      </View>
    </View>
  );
};

// Transaction Details Modal
const TransactionDetailsModal = ({
  visible,
  transaction,
  onClose,
  onDelete,
  isDeleting,
}: {
  visible: boolean;
  transaction: PaymentTransaction | null;
  onClose: () => void;
  onDelete?: (transaction: PaymentTransaction) => void;
  isDeleting?: boolean;
}) => {
  if (!transaction) return null;

  const handleDelete = () => {
    if (onDelete && canDeleteTransaction(transaction)) {
      Alert.alert(
        'Delete Transaction',
        'Are you sure you want to delete this transaction? This action cannot be undone.',
        [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Delete',
            style: 'destructive',
            onPress: () => onDelete(transaction),
          },
        ]
      );
    }
  };

  return (
    <Modal
      visible={visible}
      transparent={true}
      animationType="slide"
      onRequestClose={onClose}
    >
      <View style={styles.modalOverlay}>
        <View style={styles.modalContainer}>
          {/* Header */}
          <View style={styles.modalHeader}>
            <ThemedText style={styles.modalTitle}>Transaction Details</ThemedText>
            <TouchableOpacity onPress={onClose} style={styles.closeButton}>
              <Ionicons name="close" size={24} color={currentColors.foreground} />
            </TouchableOpacity>
          </View>

          {/* Content */}
          <ScrollView style={styles.modalContent} showsVerticalScrollIndicator={false}>
            <View style={styles.detailSection}>
              <View style={styles.detailRow}>
                <Text style={styles.detailLabel}>Status</Text>
                <PaymentStatusBadge status={transaction.status} size="medium" />
              </View>

              <View style={styles.detailRow}>
                <Text style={styles.detailLabel}>Service</Text>
                <Text style={styles.detailValue}>{transaction.subscriptionType}</Text>
              </View>

              <View style={styles.detailRow}>
                <Text style={styles.detailLabel}>Amount</Text>
                <Text style={[styles.detailValue, styles.amountText]}>
                  {formatCurrency(transaction.amount, transaction.currency)}
                </Text>
              </View>

              <View style={styles.detailRow}>
                <Text style={styles.detailLabel}>Payment Method</Text>
                <Text style={styles.detailValue}>{transaction.paymentMethod}</Text>
              </View>

              <View style={styles.detailRow}>
                <Text style={styles.detailLabel}>Billing Cycle</Text>
                <Text style={styles.detailValue}>
                  {transaction.billingCycle === 1 ? 'Monthly' : 'Yearly'}
                </Text>
              </View>

              <View style={styles.detailRow}>
                <Text style={styles.detailLabel}>Created</Text>
                <Text style={styles.detailValue}>
                  {formatDateTime(transaction.createdAt)}
                </Text>
              </View>

              {transaction.completedAt && (
                <View style={styles.detailRow}>
                  <Text style={styles.detailLabel}>Completed</Text>
                  <Text style={styles.detailValue}>
                    {formatDateTime(transaction.completedAt)}
                  </Text>
                </View>
              )}

              <View style={styles.detailRow}>
                <Text style={styles.detailLabel}>Transaction ID</Text>
                <Text style={[styles.detailValue, styles.transactionId]}>
                  {transaction.transactionId}
                </Text>
              </View>

              {transaction.failureReason && (
                <View style={styles.errorSection}>
                  <Text style={styles.errorLabel}>Failure Reason</Text>
                  <Text style={styles.errorText}>{transaction.failureReason}</Text>
                </View>
              )}
            </View>
          </ScrollView>

          {/* Actions */}
          <View style={styles.modalActions}>
            {onDelete && canDeleteTransaction(transaction) && (
              <TouchableOpacity
                style={[styles.deleteButton, isDeleting && styles.disabledButton]}
                onPress={handleDelete}
                disabled={isDeleting}
              >
                {isDeleting ? (
                  <ActivityIndicator size="small" color={currentColors.card} />
                ) : (
                  <>
                    <Ionicons name="trash" size={16} color={currentColors.card} />
                    <Text style={styles.deleteButtonText}>Delete</Text>
                  </>
                )}
              </TouchableOpacity>
            )}
            <TouchableOpacity style={styles.closeModalButton} onPress={onClose}>
              <Text style={styles.closeModalButtonText}>Close</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
};

// Filter Buttons Component
const FilterButtons = ({
  activeFilter,
  onFilterChange,
}: {
  activeFilter: PaymentFilter;
  onFilterChange: (filter: PaymentFilter) => void;
}) => {
  const filters: { key: PaymentFilter; label: string }[] = [
    { key: 'all', label: 'All' },
    { key: 'completed', label: 'Completed' },
    { key: 'pending', label: 'Pending' },
    { key: 'failed', label: 'Failed' },
  ];

  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      style={styles.filterContainer}
      contentContainerStyle={styles.filterContent}
    >
      {filters.map((filter) => (
        <TouchableOpacity
          key={filter.key}
          style={[
            styles.filterButton,
            activeFilter === filter.key && styles.filterButtonActive,
          ]}
          onPress={() => onFilterChange(filter.key)}
        >
          <Text
            style={[
              styles.filterButtonText,
              activeFilter === filter.key && styles.filterButtonTextActive,
            ]}
          >
            {filter.label}
          </Text>
        </TouchableOpacity>
      ))}
    </ScrollView>
  );
};

// Empty State Component
const EmptyState = ({ 
  type, 
  activeTab 
}: { 
  type: 'active' | 'expired' | 'transactions'; 
  activeTab: TabType;
}) => {
  const getEmptyStateContent = () => {
    if (activeTab === 'subscriptions') {
      return {
        icon: type === 'active' ? 'card-outline' : 'time-outline',
        title: type === 'active' ? 'No Active Subscriptions' : 'No Expired Subscriptions',
        description: type === 'active' 
          ? 'You currently have no active subscription plans'
          : 'You have no expired subscription plans'
      };
    } else {
      return {
        icon: 'receipt-outline',
        title: 'No Transactions',
        description: 'Your payment history will appear here'
      };
    }
  };

  const content = getEmptyStateContent();

  return (
    <View style={styles.emptyState}>
      <Ionicons
        name={content.icon as any}
        size={64}
        color={currentColors.muted}
      />
      <ThemedText style={styles.emptyStateTitle}>
        {content.title}
      </ThemedText>
      <ThemedText style={styles.emptyStateDescription}>
        {content.description}
      </ThemedText>
    </View>
  );
};

export default function UnifiedPaymentScreen() {
  const insets = useSafeAreaInsets();
  const { user, isAuthenticated, isLoading: authLoading } = useAuth();
  const toast = useToastContext();

  // State management
  const [activeTab, setActiveTab] = useState<TabType>('subscriptions');
  const [activePlans, setActivePlans] = useState<ActivePlan[]>([]);
  const [expiredPlans, setExpiredPlans] = useState<ExpiredPlan[]>([]);
  const [transactions, setTransactions] = useState<PaymentTransaction[]>([]);
  const [stats, setStats] = useState<PaymentStats | null>(null);
  const [userProfile, setUserProfile] = useState<UserProfileResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<PaymentFilter>('all');

  // Modal state
  const [selectedTransaction, setSelectedTransaction] = useState<PaymentTransaction | null>(null);
  const [showDetailsModal, setShowDetailsModal] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  // Filter transactions based on active filter
  const filteredTransactions = transactions.filter((transaction) => {
    if (filter === 'all') return true;
    return transaction.status.toLowerCase() === filter;
  });

  // Load payment data
  const loadPaymentData = async () => {
    if (!isAuthenticated || !user?.userid) {
      setError('Please log in to view payment information');
      setLoading(false);
      return;
    }

    try {
      setError(null);
      console.log('📊 [Payment] Loading payment data for user:', user.userid);

      const [
        activePlansResponse,
        expiredPlansResponse,
        historyResponse,
        statsResponse,
        profileResponse
      ] = await Promise.all([
        paymentService.getUserActivePlans(user.userid),
        paymentService.getUserExpiredPlans(user.userid),
        paymentService.getPaymentHistory(user.userid),
        paymentService.getPaymentStats(user.userid),
        paymentService.getUserProfile(user.userid),
      ]);

      // Handle responses
      if (activePlansResponse.data) {
        setActivePlans(activePlansResponse.data);
      }

      if (expiredPlansResponse.data) {
        setExpiredPlans(expiredPlansResponse.data.expiredPlans || []);
      }

      if (historyResponse.data) {
        setTransactions(historyResponse.data);
      }

      if (statsResponse.data) {
        setStats(statsResponse.data);
      }

      if (profileResponse.data) {
        setUserProfile(profileResponse.data);
      }

      // Check if all critical requests failed
      const allFailed = activePlansResponse.error && 
                       expiredPlansResponse.error && 
                       historyResponse.error && 
                       profileResponse.error;

      if (allFailed) {
        setError('Failed to load payment data');
        return;
      }

      console.log('✅ [Payment] Loaded successfully');
    } catch (error) {
      console.error('💥 [Payment] Error loading data:', error);
      setError('Failed to load payment data');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  // Initial load
  useEffect(() => {
    if (!authLoading && isAuthenticated && user?.userid) {
      loadPaymentData();
    } else if (!authLoading && !isAuthenticated) {
      setError('Please log in to view payment information');
      setLoading(false);
    }
  }, [authLoading, isAuthenticated, user]);

  // Handle refresh
  const handleRefresh = () => {
    setRefreshing(true);
    loadPaymentData();
  };

  // Handle transaction press
  const handleTransactionPress = (transaction: PaymentTransaction) => {
    setSelectedTransaction(transaction);
    setShowDetailsModal(true);
  };

  // Handle transaction deletion
  const handleDeleteTransaction = async (transaction: PaymentTransaction) => {
    if (!canDeleteTransaction(transaction)) {
      toast.show('Cannot delete this transaction', 'error');
      return;
    }

    try {
      setIsDeleting(true);
      console.log('🗑️ [Payment] Deleting transaction:', transaction.transactionId);

      const response = await paymentService.deleteTransaction(transaction.transactionId);

      if (response.error) {
        console.error('❌ [Payment] Delete failed:', response.error);
        toast.show('Failed to delete transaction', 'error');
        return;
      }

      // Remove transaction from local state
      setTransactions((prev) =>
        prev.filter((t) => t.transactionId !== transaction.transactionId)
      );

      setShowDetailsModal(false);
      setSelectedTransaction(null);
      toast.show('Transaction deleted successfully', 'success');

      console.log('✅ [Payment] Transaction deleted successfully');
    } catch (error) {
      console.error('💥 [Payment] Delete error:', error);
      toast.show('Failed to delete transaction', 'error');
    } finally {
      setIsDeleting(false);
    }
  };

  // Loading state
  if (loading) {
    return (
      <ThemedView style={[styles.container, { paddingTop: insets.top }]}>
        {/* Header matching notes.tsx pattern */}
        <View style={styles.header}>
          <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
            <Ionicons name="chevron-back" size={24} color={currentColors.text} />
          </TouchableOpacity>
          <ThemedText type="title" style={styles.headerTitle}>Payment & Billing</ThemedText>
          <View style={styles.backButton} />
        </View>
        
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={currentColors.primary} />
          <ThemedText style={styles.loadingText}>Loading payment information...</ThemedText>
        </View>
      </ThemedView>
    );
  }

  // Error state
  if (error) {
    return (
      <ThemedView style={[styles.container, { paddingTop: insets.top }]}>
        {/* Header matching notes.tsx pattern */}
        <View style={styles.header}>
          <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
            <Ionicons name="chevron-back" size={24} color={currentColors.text} />
          </TouchableOpacity>
          <ThemedText type="title" style={styles.headerTitle}>Payment & Billing</ThemedText>
          <View style={styles.backButton} />
        </View>
        
        <View style={styles.errorContainer}>
          <Ionicons name="alert-circle" size={48} color={currentColors.error} />
          <ThemedText style={styles.errorText}>{error}</ThemedText>
          <TouchableOpacity style={styles.retryButton} onPress={loadPaymentData}>
            <Text style={styles.retryButtonText}>Try Again</Text>
          </TouchableOpacity>
        </View>
      </ThemedView>
    );
  }

  return (
    <ThemedView style={[styles.container, { paddingTop: insets.top }]}>
      {/* Header matching notes.tsx pattern */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
          <Ionicons name="chevron-back" size={24} color={currentColors.text} />
        </TouchableOpacity>
        <ThemedText type="title" style={styles.headerTitle}>Payment & Billing</ThemedText>
        <View style={styles.backButton} />
      </View>

      {/* Tab Container - matching trash.tsx style */}
      <View style={[styles.tabContainer, { borderBottomColor: currentColors.border }]}>
        <TouchableOpacity
          style={[
            styles.tabButton,
            activeTab === 'subscriptions' && { backgroundColor: currentColors.primary + '20' }
          ]}
          onPress={() => setActiveTab('subscriptions')}
        >
          <Ionicons
            name="card-outline"
            size={20}
            color={activeTab === 'subscriptions' ? currentColors.primary : currentColors.muted}
          />
          <ThemedText style={[
            styles.tabButtonText,
            { color: activeTab === 'subscriptions' ? currentColors.primary : currentColors.muted }
          ]}>
            Subscriptions
          </ThemedText>
        </TouchableOpacity>

        <TouchableOpacity
          style={[
            styles.tabButton,
            activeTab === 'history' && { backgroundColor: currentColors.primary + '20' }
          ]}
          onPress={() => setActiveTab('history')}
        >
          <Ionicons
            name="receipt-outline"
            size={20}
            color={activeTab === 'history' ? currentColors.primary : currentColors.muted}
          />
          <ThemedText style={[
            styles.tabButtonText,
            { color: activeTab === 'history' ? currentColors.primary : currentColors.muted }
          ]}>
            History
          </ThemedText>
        </TouchableOpacity>
      </View>

      <ScrollView
        style={styles.content}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={handleRefresh} />
        }
        showsVerticalScrollIndicator={false}
      >
        {activeTab === 'subscriptions' ? (
          <>
            {/* User Profile Card */}
            {userProfile && <UserProfileCard profile={userProfile} />}

            {/* Active Plans Section - REMOVED */}
            {/* <View style={styles.section}>
              {activePlans.length === 0 ? (
                <EmptyState type="active" activeTab={activeTab} />
              ) : (
                activePlans.map((plan) => (
                  <SubscriptionCard key={plan.transactionId} plan={plan} />
                ))
              )}
            </View> */}

            {/* Expired Plans Section - REMOVED */}
            {/* {expiredPlans.length > 0 && (
              <View style={styles.section}>
                <ThemedText style={styles.sectionTitle}>Expired Subscriptions</ThemedText>
                {expiredPlans.map((plan) => {
                  // Convert ExpiredPlan to ActivePlan format for SubscriptionCard
                  const activePlanFormat: ActivePlan = {
                    subscriptionType: plan.subscriptionType,
                    isActive: false,
                    expiryDate: plan.expiryDate,
                    daysUntilExpiry: -plan.daysSinceExpiry,
                    transactionId: plan.transactionId,
                  };
                  return (
                    <SubscriptionCard
                      key={plan.transactionId}
                      plan={activePlanFormat}
                      showExpiryWarning={false}
                    />
                  );
                })}
              </View>
            )} */}
          </>
        ) : (
          <>
            {/* Stats Card */}
            {stats && <PaymentStatsCard stats={stats} />}

            {/* Filter Buttons */}
            <FilterButtons activeFilter={filter} onFilterChange={setFilter} />

            {/* Transactions List */}
            <View style={styles.transactionsList}>
              {filteredTransactions.length === 0 ? (
                <EmptyState type="transactions" activeTab={activeTab} />
              ) : (
                filteredTransactions.map((transaction) => (
                  <TransactionItem
                    key={transaction.transactionId}
                    transaction={transaction}
                    onPress={handleTransactionPress}
                  />
                ))
              )}
            </View>
          </>
        )}

        {/* Bottom spacing */}
        <View style={styles.bottomSpacing} />
      </ScrollView>

      {/* Transaction Details Modal */}
      <TransactionDetailsModal
        visible={showDetailsModal}
        transaction={selectedTransaction}
        onClose={() => {
          setShowDetailsModal(false);
          setSelectedTransaction(null);
        }}
        onDelete={handleDeleteTransaction}
        isDeleting={isDeleting}
      />
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  // Header styles matching notes.tsx pattern
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
    paddingHorizontal: 20,
  },
  backButton: {
    padding: 8,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    flex: 1,
    textAlign: 'center',
  },
  // Tab styles - matching trash.tsx pattern
  tabContainer: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
    marginBottom: 16,
  },
  tabButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 8,
    marginHorizontal: 4,
  },
  tabButtonText: {
    fontSize: 14,
    fontWeight: '500',
    marginLeft: 8,
  },
  content: {
    flex: 1,
    paddingHorizontal: 16,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 32,
  },
  loadingText: {
    marginTop: 16,
    fontSize: Typography.fontSize.base,
    color: currentColors.muted,
    textAlign: 'center',
  },
  errorContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 32,
  },
  errorText: {
    marginTop: 16,
    fontSize: Typography.fontSize.base,
    color: currentColors.error,
    textAlign: 'center',
    marginBottom: 24,
  },
  retryButton: {
    backgroundColor: currentColors.primary,
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: BorderRadius.lg,
  },
  retryButtonText: {
    color: currentColors.card,
    fontSize: Typography.fontSize.base,
    fontWeight: Typography.fontWeight.semibold,
  },
  // Profile card styles
  profileCard: {
    backgroundColor: currentColors.card,
    borderRadius: BorderRadius.lg,
    padding: 16,
    marginVertical: 16,
    borderWidth: 1,
    borderColor: currentColors.border,
    ...Shadows.sm,
  },
  profileHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 16,
  },
  profileInfo: {
    flex: 1,
  },
  profileName: {
    fontSize: Typography.fontSize.xl,
    fontWeight: Typography.fontWeight.bold,
    color: currentColors.foreground,
    marginBottom: 4,
  },

  statusBadge: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
  },
  statusText: {
    fontSize: Typography.fontSize.sm,
    fontWeight: Typography.fontWeight.semibold,
  },
  profileDetails: {
    borderTopWidth: 1,
    borderTopColor: currentColors.borderLight,
    paddingTop: 16,
  },
  profileDetailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  profileDetailLabel: {
    fontSize: Typography.fontSize.sm,
    color: currentColors.muted,
    fontWeight: Typography.fontWeight.normal,
  },
  profileDetailValue: {
    fontSize: Typography.fontSize.sm,
    color: currentColors.foreground,
    fontWeight: Typography.fontWeight.normal,
  },
  section: {
    marginVertical: 8,
  },
  sectionTitle: {
    fontSize: Typography.fontSize.xl,
    fontWeight: Typography.fontWeight.bold,
    color: currentColors.foreground,
    marginBottom: 12,
    marginLeft: 4,
  },
  // Filter styles
  filterContainer: {
    marginVertical: 16,
  },
  filterContent: {
    paddingHorizontal: 4,
  },
  filterButton: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    marginHorizontal: 4,
    borderRadius: BorderRadius.lg,
    backgroundColor: currentColors.card,
    borderWidth: 1,
    borderColor: currentColors.border,
  },
  filterButtonActive: {
    backgroundColor: currentColors.primary,
    borderColor: currentColors.primary,
  },
  filterButtonText: {
    fontSize: Typography.fontSize.sm,
    fontWeight: Typography.fontWeight.medium,
    color: currentColors.foreground,
  },
  filterButtonTextActive: {
    color: currentColors.card,
  },
  transactionsList: {
    paddingBottom: 32,
  },
  emptyState: {
    alignItems: 'center',
    paddingVertical: 48,
    paddingHorizontal: 32,
    backgroundColor: currentColors.card,
    borderRadius: BorderRadius.lg,
    borderWidth: 1,
    borderColor: currentColors.border,
    marginVertical: 8,
  },
  emptyStateTitle: {
    fontSize: Typography.fontSize.lg,
    fontWeight: Typography.fontWeight.semibold,
    color: currentColors.foreground,
    marginTop: 16,
    marginBottom: 8,
  },
  emptyStateDescription: {
    fontSize: Typography.fontSize.base,
    color: currentColors.muted,
    textAlign: 'center',
    lineHeight: Typography.lineHeight.normal * Typography.fontSize.base,
  },
  bottomSpacing: {
    height: 32,
  },
  // Modal styles
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-end',
  },
  modalContainer: {
    backgroundColor: currentColors.card,
    borderTopLeftRadius: BorderRadius.lg,
    borderTopRightRadius: BorderRadius.lg,
    maxHeight: '80%',
    ...Shadows.lg,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: currentColors.border,
  },
  modalTitle: {
    fontSize: Typography.fontSize.xl,
    fontWeight: Typography.fontWeight.bold,
    color: currentColors.foreground,
  },
  closeButton: {
    padding: 4,
  },
  modalContent: {
    paddingHorizontal: 20,
    paddingVertical: 16,
  },
  detailSection: {
    marginBottom: 16,
  },
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: currentColors.borderLight,
  },
  detailLabel: {
    fontSize: Typography.fontSize.base,
    fontWeight: Typography.fontWeight.medium,
    color: currentColors.muted,
    flex: 1,
  },
  detailValue: {
    fontSize: Typography.fontSize.base,
    color: currentColors.foreground,
    textAlign: 'right',
    flex: 1,
  },
  amountText: {
    fontSize: Typography.fontSize.lg,
    fontWeight: Typography.fontWeight.bold,
    color: currentColors.primary,
  },
  transactionId: {
    fontFamily: 'monospace',
    fontSize: Typography.fontSize.sm,
  },
  errorSection: {
    marginTop: 16,
    padding: 12,
    backgroundColor: currentColors.errorLight,
    borderRadius: BorderRadius.md,
    borderLeftWidth: 4,
    borderLeftColor: currentColors.error,
  },
  errorLabel: {
    fontSize: Typography.fontSize.sm,
    fontWeight: Typography.fontWeight.semibold,
    color: currentColors.error,
    marginBottom: 4,
  },
  modalActions: {
    flexDirection: 'row',
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderTopWidth: 1,
    borderTopColor: currentColors.border,
    gap: 12,
  },
  deleteButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: currentColors.error,
    paddingVertical: 12,
    borderRadius: BorderRadius.lg,
    gap: 8,
  },
  deleteButtonText: {
    color: currentColors.card,
    fontSize: Typography.fontSize.base,
    fontWeight: Typography.fontWeight.semibold,
  },
  closeModalButton: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: currentColors.card,
    paddingVertical: 12,
    borderRadius: BorderRadius.lg,
    borderWidth: 1,
    borderColor: currentColors.border,
  },
  closeModalButtonText: {
    color: currentColors.foreground,
    fontSize: Typography.fontSize.base,
    fontWeight: Typography.fontWeight.semibold,
  },
  disabledButton: {
    opacity: 0.5,
  },
});

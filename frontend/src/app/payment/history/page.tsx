// app/payment/history/page.tsx - CẬP NHẬT FILE HIỆN TẠI
'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { PaymentAPI } from '../lib/payment-api';
import { PaymentTransaction, PaymentStats, User } from '../types/payment';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Modal } from '../components/ui/Modal';
import { getUserFromToken } from '../lib/auth';

export default function PaymentHistoryPage() {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [transactions, setTransactions] = useState<PaymentTransaction[]>([]);
  const [stats, setStats] = useState<PaymentStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [selectedTransaction, setSelectedTransaction] = useState<PaymentTransaction | null>(null);
  const [showModal, setShowModal] = useState(false);
  const [filter, setFilter] = useState<'all' | 'completed' | 'failed' | 'pending'>('all');
  
  // ✨ THÊM STATE CHO DELETE TRANSACTION
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [transactionToDelete, setTransactionToDelete] = useState<PaymentTransaction | null>(null);
  const [deleting, setDeleting] = useState(false);

  // Helper functions
  const formatCurrency = (amount: number, currency: string = 'USD'): string => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: currency,
    }).format(amount);
  };

  const formatDate = (dateString: string): string => {
    return new Intl.DateTimeFormat('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(dateString));
  };

  const getRelativeTime = (dateString: string): string => {
    const now = new Date();
    const date = new Date(dateString);
    const diffInSeconds = Math.floor((now.getTime() - date.getTime()) / 1000);

    if (diffInSeconds < 60) {
      return 'Just now';
    } else if (diffInSeconds < 3600) {
      const minutes = Math.floor(diffInSeconds / 60);
      return `${minutes} minute${minutes > 1 ? 's' : ''} ago`;
    } else if (diffInSeconds < 86400) {
      const hours = Math.floor(diffInSeconds / 3600);
      return `${hours} hour${hours > 1 ? 's' : ''} ago`;
    } else {
      const days = Math.floor(diffInSeconds / 86400);
      return `${days} day${days > 1 ? 's' : ''} ago`;
    }
  };

  const getPaymentStatusColor = (status: string): string => {
    switch (status.toLowerCase()) {
      case 'completed':
        return 'text-green-600 bg-green-100';
      case 'pending':
        return 'text-yellow-600 bg-yellow-100';
      case 'processing':
        return 'text-blue-600 bg-blue-100';
      case 'failed':
        return 'text-red-600 bg-red-100';
      case 'cancelled':
        return 'text-gray-600 bg-gray-100';
      case 'refunded':
        return 'text-purple-600 bg-purple-100';
      default:
        return 'text-gray-600 bg-gray-100';
    }
  };

  // ✨ THÊM FUNCTION CHECK XEM TRANSACTION CÓ THỂ XÓA KHÔNG
  const canDeleteTransaction = (transaction: PaymentTransaction): boolean => {
    const deletableStatuses = ['Pending', 'Failed', 'Cancelled'];
    return deletableStatuses.includes(transaction.status);
  };

  useEffect(() => {
    const currentUser = getUserFromToken();
    if (!currentUser) {
      router.push('/login');
      return;
    }
    setUser(currentUser);
    loadPaymentData(currentUser);
  }, [router]);

  const loadPaymentData = async (currentUser: User) => {
    try {
      const userId = currentUser.userid || currentUser.sub;
      const [historyResult, statsResult] = await Promise.all([
        PaymentAPI.getPaymentHistory(userId),
        PaymentAPI.getPaymentStats(userId)
      ]);
      
      setTransactions(historyResult);
      setStats(statsResult);
    } catch (error) {
      console.error('Error loading payment data:', error);
    } finally {
      setLoading(false);
    }
  };

  // ✨ THÊM FUNCTION XỬ LÝ XÓA TRANSACTION
  const handleDeleteTransaction = (transaction: PaymentTransaction) => {
    if (!canDeleteTransaction(transaction)) {
      alert('Cannot delete this transaction. Only Pending, Failed, or Cancelled transactions can be deleted.');
      return;
    }
    setTransactionToDelete(transaction);
    setShowDeleteModal(true);
  };

  const confirmDeleteTransaction = async () => {
    if (!transactionToDelete || !user) return;

    setDeleting(true);
    try {
      await PaymentAPI.deleteTransaction(transactionToDelete.transactionId);
      
      // Refresh transaction list
      await loadPaymentData(user);
      
      setShowDeleteModal(false);
      setTransactionToDelete(null);
      
      // Show success message
      alert('Transaction deleted successfully!');
    } catch (error) {
      console.error('Error deleting transaction:', error);
      alert(error instanceof Error ? error.message : 'Failed to delete transaction');
    } finally {
      setDeleting(false);
    }
  };

  const filteredTransactions = transactions.filter(transaction => {
    if (filter === 'all') return true;
    return transaction.status.toLowerCase() === filter;
  });

  const handleViewDetails = (transaction: PaymentTransaction) => {
    setSelectedTransaction(transaction);
    setShowModal(true);
  };

  const handleRetryPayment = async (transaction: PaymentTransaction) => {
    if (transaction.status === 'Failed' || transaction.status === 'Cancelled') {
      router.push('/payment');
    }
  };

  const getFilterCounts = () => {
    return {
      all: transactions.length,
      completed: transactions.filter(t => t.status.toLowerCase() === 'completed').length,
      failed: transactions.filter(t => t.status.toLowerCase() === 'failed').length,
      pending: transactions.filter(t => t.status.toLowerCase() === 'pending').length
    };
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-purple-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Loading payment history...</p>
        </div>
      </div>
    );
  }

  const filterCounts = getFilterCounts();

  return (
    <div className="min-h-screen bg-gray-50 py-8">
      <div className="max-w-6xl mx-auto px-4">
        {/* Header */}
        <div className="mb-8">
          <div className="flex items-center justify-between mb-4">
            <h1 className="text-3xl font-bold text-gray-900">Payment History</h1>
            <div className="flex gap-3">
              <Button
                onClick={() => router.push('/payment/expired')}
                variant="outline"
              >
                📅 View Expired Plans
              </Button>
              <Button
                onClick={() => router.push('/payment')}
                variant="primary"
              >
                Make New Payment
              </Button>
            </div>
          </div>
          
          {user && (
            <p className="text-gray-600">
              Payment history for <span className="font-medium">{user.email}</span>
            </p>
          )}
        </div>

        {/* Stats Cards */}
        {stats && (
          <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
            <Card className="text-center">
              <div className="text-2xl font-bold text-gray-900 mb-1">
                {stats.totalTransactions}
              </div>
              <div className="text-sm text-gray-600">Total Transactions</div>
            </Card>
            
            <Card className="text-center">
              <div className="text-2xl font-bold text-green-600 mb-1">
                {stats.completedTransactions}
              </div>
              <div className="text-sm text-gray-600">Successful</div>
            </Card>
            
            <Card className="text-center">
              <div className="text-2xl font-bold text-gray-900 mb-1">
                {formatCurrency(stats.totalAmountSpent)}
              </div>
              <div className="text-sm text-gray-600">Total Spent</div>
            </Card>
            
            <Card className="text-center">
              <div className="text-2xl font-bold text-purple-600 mb-1">
                {stats.activeSubscriptions}
              </div>
              <div className="text-sm text-gray-600">Active Subscriptions</div>
            </Card>
          </div>
        )}

        {/* Filters */}
        <Card className="mb-6">
          <div className="flex flex-wrap gap-2">
            {Object.entries(filterCounts).map(([key, count]) => (
              <button
                key={key}
                onClick={() => setFilter(key as 'all' | 'completed' | 'failed' | 'pending')}
                className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
                  filter === key
                    ? 'bg-purple-600 text-white'
                    : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                }`}
              >
                {key.charAt(0).toUpperCase() + key.slice(1)} ({count})
              </button>
            ))}
          </div>
        </Card>

        {/* Transactions List */}
        <Card>
          {filteredTransactions.length === 0 ? (
            <div className="text-center py-12">
              <svg className="w-12 h-12 text-gray-400 mx-auto mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v10a2 2 0 002 2h8a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
              </svg>
              <h3 className="text-lg font-medium text-gray-900 mb-2">No transactions found</h3>
              <p className="text-gray-600 mb-4">
                {filter === 'all' 
                  ? "You haven't made any payments yet."
                  : `No ${filter} transactions found.`
                }
              </p>
              <Button onClick={() => router.push('/payment')} variant="primary">
                Make Your First Payment
              </Button>
            </div>
          ) : (
            <div className="overflow-hidden">
              <div className="divide-y divide-gray-200">
                {filteredTransactions.map((transaction) => (
                  <div key={transaction.transactionId} className="p-6 hover:bg-gray-50 transition-colors">
                    <div className="flex items-center justify-between">
                      <div className="flex-1">
                        <div className="flex items-center space-x-4 mb-2">
                          <h3 className="text-lg font-medium text-gray-900">
                            {transaction.subscriptionType}
                          </h3>
                          <span className={`inline-flex px-2 py-1 text-xs font-medium rounded-full ${getPaymentStatusColor(transaction.status)}`}>
                            {transaction.status}
                          </span>
                        </div>
                        
                        <div className="flex flex-wrap items-center text-sm text-gray-600 space-x-4">
                          <span>{formatCurrency(transaction.amount)}</span>
                          <span>•</span>
                          <span>{transaction.billingCycle === 1 ? 'Monthly' : 'Yearly'}</span>
                          <span>•</span>
                          <span>{getRelativeTime(transaction.createdAt)}</span>
                          <span>•</span>
                          <span className="font-mono text-xs">
                            {transaction.transactionId.slice(-8)}...
                          </span>
                        </div>
                        
                        {transaction.completedAt && (
                          <div className="text-sm text-green-600 mt-1">
                            ✓ Completed on {formatDate(transaction.completedAt)}
                          </div>
                        )}
                        
                        {transaction.failureReason && (
                          <div className="text-sm text-red-600 mt-1">
                            ✗ {transaction.failureReason}
                          </div>
                        )}
                      </div>
                      
                      <div className="flex items-center space-x-2 ml-4">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => handleViewDetails(transaction)}
                        >
                          View Details
                        </Button>
                        
                        {(transaction.status === 'Failed' || transaction.status === 'Cancelled') && (
                          <Button
                            variant="primary"
                            size="sm"
                            onClick={() => handleRetryPayment(transaction)}
                          >
                            Retry
                          </Button>
                        )}
                        
                        {/* ✨ THÊM NÚT DELETE */}
                        {canDeleteTransaction(transaction) && (
                          <Button
                            variant="danger"
                            size="sm"
                            onClick={() => handleDeleteTransaction(transaction)}
                            className="bg-red-600 hover:bg-red-700 text-white"
                          >
                            🗑️ Delete
                          </Button>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </Card>

        {/* Transaction Detail Modal */}
        <Modal
          isOpen={showModal}
          onClose={() => setShowModal(false)}
          title="Transaction Details"
          size="lg"
        >
          {selectedTransaction && (
            <div className="space-y-6">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-sm font-medium text-gray-600">Transaction ID</label>
                  <p className="font-mono text-sm text-gray-900 mt-1">
                    {selectedTransaction.transactionId}
                  </p>
                </div>
                
                <div>
                  <label className="text-sm font-medium text-gray-600">Status</label>
                  <p className="mt-1">
                    <span className={`inline-flex px-2 py-1 text-xs font-medium rounded-full ${getPaymentStatusColor(selectedTransaction.status)}`}>
                      {selectedTransaction.status}
                    </span>
                  </p>
                </div>
                
                <div>
                  <label className="text-sm font-medium text-gray-600">Service</label>
                  <p className="text-gray-900 mt-1">{selectedTransaction.subscriptionType}</p>
                </div>
                
                <div>
                  <label className="text-sm font-medium text-gray-600">Amount</label>
                  <p className="text-gray-900 mt-1">
                    {formatCurrency(selectedTransaction.amount)}
                  </p>
                </div>
                
                <div>
                  <label className="text-sm font-medium text-gray-600">Billing Cycle</label>
                  <p className="text-gray-900 mt-1">
                    {selectedTransaction.billingCycle === 1 ? 'Monthly' : 'Yearly'}
                  </p>
                </div>
                
                <div>
                  <label className="text-sm font-medium text-gray-600">Payment Method</label>
                  <p className="text-gray-900 mt-1">{selectedTransaction.paymentMethod}</p>
                </div>
                
                <div>
                  <label className="text-sm font-medium text-gray-600">Created At</label>
                  <p className="text-gray-900 mt-1">
                    {formatDate(selectedTransaction.createdAt)}
                  </p>
                </div>
                
                {selectedTransaction.completedAt && (
                  <div>
                    <label className="text-sm font-medium text-gray-600">Completed At</label>
                    <p className="text-gray-900 mt-1">
                      {formatDate(selectedTransaction.completedAt)}
                    </p>
                  </div>
                )}
              </div>
              
              {selectedTransaction.failureReason && (
                <div className="bg-red-50 border border-red-200 rounded-lg p-4">
                  <label className="text-sm font-medium text-red-800">Failure Reason</label>
                  <p className="text-red-700 mt-1">{selectedTransaction.failureReason}</p>
                </div>
              )}
              
              <div className="flex justify-end space-x-3">
                <Button variant="outline" onClick={() => setShowModal(false)}>
                  Close
                </Button>
                {(selectedTransaction.status === 'Failed' || selectedTransaction.status === 'Cancelled') && (
                  <Button 
                    variant="primary" 
                    onClick={() => {
                      setShowModal(false);
                      handleRetryPayment(selectedTransaction);
                    }}
                  >
                    Retry Payment
                  </Button>
                )}
              </div>
            </div>
          )}
        </Modal>

        {/* ✨ THÊM DELETE CONFIRMATION MODAL */}
        <Modal
          isOpen={showDeleteModal}
          onClose={() => {
            if (!deleting) {
              setShowDeleteModal(false);
              setTransactionToDelete(null);
            }
          }}
          title="Delete Transaction"
          size="md"
        >
          {transactionToDelete && (
            <div className="space-y-4">
              <div className="bg-red-50 border border-red-200 rounded-lg p-4">
                <div className="flex items-start">
                  <svg className="w-6 h-6 text-red-500 mr-3 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L3.732 16c-.77.833.192 2.5 1.732 2.5z" />
                  </svg>
                  <div>
                    <h3 className="text-sm font-medium text-red-800">Confirm Deletion</h3>
                    <p className="text-sm text-red-700 mt-1">
                      Are you sure you want to delete this transaction? This action cannot be undone.
                    </p>
                  </div>
                </div>
              </div>

              <div className="bg-gray-50 rounded-lg p-4">
                <h4 className="font-medium text-gray-900 mb-2">Transaction Details:</h4>
                <div className="text-sm space-y-1">
                  <div><strong>ID:</strong> {transactionToDelete.transactionId}</div>
                  <div><strong>Service:</strong> {transactionToDelete.subscriptionType}</div>
                  <div><strong>Amount:</strong> {formatCurrency(transactionToDelete.amount)}</div>
                  <div><strong>Status:</strong> {transactionToDelete.status}</div>
                  <div><strong>Created:</strong> {formatDate(transactionToDelete.createdAt)}</div>
                </div>
              </div>

              <div className="flex justify-end space-x-3">
                <Button 
                  variant="outline" 
                  onClick={() => {
                    setShowDeleteModal(false);
                    setTransactionToDelete(null);
                  }}
                  disabled={deleting}
                >
                  Cancel
                </Button>
                <Button 
                  variant="danger"
                  onClick={confirmDeleteTransaction}
                  disabled={deleting}
                  loading={deleting}
                  className="bg-red-600 hover:bg-red-700 text-white"
                >
                  {deleting ? 'Deleting...' : 'Delete Transaction'}
                </Button>
              </div>
            </div>
          )}
        </Modal>
      </div>
    </div>
  );
}
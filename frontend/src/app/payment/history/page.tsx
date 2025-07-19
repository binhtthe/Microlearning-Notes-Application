// app/payment/history/page.tsx - With Sidebar Integration and Pagination
"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Sidebar from "@/components/Sidebar"; // Adjust the import path as needed
import { PaymentAPI } from "../lib/payment-api";
import { PaymentTransaction, PaymentStats, User } from "../types/payment";
import { Button } from "../components/ui/Button";
import { Modal } from "../components/ui/Modal";
import { getUserFromToken } from "../lib/auth";

export default function PaymentHistoryPage() {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [transactions, setTransactions] = useState<PaymentTransaction[]>([]);
  const [stats, setStats] = useState<PaymentStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [selectedTransaction, setSelectedTransaction] =
    useState<PaymentTransaction | null>(null);
  const [showModal, setShowModal] = useState(false);
  const [filter, setFilter] = useState<
    "all" | "completed" | "failed" | "pending"
  >("all");

  // Sidebar states
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [todayReviewCount] = useState(0);

  // Delete transaction states
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [transactionToDelete, setTransactionToDelete] =
    useState<PaymentTransaction | null>(null);
  const [deleting, setDeleting] = useState(false);

  // Pagination states
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage] = useState(10); // You can make this configurable

  // Helper functions
  const formatCurrency = (amount: number, currency: string = "USD"): string => {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: currency,
    }).format(amount);
  };

  const formatDate = (dateString: string): string => {
    return new Intl.DateTimeFormat("en-US", {
      year: "numeric",
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(dateString));
  };

  const getRelativeTime = (dateString: string): string => {
    const now = new Date();
    const date = new Date(dateString);
    const diffInSeconds = Math.floor((now.getTime() - date.getTime()) / 1000);

    if (diffInSeconds < 60) {
      return "Just now";
    } else if (diffInSeconds < 3600) {
      const minutes = Math.floor(diffInSeconds / 60);
      return `${minutes}m ago`;
    } else if (diffInSeconds < 86400) {
      const hours = Math.floor(diffInSeconds / 3600);
      return `${hours}h ago`;
    } else {
      const days = Math.floor(diffInSeconds / 86400);
      return `${days}d ago`;
    }
  };

  const getPaymentStatusColor = (status: string): string => {
    switch (status.toLowerCase()) {
      case "completed":
        return "text-green-700 bg-green-50 border-green-200";
      case "pending":
        return "text-yellow-700 bg-yellow-50 border-yellow-200";
      case "processing":
        return "text-blue-700 bg-blue-50 border-blue-200";
      case "failed":
        return "text-red-700 bg-red-50 border-red-200";
      case "cancelled":
        return "text-gray-700 bg-gray-50 border-gray-200";
      case "refunded":
        return "text-purple-700 bg-purple-50 border-purple-200";
      default:
        return "text-gray-700 bg-gray-50 border-gray-200";
    }
  };

  const canDeleteTransaction = (transaction: PaymentTransaction): boolean => {
    const deletableStatuses = ["Pending", "Failed", "Cancelled"];
    return deletableStatuses.includes(transaction.status);
  };

  useEffect(() => {
    const currentUser = getUserFromToken();
    if (!currentUser) {
      router.push("/login");
      return;
    }
    setUser(currentUser);
    loadPaymentData(currentUser);
  }, [router]);

  // Reset to page 1 when filter changes
  useEffect(() => {
    setCurrentPage(1);
  }, [filter]);

  const loadPaymentData = async (currentUser: User) => {
    try {
      const userId = currentUser.userid || currentUser.sub;
      const [historyResult, statsResult] = await Promise.all([
        PaymentAPI.getPaymentHistory(userId),
        PaymentAPI.getPaymentStats(userId),
      ]);

      setTransactions(historyResult);
      setStats(statsResult);
    } catch (error) {
      console.error("Error loading payment data:", error);
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteTransaction = (transaction: PaymentTransaction) => {
    if (!canDeleteTransaction(transaction)) {
      alert(
        "Cannot delete this transaction. Only Pending, Failed, or Cancelled transactions can be deleted."
      );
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
      await loadPaymentData(user);
      setShowDeleteModal(false);
      setTransactionToDelete(null);
      alert("Transaction deleted successfully!");
    } catch (error) {
      console.error("Error deleting transaction:", error);
      alert(
        error instanceof Error ? error.message : "Failed to delete transaction"
      );
    } finally {
      setDeleting(false);
    }
  };

  const filteredTransactions = transactions.filter((transaction) => {
    if (filter === "all") return true;
    return transaction.status.toLowerCase() === filter;
  });

  // Pagination calculations
  const totalPages = Math.ceil(filteredTransactions.length / itemsPerPage);
  const startIndex = (currentPage - 1) * itemsPerPage;
  const endIndex = startIndex + itemsPerPage;
  const currentTransactions = filteredTransactions.slice(startIndex, endIndex);

  const handlePageChange = (page: number) => {
    setCurrentPage(page);
  };

  const handleViewDetails = (transaction: PaymentTransaction) => {
    setSelectedTransaction(transaction);
    setShowModal(true);
  };

  const handleRetryPayment = async (transaction: PaymentTransaction) => {
    if (transaction.status === "Failed" || transaction.status === "Cancelled") {
      router.push("/payment");
    }
  };

  const getFilterCounts = () => {
    return {
      all: transactions.length,
      completed: transactions.filter(
        (t) => t.status.toLowerCase() === "completed"
      ).length,
      failed: transactions.filter((t) => t.status.toLowerCase() === "failed")
        .length,
      pending: transactions.filter((t) => t.status.toLowerCase() === "pending")
        .length,
    };
  };

  // Pagination Component
  const PaginationComponent = () => {
    if (totalPages <= 1) return null;

    const getPageNumbers = () => {
      const pages = [];
      const showPages = 5; // Number of page buttons to show
      
      let start = Math.max(1, currentPage - Math.floor(showPages / 2));
      const end = Math.min(totalPages, start + showPages - 1);
      
      if (end - start + 1 < showPages) {
        start = Math.max(1, end - showPages + 1);
      }
      
      for (let i = start; i <= end; i++) {
        pages.push(i);
      }
      
      return pages;
    };

    return (
      <div className="flex items-center justify-between px-6 py-4 bg-white border-t border-gray-200">
        <div className="flex items-center text-sm text-gray-700">
          <span>
            Showing {startIndex + 1} to {Math.min(endIndex, filteredTransactions.length)} of{" "}
            {filteredTransactions.length} transactions
          </span>
        </div>
        
        <div className="flex items-center space-x-2">
          {/* Previous button */}
          <button
            onClick={() => handlePageChange(currentPage - 1)}
            disabled={currentPage === 1}
            className={`px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
              currentPage === 1
                ? "text-gray-400 cursor-not-allowed"
                : "text-gray-700 hover:bg-gray-100"
            }`}
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
            </svg>
          </button>

          {/* Page numbers */}
          {getPageNumbers().map((page) => (
            <button
              key={page}
              onClick={() => handlePageChange(page)}
              className={`px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                currentPage === page
                  ? "bg-purple-600 text-white"
                  : "text-gray-700 hover:bg-gray-100"
              }`}
            >
              {page}
            </button>
          ))}

          {/* Show ... if there are more pages */}
          {totalPages > 5 && currentPage < totalPages - 2 && (
            <span className="px-3 py-2 text-gray-500">...</span>
          )}

          {/* Next button */}
          <button
            onClick={() => handlePageChange(currentPage + 1)}
            disabled={currentPage === totalPages}
            className={`px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
              currentPage === totalPages
                ? "text-gray-400 cursor-not-allowed"
                : "text-gray-700 hover:bg-gray-100"
            }`}
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
            </svg>
          </button>
        </div>
      </div>
    );
  };

  if (loading) {
    return (
      <div className="flex">
        <Sidebar
          todayReviewCount={todayReviewCount}
          sidebarCollapsed={sidebarCollapsed}
          setSidebarCollapsed={setSidebarCollapsed}
        />
        <div
          className={`flex-1 transition-all duration-300 ${
            sidebarCollapsed ? "ml-20" : "ml-64"
          }`}
        >
          <div className="min-h-screen bg-gray-50 flex items-center justify-center">
            <div className="text-center">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-purple-600 mx-auto mb-3"></div>
              <p className="text-gray-600 text-sm">Loading payment history...</p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const filterCounts = getFilterCounts();

  return (
    <div className="flex">
      {/* Sidebar */}
      <Sidebar
        todayReviewCount={todayReviewCount}
        sidebarCollapsed={sidebarCollapsed}
        setSidebarCollapsed={setSidebarCollapsed}
      />

      {/* Main Content */}
      <div
        className={`flex-1 transition-all duration-300 ${
          sidebarCollapsed ? "ml-20" : "ml-64"
        }`}
      >
        <div className="min-h-screen bg-gray-50 py-4">
          <div className="max-w-7xl mx-auto px-4">
            
            {/* Compact Header */}
            <div className="bg-white rounded-lg shadow-sm border border-gray-200 mb-6">
              <div className="px-6 py-5">
                <div className="flex items-center justify-between">
                  <div>
                    <h1 className="text-2xl font-bold text-gray-900">Payment History</h1>
                    {user && (
                      <p className="text-sm text-gray-600 mt-1">
                        Payment history for <span className="font-medium">{user?.firstname} {user?.lastname}</span>
                      </p>
                    )}
                  </div>
                  <div className="flex gap-3">
                    <Button
                      onClick={() => router.push("/payment/expired")}
                      variant="outline"
                      className="text-sm px-4 py-2 border-gray-300 hover:border-gray-400"
                    >
                      📅 View Expired Plans
                    </Button>
                    <Button
                      onClick={() => router.push("/payment")}
                      variant="primary"
                      className="text-sm px-4 py-2 bg-purple-600 hover:bg-purple-700"
                    >
                        Upgrade Plans
                    </Button>
                  </div>
                </div>
              </div>
            </div>

            {/* Compact Stats Grid */}
            {stats && (
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
                <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-5 border-l-4 border-l-blue-500 hover:shadow-md transition-shadow">
                  <div className="text-2xl font-bold text-blue-600 mb-1">
                    {stats.totalTransactions}
                  </div>
                  <div className="text-sm text-gray-600 font-medium">Total Transactions</div>
                </div>

                <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-5 border-l-4 border-l-green-500 hover:shadow-md transition-shadow">
                  <div className="text-2xl font-bold text-green-600 mb-1">
                    {stats.completedTransactions}
                  </div>
                  <div className="text-sm text-gray-600 font-medium">Successful</div>
                </div>

                <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-5 border-l-4 border-l-orange-500 hover:shadow-md transition-shadow">
                  <div className="text-2xl font-bold text-orange-600 mb-1">
                    {formatCurrency(stats.totalAmountSpent)}
                  </div>
                  <div className="text-sm text-gray-600 font-medium">Total Spent</div>
                </div>

                <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-5 border-l-4 border-l-purple-500 hover:shadow-md transition-shadow">
                  <div className="text-2xl font-bold text-purple-600 mb-1">
                    {stats.activeSubscriptions}
                  </div>
                  <div className="text-sm text-gray-600 font-medium">Active Subscriptions</div>
                </div>
              </div>
            )}

            {/* Main Content Card */}
            <div className="bg-white rounded-lg shadow-sm border border-gray-200 overflow-hidden">
              
              {/* Search and Filters */}
              <div className="border-b border-gray-200 px-6 py-4 bg-gray-50">
                <div className="flex flex-col lg:flex-row gap-4">
                  <div className="flex-1">
                    <div className="relative">
                      <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                        <svg className="h-5 w-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                        </svg>
                      </div>
                      <input
                        type="text"
                        placeholder="Search transactions..."
                        className="w-full pl-10 pr-4 py-2.5 border border-gray-300 rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-purple-500 transition-colors"
                      />
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <div className="relative">
                      <input
                        type="date"
                        className="px-3 py-2.5 border border-gray-300 rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-purple-500 transition-colors"
                        placeholder="From date"
                      />
                    </div>
                    <div className="relative">
                      <input
                        type="date"
                        className="px-3 py-2.5 border border-gray-300 rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-purple-500 transition-colors"
                        placeholder="To date"
                      />
                    </div>
                  </div>
                </div>
              </div>

              {/* Filter Tabs */}
              <div className="border-b border-gray-200 px-6 py-4 bg-white">
                <div className="flex flex-wrap gap-2">
                  {Object.entries(filterCounts).map(([key, count]) => (
                    <button
                      key={key}
                      onClick={() =>
                        setFilter(
                          key as "all" | "completed" | "failed" | "pending"
                        )
                      }
                      className={`px-4 py-2 rounded-lg text-sm font-medium transition-all duration-200 ${
                        filter === key
                          ? "bg-purple-600 text-white shadow-md"
                          : "bg-gray-100 text-gray-700 hover:bg-gray-200 hover:shadow-sm"
                      }`}
                    >
                      {key.charAt(0).toUpperCase() + key.slice(1)} ({count})
                    </button>
                  ))}
                </div>
              </div>

              {/* Transactions List */}
              {currentTransactions.length === 0 ? (
                <div className="text-center py-16">
                  <div className="w-16 h-16 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-4">
                    <svg className="w-8 h-8 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v10a2 2 0 002 2h8a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
                    </svg>
                  </div>
                  <h3 className="text-lg font-medium text-gray-900 mb-2">No transactions found</h3>
                  <p className="text-gray-600 mb-6">
                    {filter === "all"
                      ? "You haven't made any payments yet. Start with your first transaction!"
                      : `No ${filter} transactions found.`}
                  </p>
                </div>
              ) : (
                <div className="divide-y divide-gray-200">
                  {currentTransactions.map((transaction) => (
                    <div
                      key={transaction.transactionId}
                      className="px-6 py-4 hover:bg-gray-50 transition-colors"
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-3 mb-2">
                            <h3 className="text-lg font-medium text-gray-900 truncate">
                              {transaction.subscriptionType}
                            </h3>
                            <span
                              className={`inline-flex px-2 py-1 text-xs font-medium rounded-md border ${getPaymentStatusColor(
                                transaction.status
                              )}`}
                            >
                              {transaction.status}
                            </span>
                          </div>

                          <div className="flex flex-wrap items-center text-sm text-gray-600 gap-4">
                            <span className="font-semibold text-gray-900">
                              {formatCurrency(transaction.amount)}
                            </span>
                            <span>
                              {transaction.billingCycle === 1 ? "Monthly" : "Yearly"}
                            </span>
                            <span>{getRelativeTime(transaction.createdAt)}</span>
                          </div>

                          {transaction.completedAt && (
                            <div className="text-sm text-green-600 mt-1">
                              ✓ Completed {formatDate(transaction.completedAt)}
                            </div>
                          )}

                          {transaction.failureReason && (
                            <div className="text-sm text-red-600 mt-1">
                              ✗ {transaction.failureReason}
                            </div>
                          )}
                        </div>

                        <div className="flex items-center gap-2 ml-4">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => handleViewDetails(transaction)}
                            className="text-sm px-3 py-1"
                          >
                            Details
                          </Button>

                          {(transaction.status === "Failed" ||
                            transaction.status === "Cancelled") && (
                            <Button
                              variant="primary"
                              size="sm"
                              onClick={() => handleRetryPayment(transaction)}
                              className="text-sm px-3 py-1"
                            >
                              Retry
                            </Button>
                          )}

                          {canDeleteTransaction(transaction) && (
                            <Button
                              variant="danger"
                              size="sm"
                              onClick={() => handleDeleteTransaction(transaction)}
                              className="bg-red-600 hover:bg-red-700 text-white text-sm px-3 py-1"
                            >
                              Delete
                            </Button>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* Pagination */}
              <PaginationComponent />
            </div>

            {/* Transaction Detail Modal */}
            <Modal
              isOpen={showModal}
              onClose={() => setShowModal(false)}
              title="Transaction Details"
              size="lg"
             // overlayColor="white"
              showOverlay={false}
            >
              {selectedTransaction && (
                <div className="space-y-4">
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="text-sm font-medium text-gray-700 block mb-1">
                        Status
                      </label>
                      <span
                        className={`inline-flex px-3 py-1 text-sm font-medium rounded-lg border ${getPaymentStatusColor(
                          selectedTransaction.status
                        )}`}
                      >
                        {selectedTransaction.status}
                      </span>
                    </div>

                    <div>
                      <label className="text-sm font-medium text-gray-700 block mb-1">
                        Service
                      </label>
                      <p className="text-gray-900 font-medium">
                        {selectedTransaction.subscriptionType}
                      </p>
                    </div>

                    <div>
                      <label className="text-sm font-medium text-gray-700 block mb-1">
                        Amount
                      </label>
                      <p className="text-xl font-bold text-blue-600">
                        {formatCurrency(selectedTransaction.amount)}
                      </p>
                    </div>

                    <div>
                      <label className="text-sm font-medium text-gray-700 block mb-1">
                        Billing Cycle
                      </label>
                      <p className="text-gray-900 font-medium">
                        {selectedTransaction.billingCycle === 1 ? "Monthly" : "Yearly"}
                      </p>
                    </div>

                    <div>
                      <label className="text-sm font-medium text-gray-700 block mb-1">
                        Created At
                      </label>
                      <p className="text-gray-900">{formatDate(selectedTransaction.createdAt)}</p>
                    </div>

                    {selectedTransaction.completedAt && (
                      <div>
                        <label className="text-sm font-medium text-gray-700 block mb-1">
                          Completed At
                        </label>
                        <p className="text-gray-900">{formatDate(selectedTransaction.completedAt)}</p>
                      </div>
                    )}
                  </div>

                  {selectedTransaction.failureReason && (
                    <div className="bg-red-50 border border-red-200 rounded-lg p-4">
                      <div className="flex items-start gap-3">
                        <svg className="w-5 h-5 text-red-500 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L3.732 16c-.77.833.192 2.5 1.732 2.5z" />
                        </svg>
                        <div>
                          <label className="text-sm font-medium text-red-800 block mb-1">
                            Failure Reason
                          </label>
                          <p className="text-red-700">{selectedTransaction.failureReason}</p>
                        </div>
                      </div>
                    </div>
                  )}

                  <div className="flex justify-end gap-3 pt-4 border-t border-gray-200">
                    <Button
                      variant="outline"
                      onClick={() => setShowModal(false)}
                      className="px-4 py-2"
                    >
                      Close
                    </Button>
                    {(selectedTransaction.status === "Failed" ||
                      selectedTransaction.status === "Cancelled") && (
                      <Button
                        variant="primary"
                        onClick={() => {
                          setShowModal(false);
                          handleRetryPayment(selectedTransaction);
                        }}
                        className="px-4 py-2"
                      >
                        Retry Payment
                      </Button>
                    )}
                  </div>
                </div>
              )}
            </Modal>

            {/* Delete Confirmation Modal */}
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
                    <div className="flex items-start gap-3">
                      <svg className="w-5 h-5 text-red-500 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4c-.77-.833-1.964-.833-2.732 0L3.732 16c-.77.833.192 2.5 1.732 2.5z" />
                      </svg>
                      <div>
                        <h3 className="text-sm font-medium text-red-800 mb-1">
                          Confirm Deletion
                        </h3>
                        <p className="text-sm text-red-700">
                          Are you sure you want to delete this transaction? This action cannot be undone.
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="bg-gray-50 rounded-lg p-4">
                    <h4 className="font-medium text-gray-900 mb-3">Transaction Details:</h4>
                    <div className="text-sm space-y-2">
                      <div className="flex justify-between">
                        <span className="text-gray-600">Service:</span>
                        <span className="font-medium">{transactionToDelete.subscriptionType}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-gray-600">Amount:</span>
                        <span className="font-medium">{formatCurrency(transactionToDelete.amount)}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-gray-600">Status:</span>
                        <span className="font-medium">{transactionToDelete.status}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-gray-600">Created:</span>
                        <span className="font-medium">{formatDate(transactionToDelete.createdAt)}</span>
                      </div>
                    </div>
                  </div>

                  <div className="flex justify-end gap-3">
                    <Button
                      variant="outline"
                      onClick={() => {
                        setShowDeleteModal(false);
                        setTransactionToDelete(null);
                      }}
                      disabled={deleting}
                      className="px-4 py-2"
                    >
                      Cancel
                    </Button>
                    <Button
                      variant="danger"
                      onClick={confirmDeleteTransaction}
                      disabled={deleting}
                      loading={deleting}
                      className="bg-red-600 hover:bg-red-700 text-white px-4 py-2"
                    >
                      {deleting ? "Deleting..." : "Delete Transaction"}
                    </Button>
                  </div>
                </div>
              )}
            </Modal>
          </div>
        </div>
      </div>
    </div>
  );
}
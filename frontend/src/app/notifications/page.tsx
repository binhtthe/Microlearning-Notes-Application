'use client';

import React, { useState, useEffect } from 'react';
import { Bell, Search, Filter, X, ChevronLeft, ChevronRight } from 'lucide-react';
import Sidebar from '@/components/Sidebar';
import { NotificationList } from '@/components/notifications';
import { Notification, NotificationType, NotificationStatus, NotificationPriority, UserVisibleNotificationStatus } from '@/types/notification';

const NotificationsPage: React.FC = () => {
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

  // Pagination states
  const [currentPage, setCurrentPage] = useState(1);
  const [totalNotifications, setTotalNotifications] = useState(0);
  const notificationsPerPage = 10;

  // Search and filter states
  const [searchTerm, setSearchTerm] = useState('');
  const [typeFilter, setTypeFilter] = useState<NotificationType | 'ALL'>('ALL');
  const [statusFilter, setStatusFilter] = useState<UserVisibleNotificationStatus | 'ALL'>('ALL');
  const [priorityFilter, setPriorityFilter] = useState<NotificationPriority | 'ALL'>('ALL');
  const [showFilters, setShowFilters] = useState(false);

  const handleSearchChange = (value: string) => {
    setSearchTerm(value);
    setCurrentPage(1); // Reset to first page when searching
  };

  const handleClearFilters = () => {
    setSearchTerm('');
    setTypeFilter('ALL');
    setStatusFilter('ALL');
    setPriorityFilter('ALL');
    setCurrentPage(1); // Reset to first page when clearing filters
  };

  const handlePageChange = (page: number) => {
    setCurrentPage(page);
  };

  const handleTotalNotificationsChange = (total: number) => {
    setTotalNotifications(total);
  };

  const hasActiveFilters = searchTerm || typeFilter !== 'ALL' || statusFilter !== 'ALL' || priorityFilter !== 'ALL';

  // Pagination calculations
  const totalPages = Math.ceil(totalNotifications / notificationsPerPage);
  const startIndex = (currentPage - 1) * notificationsPerPage;
  const endIndex = Math.min(startIndex + notificationsPerPage, totalNotifications);

  return (
    <div className="min-h-screen bg-[var(--background)] text-[var(--foreground)]">
      {/* Sidebar */}
      <Sidebar
        sidebarCollapsed={sidebarCollapsed}
        setSidebarCollapsed={setSidebarCollapsed}
      />

      {/* Main Content with left margin to account for fixed sidebar */}
      <main className={`${sidebarCollapsed ? 'ml-20' : 'ml-64'} p-6 bg-[var(--background-secondary)] min-h-screen transition-all duration-300 ease-in-out`}>
        <div className="max-w-7xl mx-auto">
          {/* Header */}
          <div className="mb-6">
            <h1 className="text-2xl font-bold text-[var(--foreground)] mb-2">Notifications</h1>
            <p className="text-[var(--muted-foreground)]">
              View your delivered notifications and stay updated with your learning progress.
              Only successfully delivered notifications are shown here.
            </p>
          </div>

          {/* Search and Filter Bar */}
          <div className="mb-6 space-y-4">
            {/* Search Bar */}
            <div className="flex flex-col sm:flex-row gap-4">
              <div className="flex-1 relative">
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => handleSearchChange(e.target.value)}
                  placeholder="Search notifications by title or content..."
                  className="w-full border-2 border-[var(--border)] bg-[var(--card)] rounded-lg py-3 px-4 pr-10 text-sm text-[var(--foreground)] focus:outline-none focus:border-[var(--primary)] transition-colors"
                />
                <div className="absolute right-3 top-3">
                  <Search className="w-4 h-4 text-[var(--muted-foreground)]" />
                </div>
              </div>

              {/* Filter Toggle Button */}
              <button
                onClick={() => setShowFilters(!showFilters)}
                className={`flex items-center gap-2 px-4 py-3 rounded-lg border-2 transition-colors ${
                  showFilters || hasActiveFilters
                    ? 'border-[var(--primary)] bg-[var(--primary)] text-white'
                    : 'border-[var(--border)] bg-[var(--card)] text-[var(--foreground)] hover:border-[var(--primary)]'
                }`}
              >
                <Filter className="w-4 h-4" />
                <span className="text-sm font-medium">Filters</span>
                {hasActiveFilters && (
                  <span className="bg-white text-[var(--primary)] text-xs px-2 py-1 rounded-full font-medium">
                    Active
                  </span>
                )}
              </button>
            </div>

            {/* Filter Dropdowns */}
            {showFilters && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 p-4 bg-[var(--card)] rounded-lg border border-[var(--border)]">
                {/* Type Filter */}
                <div>
                  <label className="block text-sm font-medium text-[var(--foreground)] mb-2">
                    Notification Type
                  </label>
                  <select
                    value={typeFilter}
                    onChange={(e) => setTypeFilter(e.target.value as NotificationType | 'ALL')}
                    className="w-full border border-[var(--border)] bg-[var(--background)] rounded-lg py-2 px-3 text-sm text-[var(--foreground)] focus:outline-none focus:border-[var(--primary)]"
                  >
                    <option value="ALL">All Types</option>
                    <option value="STUDY_REMINDER">Study Reminders</option>
                    <option value="ACHIEVEMENT">Achievements</option>
                    <option value="CONTENT_UPDATE">Content Updates</option>
                    <option value="PROGRESS_ALERT">Progress Alerts</option>
                    <option value="SYSTEM">System Updates</option>
                  </select>
                </div>

                {/* Status Filter - Only user-visible statuses */}
                <div>
                  <label className="block text-sm font-medium text-[var(--foreground)] mb-2">Status</label>
                  <select
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value as UserVisibleNotificationStatus | 'ALL')}
                    className="w-full border border-[var(--border)] bg-[var(--background)] rounded-lg py-2 px-3 text-sm text-[var(--foreground)] focus:outline-none focus:border-[var(--primary)]"
                  >
                    <option value="ALL">All Notifications</option>
                    <option value="SENT">Unread</option>
                    <option value="READ">Read</option>
                    <option value="DISMISSED">Dismissed</option>
                  </select>
                </div>

                {/* Priority Filter */}
                <div>
                  <label className="block text-sm font-medium text-[var(--foreground)] mb-2">Priority</label>
                  <select
                    value={priorityFilter}
                    onChange={(e) => setPriorityFilter(e.target.value as NotificationPriority | 'ALL')}
                    className="w-full border border-[var(--border)] bg-[var(--background)] rounded-lg py-2 px-3 text-sm text-[var(--foreground)] focus:outline-none focus:border-[var(--primary)]"
                  >
                    <option value="ALL">All Priorities</option>
                    <option value="LOW">Low</option>
                    <option value="MEDIUM">Medium</option>
                    <option value="HIGH">High</option>
                    <option value="URGENT">Urgent</option>
                  </select>
                </div>

                {/* Clear Filters Button */}
                {hasActiveFilters && (
                  <div className="sm:col-span-3 flex justify-end">
                    <button
                      onClick={handleClearFilters}
                      className="flex items-center gap-2 px-3 py-2 text-sm text-[var(--muted-foreground)] hover:text-[var(--foreground)] transition-colors"
                    >
                      <X className="w-4 h-4" />
                      Clear all filters
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Content */}
          <div className="bg-[var(--card)] rounded-lg shadow-sm border border-[var(--border)]">
            {/* Results Summary */}
            {(searchTerm || hasActiveFilters) && (
              <div className="px-6 py-3 border-b border-[var(--border)] bg-gradient-to-r from-blue-50 to-indigo-50 rounded-t-lg">
                <div className="flex items-center justify-between">
                  <div className="text-sm text-[var(--muted-foreground)]">
                    {searchTerm && (
                      <span>
                        Search results for "<span className="font-medium text-[var(--foreground)]">{searchTerm}</span>"
                      </span>
                    )}
                    {hasActiveFilters && !searchTerm && (
                      <span>Filtered notifications</span>
                    )}
                  </div>
                  {hasActiveFilters && (
                    <button
                      onClick={handleClearFilters}
                      className="text-xs text-[var(--primary)] hover:text-[var(--primary)]/80 font-medium"
                    >
                      Clear filters
                    </button>
                  )}
                </div>
              </div>
            )}

            <div className="p-6">
              <NotificationList
                limit={notificationsPerPage}
                currentPage={currentPage}
                searchTerm={searchTerm}
                typeFilter={typeFilter}
                statusFilter={statusFilter}
                priorityFilter={priorityFilter}
                onTotalChange={handleTotalNotificationsChange}
              />
            </div>

            {/* Pagination Controls */}
            {totalNotifications > 0 && (
              <div className="flex items-center justify-between px-6 py-4 border-t border-[var(--border)]">
                {/* Pagination Info */}
                <div className="text-sm text-[var(--muted-foreground)]">
                  Showing {startIndex + 1}-{endIndex} of {totalNotifications} notifications
                </div>

                {/* Pagination Controls */}
                <div className="flex items-center space-x-2">
                  {/* Previous Button */}
                  <button
                    onClick={() => handlePageChange(currentPage - 1)}
                    disabled={currentPage === 1}
                    className={`p-2 rounded-md border border-[var(--border)] transition-colors ${
                      currentPage === 1
                        ? 'bg-gray-100 text-gray-400 cursor-not-allowed'
                        : 'hover:bg-[var(--accent)] text-[var(--muted-foreground)] hover:text-[var(--foreground)]'
                    }`}
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>

                  {/* Page Numbers */}
                  {(() => {
                    const pages = [];
                    const maxVisiblePages = 3;
                    if (totalPages <= maxVisiblePages) {
                      for (let i = 1; i <= totalPages; i++) pages.push(i);
                    } else {
                      if (currentPage <= 2) {
                        pages.push(1, 2, 3);
                      } else if (currentPage >= totalPages - 1) {
                        pages.push(totalPages - 2, totalPages - 1, totalPages);
                      } else {
                        pages.push(currentPage - 1, currentPage, currentPage + 1);
                      }
                    }
                    return pages.map((pageNum) => (
                      <button
                        key={pageNum}
                        onClick={() => handlePageChange(pageNum)}
                        className={`px-3 py-1 text-sm rounded-md border border-[var(--border)] transition-colors ${
                          currentPage === pageNum
                            ? 'bg-[var(--primary)] text-white'
                            : 'hover:bg-[var(--accent)] text-[var(--muted-foreground)]'
                        }`}
                      >
                        {pageNum}
                      </button>
                    ));
                  })()}

                  {/* Next Button */}
                  <button
                    onClick={() => handlePageChange(currentPage + 1)}
                    disabled={currentPage === totalPages}
                    className={`p-2 rounded-md border border-[var(--border)] transition-colors ${
                      currentPage === totalPages
                        ? 'bg-gray-100 text-gray-400 cursor-not-allowed'
                        : 'hover:bg-[var(--accent)] text-[var(--muted-foreground)] hover:text-[var(--foreground)]'
                    }`}
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}
          </div>


        </div>
      </main>
    </div>
  );
};

export default NotificationsPage;

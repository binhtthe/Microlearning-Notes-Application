'use client';

import React, { useState, useEffect } from 'react';
import { Bell, Search, Filter, X } from 'lucide-react';
import Sidebar from '@/components/Sidebar';
import { NotificationList } from '@/components/notifications';
import { Notification, NotificationType, NotificationStatus, NotificationPriority } from '@/types/notification';

const NotificationsPage: React.FC = () => {
  const [selectedNotification, setSelectedNotification] = useState<Notification | null>(null);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

  // Search and filter states
  const [searchTerm, setSearchTerm] = useState('');
  const [typeFilter, setTypeFilter] = useState<NotificationType | 'ALL'>('ALL');
  const [statusFilter, setStatusFilter] = useState<NotificationStatus | 'ALL'>('ALL');
  const [priorityFilter, setPriorityFilter] = useState<NotificationPriority | 'ALL'>('ALL');
  const [showFilters, setShowFilters] = useState(false);

  const handleNotificationClick = (notification: Notification) => {
    setSelectedNotification(notification);
  };

  const handleCloseDetail = () => {
    setSelectedNotification(null);
  };

  const handleSearchChange = (value: string) => {
    setSearchTerm(value);
  };

  const handleClearFilters = () => {
    setSearchTerm('');
    setTypeFilter('ALL');
    setStatusFilter('ALL');
    setPriorityFilter('ALL');
  };

  const hasActiveFilters = searchTerm || typeFilter !== 'ALL' || statusFilter !== 'ALL' || priorityFilter !== 'ALL';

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
            <p className="text-[var(--muted-foreground)]">Stay updated with your learning progress and system updates</p>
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
                  <label className="block text-sm font-medium text-[var(--foreground)] mb-2">Type</label>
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
                    <option value="SYSTEM">System</option>
                  </select>
                </div>

                {/* Status Filter */}
                <div>
                  <label className="block text-sm font-medium text-[var(--foreground)] mb-2">Status</label>
                  <select
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value as NotificationStatus | 'ALL')}
                    className="w-full border border-[var(--border)] bg-[var(--background)] rounded-lg py-2 px-3 text-sm text-[var(--foreground)] focus:outline-none focus:border-[var(--primary)]"
                  >
                    <option value="ALL">All Status</option>
                    <option value="PENDING">Pending</option>
                    <option value="SENT">Unread</option>
                    <option value="read">Read</option>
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
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            {/* Main Content */}
            <div className="lg:col-span-2">
              <div className="bg-[var(--card)] rounded-lg shadow-sm border border-[var(--border)]">
                {/* Results Summary */}
                {(searchTerm || hasActiveFilters) && (
                  <div className="px-6 py-3 border-b border-[var(--border)] bg-[var(--muted)] rounded-t-lg">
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
                    onNotificationClick={handleNotificationClick}
                    limit={50}
                    searchTerm={searchTerm}
                    typeFilter={typeFilter}
                    statusFilter={statusFilter}
                    priorityFilter={priorityFilter}
                  />
                </div>
              </div>
            </div>

            {/* Sidebar */}
            <div className="lg:col-span-1">
              {selectedNotification ? (
                /* Notification Detail */
                <div className="bg-[var(--card)] rounded-lg shadow-sm border border-[var(--border)] p-6">
                  <div className="flex items-center justify-between mb-4">
                    <h3 className="text-lg font-semibold text-[var(--foreground)]">Notification Details</h3>
                    <button
                      onClick={handleCloseDetail}
                      className="text-[var(--muted-foreground)] hover:text-[var(--foreground)]"
                    >
                      ×
                    </button>
                  </div>

                  <div className="space-y-4">
                    <div>
                      <h4 className="font-medium text-[var(--foreground)] mb-2">
                        {selectedNotification.title}
                      </h4>
                      <p className="text-[var(--muted-foreground)] text-sm">
                        {selectedNotification.body}
                      </p>
                    </div>

                    <div className="border-t border-[var(--border)] pt-4">
                      <dl className="space-y-2">
                        <div className="flex justify-between text-sm">
                          <dt className="text-[var(--muted-foreground)]">Type:</dt>
                          <dd className="text-[var(--foreground)] capitalize">
                            {selectedNotification.type.toLowerCase().replace('_', ' ')}
                          </dd>
                        </div>
                        <div className="flex justify-between text-sm">
                          <dt className="text-[var(--muted-foreground)]">Priority:</dt>
                          <dd className="text-[var(--foreground)] capitalize">
                            {selectedNotification.priority.toLowerCase()}
                          </dd>
                        </div>
                        <div className="flex justify-between text-sm">
                          <dt className="text-[var(--muted-foreground)]">Status:</dt>
                          <dd className="text-[var(--foreground)] capitalize">
                            {selectedNotification.status.toLowerCase()}
                          </dd>
                        </div>
                        <div className="flex justify-between text-sm">
                          <dt className="text-[var(--muted-foreground)]">Created:</dt>
                          <dd className="text-[var(--foreground)]">
                            {new Date(selectedNotification.createdAt).toLocaleString()}
                          </dd>
                        </div>
                        {selectedNotification.readAt && (
                          <div className="flex justify-between text-sm">
                            <dt className="text-[var(--muted-foreground)]">Read:</dt>
                            <dd className="text-[var(--foreground)]">
                              {new Date(selectedNotification.readAt).toLocaleString()}
                            </dd>
                          </div>
                        )}
                      </dl>
                    </div>
                  </div>
                </div>
              ) : (
                /* Notification Help */
                <div className="bg-[var(--card)] rounded-lg shadow-sm border border-[var(--border)] p-6">
                  <h3 className="text-lg font-semibold text-[var(--foreground)] mb-4">Notification Details</h3>
                  <div className="text-center py-8">
                    <Bell className="w-12 h-12 text-[var(--muted-foreground)] mx-auto mb-4" />
                    <p className="text-sm text-[var(--muted-foreground)]">
                      Click on a notification to view its details here.
                    </p>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
};

export default NotificationsPage;

'use client';

import React, { useState } from 'react';
import { Bell, Settings, CheckCircle } from 'lucide-react';
import DashboardLayout from '@/components/DashboardLayout';
import { NotificationList, NotificationPreferences } from '@/components/notifications';
import { Notification } from '@/types/notification';

const NotificationsPage: React.FC = () => {
  const [activeTab, setActiveTab] = useState<'notifications' | 'preferences'>('notifications');
  const [selectedNotification, setSelectedNotification] = useState<Notification | null>(null);

  const handleNotificationClick = (notification: Notification) => {
    setSelectedNotification(notification);
  };

  const handleCloseDetail = () => {
    setSelectedNotification(null);
  };

  const tabs = [
    {
      id: 'notifications' as const,
      label: 'Notifications',
      icon: Bell,
      count: undefined
    },
    {
      id: 'preferences' as const,
      label: 'Preferences',
      icon: Settings,
      count: undefined
    }
  ];

  return (
    <DashboardLayout>
      <div className="min-h-screen bg-gray-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          {/* Header */}
          <div className="mb-8">
            <h1 className="text-3xl font-bold text-gray-900">Notifications</h1>
            <p className="mt-2 text-gray-600">
              Manage your notifications and preferences
            </p>
          </div>

          {/* Tabs */}
          <div className="mb-8">
            <div className="border-b border-gray-200">
              <nav className="-mb-px flex space-x-8">
                {tabs.map((tab) => {
                  const Icon = tab.icon;
                  return (
                    <button
                      key={tab.id}
                      onClick={() => setActiveTab(tab.id)}
                      className={`
                        flex items-center space-x-2 py-2 px-1 border-b-2 font-medium text-sm
                        ${activeTab === tab.id
                          ? 'border-blue-500 text-blue-600'
                          : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                        }
                      `}
                    >
                      <Icon className="w-5 h-5" />
                      <span>{tab.label}</span>
                      {tab.count !== undefined && (
                        <span className="bg-gray-100 text-gray-600 py-0.5 px-2 rounded-full text-xs">
                          {tab.count}
                        </span>
                      )}
                    </button>
                  );
                })}
              </nav>
            </div>
          </div>

          {/* Content */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            {/* Main Content */}
            <div className="lg:col-span-2">
              {activeTab === 'notifications' && (
                <div className="bg-white rounded-lg shadow-sm border border-gray-200">
                  <div className="p-6">
                    <NotificationList
                      onNotificationClick={handleNotificationClick}
                      showFilters={true}
                    />
                  </div>
                </div>
              )}

              {activeTab === 'preferences' && (
                <div className="bg-white rounded-lg shadow-sm border border-gray-200">
                  <div className="p-6">
                    <NotificationPreferences />
                  </div>
                </div>
              )}
            </div>

            {/* Sidebar */}
            <div className="lg:col-span-1">
              {selectedNotification ? (
                /* Notification Detail */
                <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
                  <div className="flex items-center justify-between mb-4">
                    <h3 className="text-lg font-semibold text-gray-900">Notification Details</h3>
                    <button
                      onClick={handleCloseDetail}
                      className="text-gray-400 hover:text-gray-600"
                    >
                      ×
                    </button>
                  </div>
                  
                  <div className="space-y-4">
                    <div>
                      <h4 className="font-medium text-gray-900 mb-2">
                        {selectedNotification.title}
                      </h4>
                      <p className="text-gray-600 text-sm">
                        {selectedNotification.body}
                      </p>
                    </div>
                    
                    <div className="border-t pt-4">
                      <dl className="space-y-2">
                        <div className="flex justify-between text-sm">
                          <dt className="text-gray-500">Type:</dt>
                          <dd className="text-gray-900 capitalize">
                            {selectedNotification.type.toLowerCase().replace('_', ' ')}
                          </dd>
                        </div>
                        <div className="flex justify-between text-sm">
                          <dt className="text-gray-500">Priority:</dt>
                          <dd className="text-gray-900 capitalize">
                            {selectedNotification.priority.toLowerCase()}
                          </dd>
                        </div>
                        <div className="flex justify-between text-sm">
                          <dt className="text-gray-500">Status:</dt>
                          <dd className="text-gray-900 capitalize">
                            {selectedNotification.status.toLowerCase()}
                          </dd>
                        </div>
                        <div className="flex justify-between text-sm">
                          <dt className="text-gray-500">Created:</dt>
                          <dd className="text-gray-900">
                            {new Date(selectedNotification.createdAt).toLocaleString()}
                          </dd>
                        </div>
                        {selectedNotification.readAt && (
                          <div className="flex justify-between text-sm">
                            <dt className="text-gray-500">Read:</dt>
                            <dd className="text-gray-900">
                              {new Date(selectedNotification.readAt).toLocaleString()}
                            </dd>
                          </div>
                        )}
                      </dl>
                    </div>
                  </div>
                </div>
              ) : (
                /* Quick Stats */
                <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
                  <h3 className="text-lg font-semibold text-gray-900 mb-4">Quick Stats</h3>
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center space-x-2">
                        <Bell className="w-5 h-5 text-blue-500" />
                        <span className="text-sm text-gray-600">Total Notifications</span>
                      </div>
                      <span className="font-semibold text-gray-900">-</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <div className="flex items-center space-x-2">
                        <CheckCircle className="w-5 h-5 text-green-500" />
                        <span className="text-sm text-gray-600">Read</span>
                      </div>
                      <span className="font-semibold text-gray-900">-</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <div className="flex items-center space-x-2">
                        <Bell className="w-5 h-5 text-orange-500" />
                        <span className="text-sm text-gray-600">Unread</span>
                      </div>
                      <span className="font-semibold text-gray-900">-</span>
                    </div>
                  </div>
                  
                  <div className="mt-6 pt-6 border-t">
                    <p className="text-sm text-gray-600">
                      Click on a notification to view details here.
                    </p>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
};

export default NotificationsPage;

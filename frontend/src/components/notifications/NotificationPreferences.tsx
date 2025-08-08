'use client';

import React, { useState, useEffect } from 'react';
import { Save, Bell, Trophy, BookOpen, AlertCircle, Settings, Clock } from 'lucide-react';
import { notificationService } from '@/services/notificationService';
import { NotificationPreferences, UpdateNotificationPreferencesRequest } from '@/types/notification';

interface NotificationPreferencesProps {
  className?: string;
  onSave?: (preferences: NotificationPreferences) => void;
}

const NotificationPreferencesComponent: React.FC<NotificationPreferencesProps> = ({
  className = '',
  onSave
}) => {
  const [preferences, setPreferences] = useState<NotificationPreferences | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  useEffect(() => {
    loadPreferences();
  }, []);

  const loadPreferences = async () => {
    try {
      setLoading(true);
      setError(null);

      const response = await notificationService.getPreferences();
      
      if (response.success && response.data) {
        setPreferences(response.data);
      } else {
        setError(response.message || 'Failed to load notification preferences');
      }
    } catch (err) {
      setError('An error occurred while loading preferences');
      console.error('Error loading preferences:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async () => {
    if (!preferences) return;

    try {
      setSaving(true);
      setError(null);
      setSuccessMessage(null);

      const updateRequest: UpdateNotificationPreferencesRequest = {
        studyReminderEnabled: preferences.studyReminderEnabled,
        achievementEnabled: preferences.achievementEnabled,
        contentUpdateEnabled: preferences.contentUpdateEnabled,
        progressAlertEnabled: preferences.progressAlertEnabled,
        systemEnabled: preferences.systemEnabled,
        optimalStudyTimes: preferences.optimalStudyTimes,
        dailyReviewGoal: preferences.dailyReviewGoal,
        quietHoursStart: preferences.quietHoursStart,
        quietHoursEnd: preferences.quietHoursEnd,
        timezone: preferences.timezone,
        language: preferences.language
      };

      const response = await notificationService.updatePreferences(updateRequest);
      
      if (response.success && response.data) {
        setPreferences(response.data);
        setSuccessMessage('Preferences saved successfully!');
        onSave?.(response.data);
        
        // Clear success message after 3 seconds
        setTimeout(() => setSuccessMessage(null), 3000);
      } else {
        setError(response.message || 'Failed to save preferences');
      }
    } catch (err) {
      setError('An error occurred while saving preferences');
      console.error('Error saving preferences:', err);
    } finally {
      setSaving(false);
    }
  };

  const updatePreference = (key: keyof NotificationPreferences, value: any) => {
    if (!preferences) return;
    
    setPreferences(prev => prev ? { ...prev, [key]: value } : null);
  };

  const parseOptimalStudyTimes = (timesString: string): string[] => {
    try {
      return JSON.parse(timesString);
    } catch {
      return ['09:00'];
    }
  };

  const formatOptimalStudyTimes = (times: string[]): string => {
    return JSON.stringify(times);
  };

  if (loading) {
    return (
      <div className={`flex items-center justify-center p-8 ${className}`}>
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-500"></div>
      </div>
    );
  }

  if (error && !preferences) {
    return (
      <div className={`p-4 bg-red-50 border border-red-200 rounded-lg ${className}`}>
        <p className="text-red-600">{error}</p>
        <button 
          onClick={loadPreferences}
          className="mt-2 px-4 py-2 bg-red-600 text-white rounded hover:bg-red-700"
        >
          Retry
        </button>
      </div>
    );
  }

  if (!preferences) {
    return null;
  }

  const studyTimes = parseOptimalStudyTimes(preferences.optimalStudyTimes);

  return (
    <div className={`space-y-6 ${className}`}>
      {/* Header */}
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-bold text-gray-900">Notification Preferences</h2>
        <button
          onClick={handleSave}
          disabled={saving}
          className="flex items-center space-x-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          <Save className="w-4 h-4" />
          <span>{saving ? 'Saving...' : 'Save Changes'}</span>
        </button>
      </div>

      {/* Success/Error Messages */}
      {successMessage && (
        <div className="p-4 bg-green-50 border border-green-200 rounded-lg">
          <p className="text-green-600">{successMessage}</p>
        </div>
      )}
      
      {error && (
        <div className="p-4 bg-red-50 border border-red-200 rounded-lg">
          <p className="text-red-600">{error}</p>
        </div>
      )}

      {/* Notification Types */}
      <div className="bg-white p-6 rounded-lg border border-gray-200">
        <h3 className="text-lg font-semibold text-gray-900 mb-4">Notification Types</h3>
        <div className="space-y-4">
          {/* Study Reminders */}
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-3">
              <Bell className="w-5 h-5 text-blue-500" />
              <div>
                <h4 className="font-medium text-gray-900">Study Reminders</h4>
                <p className="text-sm text-gray-600">Daily reminders, overdue alerts, and study goals</p>
              </div>
            </div>
            <label className="relative inline-flex items-center cursor-pointer">
              <input
                type="checkbox"
                checked={preferences.studyReminderEnabled}
                onChange={(e) => updatePreference('studyReminderEnabled', e.target.checked)}
                className="sr-only peer"
              />
              <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-blue-300 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-blue-600"></div>
            </label>
          </div>

          {/* Achievements */}
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-3">
              <Trophy className="w-5 h-5 text-yellow-500" />
              <div>
                <h4 className="font-medium text-gray-900">Achievements</h4>
                <p className="text-sm text-gray-600">Study streaks, milestones, and accomplishments</p>
              </div>
            </div>
            <label className="relative inline-flex items-center cursor-pointer">
              <input
                type="checkbox"
                checked={preferences.achievementEnabled}
                onChange={(e) => updatePreference('achievementEnabled', e.target.checked)}
                className="sr-only peer"
              />
              <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-blue-300 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-blue-600"></div>
            </label>
          </div>

          {/* Content Updates */}
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-3">
              <BookOpen className="w-5 h-5 text-green-500" />
              <div>
                <h4 className="font-medium text-gray-900">Content Updates</h4>
                <p className="text-sm text-gray-600">New notes, atom extractions, and mindmap updates</p>
              </div>
            </div>
            <label className="relative inline-flex items-center cursor-pointer">
              <input
                type="checkbox"
                checked={preferences.contentUpdateEnabled}
                onChange={(e) => updatePreference('contentUpdateEnabled', e.target.checked)}
                className="sr-only peer"
              />
              <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-blue-300 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-blue-600"></div>
            </label>
          </div>

          {/* Progress Alerts */}
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-3">
              <AlertCircle className="w-5 h-5 text-orange-500" />
              <div>
                <h4 className="font-medium text-gray-900">Progress Alerts</h4>
                <p className="text-sm text-gray-600">Behind goals, streak risks, and weekly reports</p>
              </div>
            </div>
            <label className="relative inline-flex items-center cursor-pointer">
              <input
                type="checkbox"
                checked={preferences.progressAlertEnabled}
                onChange={(e) => updatePreference('progressAlertEnabled', e.target.checked)}
                className="sr-only peer"
              />
              <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-blue-300 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-blue-600"></div>
            </label>
          </div>

          {/* System Notifications */}
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-3">
              <Settings className="w-5 h-5 text-gray-500" />
              <div>
                <h4 className="font-medium text-gray-900">System Notifications</h4>
                <p className="text-sm text-gray-600">Maintenance notices, feature updates, and security alerts</p>
              </div>
            </div>
            <label className="relative inline-flex items-center cursor-pointer">
              <input
                type="checkbox"
                checked={preferences.systemEnabled}
                onChange={(e) => updatePreference('systemEnabled', e.target.checked)}
                className="sr-only peer"
              />
              <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-blue-300 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-blue-600"></div>
            </label>
          </div>
        </div>
      </div>

      {/* Study Settings */}
      <div className="bg-white p-6 rounded-lg border border-gray-200">
        <h3 className="text-lg font-semibold text-gray-900 mb-4">Study Settings</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Daily Review Goal */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Daily Review Goal (atoms)
            </label>
            <input
              type="number"
              min="1"
              max="100"
              value={preferences.dailyReviewGoal}
              onChange={(e) => updatePreference('dailyReviewGoal', parseInt(e.target.value) || 15)}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          {/* Timezone */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Timezone
            </label>
            <input
              type="text"
              value={preferences.timezone}
              onChange={(e) => updatePreference('timezone', e.target.value)}
              placeholder="e.g., America/New_York"
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
        </div>
      </div>

      {/* Quiet Hours */}
      <div className="bg-white p-6 rounded-lg border border-gray-200">
        <h3 className="text-lg font-semibold text-gray-900 mb-4">Quiet Hours</h3>
        <p className="text-sm text-gray-600 mb-4">
          Set times when you don't want to receive notifications
        </p>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Start Time
            </label>
            <input
              type="time"
              value={preferences.quietHoursStart}
              onChange={(e) => updatePreference('quietHoursStart', e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              End Time
            </label>
            <input
              type="time"
              value={preferences.quietHoursEnd}
              onChange={(e) => updatePreference('quietHoursEnd', e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
        </div>
      </div>
    </div>
  );
};

export default NotificationPreferencesComponent;

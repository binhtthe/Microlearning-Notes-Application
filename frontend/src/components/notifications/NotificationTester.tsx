'use client';

import React, { useState } from 'react';
import { notificationService } from '../../services/notificationService';

const NotificationTester: React.FC = () => {
  const [result, setResult] = useState<string>('');
  const [loading, setLoading] = useState<boolean>(false);

  const testInitializeTemplates = async () => {
    setLoading(true);
    setResult('Initializing templates...');

    try {
      const response = await notificationService.initializeTemplates();
      setResult(`✅ Templates initialized successfully!\n${JSON.stringify(response, null, 2)}`);
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      setResult(`❌ Error: ${errorMessage}\n${JSON.stringify(error, null, 2)}`);
    } finally {
      setLoading(false);
    }
  };

  const testCreateNotification = async () => {
    setLoading(true);
    setResult('Creating test notification...');

    try {
      const response = await notificationService.createFromTemplate({
        type: 'ACHIEVEMENT',
        subType: 'study_streak',
        variables: {
          streakDays: 7
        }
      });
      setResult(`✅ Notification created successfully!\n${JSON.stringify(response, null, 2)}`);
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      setResult(`❌ Error: ${errorMessage}\n${JSON.stringify(error, null, 2)}`);
    } finally {
      setLoading(false);
    }
  };

  const testGetNotifications = async () => {
    setLoading(true);
    setResult('Fetching notifications...');

    try {
      const response = await notificationService.getNotifications({ limit: 10 });
      const notificationCount = response.data?.items?.length || 0;
      setResult(`✅ Found ${notificationCount} notifications:\n${JSON.stringify(response, null, 2)}`);
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      setResult(`❌ Error: ${errorMessage}\n${JSON.stringify(error, null, 2)}`);
    } finally {
      setLoading(false);
    }
  };

  const testGetPreferences = async () => {
    setLoading(true);
    setResult('Fetching preferences...');
    
    try {
      const response = await notificationService.getPreferences();
      setResult(`✅ Preferences loaded:\n${JSON.stringify(response, null, 2)}`);
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      setResult(`❌ Error: ${errorMessage}\n${JSON.stringify(error, null, 2)}`);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="p-6 bg-white rounded-lg shadow-lg max-w-4xl mx-auto">
      <h2 className="text-2xl font-bold mb-6 text-gray-800">Notification System Tester</h2>
      
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
        <button
          onClick={testInitializeTemplates}
          disabled={loading}
          className="px-4 py-2 bg-blue-500 text-white rounded hover:bg-blue-600 disabled:opacity-50"
        >
          1. Initialize Templates
        </button>
        
        <button
          onClick={testCreateNotification}
          disabled={loading}
          className="px-4 py-2 bg-green-500 text-white rounded hover:bg-green-600 disabled:opacity-50"
        >
          2. Create Test Notification
        </button>
        
        <button
          onClick={testGetNotifications}
          disabled={loading}
          className="px-4 py-2 bg-purple-500 text-white rounded hover:bg-purple-600 disabled:opacity-50"
        >
          3. Get Notifications
        </button>
        
        <button
          onClick={testGetPreferences}
          disabled={loading}
          className="px-4 py-2 bg-orange-500 text-white rounded hover:bg-orange-600 disabled:opacity-50"
        >
          4. Get Preferences
        </button>
      </div>

      <div className="bg-gray-100 p-4 rounded-lg">
        <h3 className="font-semibold mb-2">Result:</h3>
        <pre className="whitespace-pre-wrap text-sm overflow-auto max-h-96">
          {loading ? 'Loading...' : result || 'Click a button to test the notification system'}
        </pre>
      </div>

      <div className="mt-4 p-4 bg-blue-50 rounded-lg">
        <h3 className="font-semibold mb-2 text-blue-800">Instructions:</h3>
        <ol className="list-decimal list-inside text-sm text-blue-700 space-y-1">
          <li>Click &quot;Initialize Templates&quot; first to set up default notification templates</li>
          <li>Click &quot;Create Test Notification&quot; to create a sample achievement notification</li>
          <li>Click &quot;Get Notifications&quot; to see all your notifications</li>
          <li>Click &quot;Get Preferences&quot; to see your notification settings</li>
          <li>After testing, go to the Notifications page in the sidebar to see the full interface</li>
        </ol>
      </div>
    </div>
  );
};

export default NotificationTester;

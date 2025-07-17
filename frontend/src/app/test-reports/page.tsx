'use client';

import React, { useState } from 'react';
import { SubmitReportRequest, SubmitReportResponse } from '@/types/report';
import reportService from '@/services/reportService';
import { NotificationSystem, useNotifications } from '@/components/notes/NotificationSystem';

export default function TestReportsPage() {
  const {
    notifications,
    showNotification,
    removeNotification,
  } = useNotifications();
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleTestSubmit = async () => {
    setIsSubmitting(true);
    try {
      const testReport: SubmitReportRequest = {
        title: 'Test Report from Frontend',
        description: 'This is a test report to verify the notification system is working correctly.',
        reason: 'TechnicalIssue' as any,
        entityType: 'Question',
        entityId: 'test-question-frontend-123',
        level: 1,
        metadata: {
          testMode: true,
          timestamp: new Date().toISOString()
        }
      };

      const response: SubmitReportResponse = await reportService.submitReport(testReport);

      // Show success notification
      showNotification(
        'Report Submitted Successfully',
        `${response.message || 'Thank you for your feedback!'} Report ID: ${response.reportId}`,
        'success'
      );

      console.log('Report submitted successfully:', response);
    } catch (error: any) {
      console.error('Failed to submit report:', error);

      // Show error notification
      const errorMessage = error.message || 'Failed to submit report. Please try again.';
      showNotification(
        'Report Submission Failed',
        errorMessage,
        'error'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 p-8">
      <div className="max-w-2xl mx-auto">
        <h1 className="text-3xl font-bold text-gray-900 mb-8">Test Reports Functionality</h1>
        
        <div className="bg-white rounded-lg shadow p-6">
          <h2 className="text-xl font-semibold text-gray-800 mb-4">Test Report Submission</h2>
          <p className="text-gray-600 mb-6">
            Click the button below to test the report submission functionality and verify that notifications work correctly.
          </p>
          
          <button
            onClick={handleTestSubmit}
            disabled={isSubmitting}
            className="px-6 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed flex items-center space-x-2"
          >
            {isSubmitting ? (
              <>
                <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                <span>Submitting...</span>
              </>
            ) : (
              <span>Submit Test Report</span>
            )}
          </button>
        </div>

        {/* Instructions */}
        <div className="mt-8 bg-blue-50 rounded-lg p-6">
          <h3 className="text-lg font-semibold text-blue-900 mb-3">What this test does:</h3>
          <ul className="list-disc list-inside text-blue-800 space-y-2">
            <li>Submits a test report to the backend API</li>
            <li>Displays a success notification with the report ID if successful</li>
            <li>Displays an error notification if the submission fails</li>
            <li>Tests the complete flow from frontend to backend and back</li>
          </ul>
        </div>
      </div>

      {/* Notifications */}
      <NotificationSystem
        notifications={notifications}
        onRemoveNotification={removeNotification}
      />
    </div>
  );
}

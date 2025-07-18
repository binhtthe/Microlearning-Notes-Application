'use client';

import React, { useEffect, useState, useCallback, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { Pause, Play, X, Clock, BookOpen, ArrowRight } from 'lucide-react';

interface PauseSessionNotificationProps {
  sessionId: string;
  atomTitle: string;
  currentLevel: number;
  onClose: () => void;
  onResume: () => void;
  isVisible: boolean;
  autoHideDuration?: number; // in milliseconds
}

export default function PauseSessionNotification({
  sessionId,
  atomTitle,
  currentLevel,
  onClose,
  onResume,
  isVisible,
  autoHideDuration = 15000 // 15 seconds default
}: PauseSessionNotificationProps) {
  const [show, setShow] = useState(isVisible); // Initialize with isVisible to prevent flicker
  const [timeLeft, setTimeLeft] = useState(Math.floor(autoHideDuration / 1000));
  const router = useRouter();
  const timerRef = useRef<NodeJS.Timeout | null>(null);

  // Memoize handlers to prevent recreation on every render
  const handleAutoClose = useCallback(() => {
    setShow(false);
    setTimeout(() => {
      onClose();
    }, 300); // Wait for animation
  }, [onClose]);

  const handleManualClose = useCallback(() => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    setShow(false);
    setTimeout(() => {
      onClose();
    }, 300);
  }, [onClose]);

  const handleResumeSession = useCallback(() => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    setShow(false);
    onResume();
    // Navigate back to the unified session
    router.push(`/reviews/unified/sessions?sessionId=${sessionId}`);
  }, [onResume, router, sessionId]);

  // Handle visibility changes and timer
  useEffect(() => {
    if (isVisible) {
      // Show immediately and start timer
      setShow(true);
      setTimeLeft(Math.floor(autoHideDuration / 1000));

      // Clear any existing timer
      if (timerRef.current) {
        clearInterval(timerRef.current);
      }

      // Start countdown timer
      timerRef.current = setInterval(() => {
        setTimeLeft(prev => {
          if (prev <= 1) {
            if (timerRef.current) {
              clearInterval(timerRef.current);
              timerRef.current = null;
            }
            handleAutoClose();
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    } else {
      // Hide when not visible
      setShow(false);
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
    }

    // Cleanup on unmount or visibility change
    return () => {
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
    };
  }, [isVisible, autoHideDuration, handleAutoClose]);



  const getLevelInfo = (level: number) => {
    switch (level) {
      case 1:
        return { name: 'Recognition', color: 'blue', description: 'Basic understanding and recall' };
      case 2:
        return { name: 'Expression', color: 'purple', description: 'Explain concepts in your own words' };
      case 3:
        return { name: 'Application', color: 'pink', description: 'Apply knowledge to real scenarios' };
      default:
        return { name: 'Review', color: 'gray', description: 'Learning session' };
    }
  };

  if (!isVisible) return null;

  const levelInfo = getLevelInfo(currentLevel);

  return (
    <div className={`fixed top-4 right-4 z-50 transition-all duration-300 ${
      show ? 'translate-x-0 opacity-100' : 'translate-x-full opacity-0'
    }`}>
      <div className="bg-white border-2 border-amber-200 rounded-xl shadow-xl p-6 max-w-sm">
        {/* Header */}
        <div className="flex items-start space-x-3 mb-4">
          <div className="p-2 rounded-lg bg-amber-100">
            <Pause className="w-6 h-6 text-amber-600" />
          </div>
          <div className="flex-1">
            <h3 className="font-bold text-gray-900 text-sm">
              🎯 Session Paused
            </h3>
            <p className="text-xs text-amber-600 font-medium">
              Ready to continue when you are!
            </p>
          </div>
          <button
            onClick={handleManualClose}
            className="text-gray-400 hover:text-gray-600 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Session Info */}
        <div className="bg-amber-50 border border-amber-200 rounded-lg p-3 mb-4">
          <div className="flex items-center space-x-2 mb-2">
            <BookOpen className="w-4 h-4 text-amber-600" />
            <span className="text-sm font-medium text-amber-800">
              &quot;{atomTitle}&quot;
            </span>
          </div>
          <div className="flex items-center space-x-2">
            <div className={`w-2 h-2 rounded-full bg-${levelInfo.color}-500`}></div>
            <span className="text-xs text-amber-700">
              Level {currentLevel}: {levelInfo.name}
            </span>
          </div>
        </div>

        {/* Message */}
        <p className="text-sm text-gray-700 mb-4">
          Your learning session was paused successfully. You can resume anytime to continue building your knowledge!
        </p>

        {/* Action Buttons */}
        <div className="space-y-2">
          <button
            onClick={handleResumeSession}
            className="w-full px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors flex items-center justify-center space-x-2"
          >
            <Play className="w-4 h-4" />
            <span>Resume Session</span>
            <ArrowRight className="w-3 h-3" />
          </button>
          
          <button
            onClick={handleManualClose}
            className="w-full px-4 py-2 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 transition-colors text-sm"
          >
            Continue Browsing
          </button>
        </div>

        {/* Auto-hide countdown */}
        <div className="mt-4 flex items-center justify-between text-xs text-gray-500">
          <div className="flex items-center space-x-1">
            <Clock className="w-3 h-3" />
            <span>Auto-hide in {timeLeft}s</span>
          </div>
          <div className="text-xs text-gray-400">
            Session ID: {sessionId.slice(-8)}
          </div>
        </div>

        {/* Progress bar for auto-hide */}
        <div className="mt-2 w-full bg-gray-200 rounded-full h-1">
          <div 
            className="bg-amber-500 h-1 rounded-full transition-all duration-1000 ease-linear"
            style={{ 
              width: `${(timeLeft / (autoHideDuration / 1000)) * 100}%` 
            }}
          />
        </div>
      </div>
    </div>
  );
}

// Hook for managing pause session notifications
export function usePauseSessionNotification() {
  const [notification, setNotification] = useState<{
    sessionId: string;
    atomTitle: string;
    currentLevel: number;
  } | null>(null);

  const showNotification = useCallback((sessionId: string, atomTitle: string, currentLevel: number) => {
    console.log('🎯 Showing pause notification for session:', sessionId);
    setNotification({ sessionId, atomTitle, currentLevel });
  }, []);

  const hideNotification = useCallback(() => {
    console.log('🎯 Hiding pause notification');
    setNotification(null);
  }, []);

  const resumeSession = useCallback(() => {
    console.log('🎯 Resume session called');
    // This will be handled by the component's navigation
  }, []);

  // Create a stable component that doesn't change on every render
  const NotificationContainer = () => {
    if (!notification) return null;

    return (
      <PauseSessionNotification
        sessionId={notification.sessionId}
        atomTitle={notification.atomTitle}
        currentLevel={notification.currentLevel}
        onClose={hideNotification}
        onResume={resumeSession}
        isVisible={true}
        autoHideDuration={15000}
      />
    );
  };

  return {
    showNotification,
    hideNotification,
    NotificationContainer,
    hasNotification: !!notification
  };
}

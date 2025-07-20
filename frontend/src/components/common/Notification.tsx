'use client';

import { useEffect, useState } from 'react';
import { X } from 'lucide-react';

interface NotificationProps {
  title: string;
  message: string;
  type?: 'success' | 'error' | 'warning' | 'info';
  onClose: () => void;
  duration?: number;
}

export default function Notification({
  title,
  message,
  type = 'success',
  onClose,
  duration = 3000
}: NotificationProps) {
  const [progressWidth, setProgressWidth] = useState('100%');

  useEffect(() => {
    // Start countdown animation
    setTimeout(() => {
      setProgressWidth('0%');
    }, 50); // delay 50ms để đảm bảo render DOM trước khi animate

    // Auto close after duration
    const timer = setTimeout(() => {
      onClose();
    }, duration);

    return () => {
      clearTimeout(timer);
    };
  }, [duration, onClose]);

  const typeStyles = {
    success: 'bg-white border border-green-200 text-black',
    error: 'bg-white border border-red-200 text-black',
    warning: 'bg-white border border-yellow-200 text-black',
    info: 'bg-white border border-blue-200 text-black'
  };

  const typeIconBg = {
    success: 'bg-green-100',
    error: 'bg-red-100',
    warning: 'bg-yellow-100',
    info: 'bg-blue-100'
  };

  const typeIcons = {
    success: (
      <span className={`inline-flex items-center justify-center w-8 h-8 rounded-full ${typeIconBg.success}`}>
        <svg className="w-5 h-5 text-green-500" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" /></svg>
      </span>
    ),
    error: (
      <span className={`inline-flex items-center justify-center w-8 h-8 rounded-full ${typeIconBg.error}`}>
        <svg className="w-5 h-5 text-red-500" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><circle cx="12" cy="12" r="10" /><path strokeLinecap="round" strokeLinejoin="round" d="M15 9l-6 6m0-6l6 6" /></svg>
      </span>
    ),
    warning: (
      <span className={`inline-flex items-center justify-center w-8 h-8 rounded-full ${typeIconBg.warning}`}>
        <svg className="w-5 h-5 text-yellow-500" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M12 8v4m0 4h.01" /><circle cx="12" cy="12" r="10" /></svg>
      </span>
    ),
    info: (
      <span className={`inline-flex items-center justify-center w-8 h-8 rounded-full ${typeIconBg.info}`}>
        <svg className="w-5 h-5 text-blue-500" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M13 16h-1v-4h-1m1-4h.01" /><circle cx="12" cy="12" r="10" /></svg>
      </span>
    )
  };

  const progressBarColor = {
    success: 'bg-green-500',
    error: 'bg-red-500',
    warning: 'bg-yellow-400',
    info: 'bg-blue-500'
  };

  return (
    <div className={`fixed top-6 right-6 px-6 py-4 rounded-xl shadow-lg flex flex-col w-96 z-50 transition-all ${typeStyles[type]}`}>
      <div className="flex justify-between items-start">
        <div className="flex items-center font-semibold text-base">
          {typeIcons[type]}
          <span className="ml-3">{title}</span>
        </div>
        <button onClick={onClose} className="ml-2">
          <X className="w-5 h-5 text-gray-400" />
        </button>
      </div>
      <div className="mt-2 text-sm text-black">{message}</div>
      {/* Progress bar */}
      <div className="mt-4 h-1 bg-gray-200 rounded">
        <div
          className={`h-full rounded transition-all duration-1000 ${progressBarColor[type]}`}
          style={{
            width: progressWidth,
            transition: `width ${duration}ms linear`
          }}
        ></div>
      </div>
    </div>
  );
}
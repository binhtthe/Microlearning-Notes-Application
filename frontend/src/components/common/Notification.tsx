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
    const timeout = setTimeout(() => {
      setProgressWidth('0%');
    }, 50); // delay 50ms để đảm bảo render DOM trước khi animate

    // Auto close after duration
    const timer = setTimeout(() => {
      onClose();
    }, duration);

    return () => {
      clearTimeout(timer);
      clearTimeout(timeout);
    };
  }, [duration, onClose]);

  const typeStyles = {
    success: 'bg-white border-2 border-blue-500 text-black',
    error: 'bg-white border-2 border-blue-500 text-black',
    warning: 'bg-white border-2 border-blue-500 text-black',
    info: 'bg-white border-2 border-blue-500 text-black'
  };

  return (
    <div className={`fixed top-6 right-6 px-6 py-4 rounded-xl shadow-lg flex flex-col w-96 z-50 transition-all ${typeStyles[type]}`}>
      <div className="flex justify-between items-start">
        <div className="font-semibold text-lg">{title}</div>
        <button onClick={onClose}>
          <X className="w-5 h-5" />
        </button>
      </div>
      <div className="mt-2 text-sm">{message}</div>

      {/* Progress bar */}
      <div className="mt-4 h-1 bg-gray-300 rounded">
        <div
          className="h-full bg-blue-500 rounded transition-all duration-1000"
          style={{
            width: progressWidth,
            transition: `width ${duration}ms linear`
          }}
        ></div>
      </div>
    </div>
  );
}

import { useState, useCallback } from 'react';
import { ToastType } from '@/src/components/shared/Toast';

interface ToastState {
  visible: boolean;
  message: string;
  type: ToastType;
}

interface ToastOptions {
  duration?: number;
  type?: ToastType;
}

export const useToast = () => {
  const [toast, setToast] = useState<ToastState>({
    visible: false,
    message: '',
    type: 'success',
  });

  const hideToast = useCallback(() => {
    setToast(prev => ({ ...prev, visible: false }));
  }, []);

  const showToast = useCallback((message: string, options?: ToastOptions) => {
    setToast({
      visible: true,
      message,
      type: options?.type || 'success',
    });
  }, []);

  // Convenience methods for different toast types
  const success = useCallback((message: string, options?: Omit<ToastOptions, 'type'>) => {
    showToast(message, { ...options, type: 'success' });
  }, [showToast]);

  const error = useCallback((message: string, options?: Omit<ToastOptions, 'type'>) => {
    showToast(message, { ...options, type: 'error' });
  }, [showToast]);

  const warning = useCallback((message: string, options?: Omit<ToastOptions, 'type'>) => {
    showToast(message, { ...options, type: 'warning' });
  }, [showToast]);

  const info = useCallback((message: string, options?: Omit<ToastOptions, 'type'>) => {
    showToast(message, { ...options, type: 'info' });
  }, [showToast]);

  return {
    toast,
    showToast,
    hideToast,
    success,
    error,
    warning,
    info,
  };
}; 
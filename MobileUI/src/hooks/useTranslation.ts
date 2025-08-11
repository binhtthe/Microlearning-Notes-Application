// hooks/useTranslation.ts

import { useLanguage } from '../contexts/LanguageContext';
import type { Language, UseTranslationReturn } from '../types/language';

// Custom hook để sử dụng translation dễ dàng hơn
export const useTranslation = (): UseTranslationReturn => {
  const { t, language, setLanguage, isLoading } = useLanguage();

  return {
    t,
    language,
    setLanguage,
    isLoading,
  };
};

// Hook với các function bổ sung (optional)
export const useTranslationExtended = () => {
  const { t, language, setLanguage, isLoading } = useLanguage();

  // Function để translate với fallback
  const translateWithFallback = (key: string, fallback?: string): string => {
    const translation = t(key);
    // Nếu translation trả về key (nghĩa là không tìm thấy), dùng fallback
    if (translation === key && fallback) {
      return fallback;
    }
    return translation;
  };

  // Function để check xem có translation cho key không
  const hasTranslation = (key: string): boolean => {
    const translation = t(key);
    return translation !== key;
  };

  // Function để translate với parameters (nếu cần)
  const translateWithParams = (key: string, params: Record<string, string | number>): string => {
    return t(key, params);
  };

  return {
    t,
    language,
    setLanguage,
    isLoading,
    translateWithFallback,
    hasTranslation,
    translateWithParams,
  };
};
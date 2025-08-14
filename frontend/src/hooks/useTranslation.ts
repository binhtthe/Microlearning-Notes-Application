// hooks/useTranslation.ts

import { useLanguage } from "../contexts/LanguageContext";
import type { Language } from "../types/language";

// Interface cho hook return value
interface UseTranslationReturn {
  t: (key: string) => string;
  language: Language;
  setLanguage: (lang: Language) => void;
  isLoading: boolean;
  isHydrated: boolean; // 👈 THÊM dòng này
}

// Custom hook để sử dụng translation dễ dàng hơn
export const useTranslation = (): UseTranslationReturn => {
  const { t, language, setLanguage, isLoading, isHydrated } = useLanguage();

  return {
    t,
    language,
    setLanguage,
    isLoading,
    isHydrated, // 👈 THÊM dòng này
  };
};

// Hook với các function bổ sung (optional)
export const useTranslationExtended = () => {
  const { t, language, setLanguage, isLoading, isHydrated } = useLanguage();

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
  // Function để check xem có translation cho key không
  const hasTranslation = (key: string): boolean => {
    if (!isHydrated) return false; // Không check nếu chưa hydrated
    const translation = t(key);
    return translation !== key;
  };

  // Function để translate với parameters (nếu cần)
  const translateWithParams = (
    key: string,
    params: Record<string, string | number>
  ): string => {
    let translation = t(key);

    // Replace {{param}} với value tương ứng
    Object.entries(params).forEach(([paramKey, value]) => {
      translation = translation.replace(`{{${paramKey}}}`, String(value));
    });

    return translation;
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

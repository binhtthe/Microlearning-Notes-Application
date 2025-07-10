// contexts/LanguageContext.tsx
'use client';

import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { Language } from '../types/language';
import { translations, getDefaultLanguage } from '../locales';

// Interface cho Context
interface LanguageContextType {
  language: Language;
  setLanguage: (lang: Language) => void;
  t: (key: string) => string;
  isLoading: boolean;
}

// Tạo Context
const LanguageContext = createContext<LanguageContextType | undefined>(undefined);

// Props cho Provider
interface LanguageProviderProps {
  children: ReactNode;
}

// Language Provider Component
export const LanguageProvider: React.FC<LanguageProviderProps> = ({ children }) => {
  const [language, setLanguageState] = useState<Language>('en');
  const [isLoading, setIsLoading] = useState(true);

  // Load ngôn ngữ từ localStorage khi component mount
  useEffect(() => {
    try {
      const savedLanguage = localStorage.getItem('language') as Language;
      if (savedLanguage && translations[savedLanguage]) {
        setLanguageState(savedLanguage);
      } else {
        // Nếu chưa có trong localStorage, dùng ngôn ngữ mặc định
        const defaultLang = getDefaultLanguage();
        setLanguageState(defaultLang);
      }
    } catch (error) {
      console.error('Error loading language from localStorage:', error);
      setLanguageState('en');
    } finally {
      setIsLoading(false);
    }
  }, []);

  // Function để thay đổi ngôn ngữ
  const setLanguage = (lang: Language) => {
    setLanguageState(lang);
    try {
      localStorage.setItem('language', lang);
    } catch (error) {
      console.error('Error saving language to localStorage:', error);
    }
  };

  // Function để translate text
  const t = (key: string): string => {
    const translation = translations[language]?.[key];
    if (!translation) {
      console.warn(`Translation missing for key: "${key}" in language: "${language}"`);
      return key; // Trả về key nếu không tìm thấy translation
    }
    return translation;
  };

  // Value được cung cấp cho các component con
  const value: LanguageContextType = {
    language,
    setLanguage,
    t,
    isLoading,
  };

  return (
    <LanguageContext.Provider value={value}>
      {children}
    </LanguageContext.Provider>
  );
};

// Hook để sử dụng Language Context
export const useLanguage = (): LanguageContextType => {
  const context = useContext(LanguageContext);
  if (!context) {
    throw new Error('useLanguage must be used within a LanguageProvider');
  }
  return context;
};
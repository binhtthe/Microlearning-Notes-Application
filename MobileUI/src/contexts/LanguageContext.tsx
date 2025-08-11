// contexts/LanguageContext.tsx

import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Language, LanguageContextType } from '../types/language';
import { translations, getDefaultLanguage } from '../locales';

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

  // Load ngôn ngữ từ AsyncStorage khi component mount
  useEffect(() => {
    loadLanguageFromStorage();
  }, []);

  const loadLanguageFromStorage = async () => {
    try {
      const savedLanguage = await AsyncStorage.getItem('language') as Language;
      if (savedLanguage && translations[savedLanguage]) {
        setLanguageState(savedLanguage);
      } else {
        // Nếu chưa có trong AsyncStorage, dùng ngôn ngữ mặc định
        const defaultLang = getDefaultLanguage();
        setLanguageState(defaultLang);
      }
    } catch (error) {
      console.error('Error loading language from AsyncStorage:', error);
      setLanguageState('en');
    } finally {
      setIsLoading(false);
    }
  };

  // Function để thay đổi ngôn ngữ
  const setLanguage = async (lang: Language) => {
    setLanguageState(lang);
    try {
      await AsyncStorage.setItem('language', lang);
    } catch (error) {
      console.error('Error saving language to AsyncStorage:', error);
    }
  };

  // Function để translate text với parameter support
  const t = (key: string, params?: Record<string, string | number>): string => {
    let translation = translations[language]?.[key];
    if (!translation) {
      console.warn(`Translation missing for key: "${key}" in language: "${language}"`);
      return key; // Trả về key nếu không tìm thấy translation
    }

    // Replace parameters if provided
    if (params) {
      Object.entries(params).forEach(([paramKey, value]) => {
        translation = translation.replace(`{{${paramKey}}}`, String(value));
      });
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
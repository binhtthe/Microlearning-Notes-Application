// locales/index.ts

import { en } from './en';
import { vi } from './vi';
import type { Language, Translations, LanguageInfo } from '../types/language';
import * as Localization from 'expo-localization';

// Object chứa tất cả translations
export const translations: Record<Language, Translations> = {
  en,
  vi,
};

// Danh sách các ngôn ngữ để hiển thị trong dropdown
export const languages: LanguageInfo[] = [
  { code: 'en', name: 'English', nativeName: 'English', flag: '🇺🇸' },
  { code: 'vi', name: 'Vietnamese', nativeName: 'Tiếng Việt', flag: '🇻🇳' },
];

// Function để lấy ngôn ngữ mặc định
export const getDefaultLanguage = (): Language => {
  try {
    // Get device locale
    const deviceLocale = Localization.locale.toLowerCase();

    // Check if device locale matches supported languages
    if (deviceLocale.startsWith('vi')) return 'vi';

    // Default to English
    return 'en';
  } catch (error) {
    console.warn('Error detecting device language:', error);
    return 'en'; // Fallback to English
  }
};
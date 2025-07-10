// locales/index.ts

import { en } from './en';
import { vi } from './vi';
import type { Language, Translations, LanguageInfo } from '../types/language';

// Object chứa tất cả translations
export const translations: Record<Language, Translations> = {
  en,
  vi,
  // Tạm thời dùng English cho các ngôn ngữ khác
  // Sau này có thể tạo file riêng cho từng ngôn ngữ
  ja: en,
  ko: en,
  'zh-CN': en,
  'zh-TW': en,
};

// Danh sách các ngôn ngữ để hiển thị trong dropdown
export const languages: LanguageInfo[] = [
  { code: 'en', name: 'English', nativeName: 'English' },
  { code: 'vi', name: 'Vietnamese', nativeName: 'Tiếng Việt' },
  { code: 'ja', name: 'Japanese', nativeName: '日本語' },
  { code: 'ko', name: 'Korean', nativeName: '한국어' },
  { code: 'zh-CN', name: 'Chinese (Simplified)', nativeName: '简体中文' },
  { code: 'zh-TW', name: 'Chinese (Traditional)', nativeName: '繁體中文' },
];

// Function để lấy ngôn ngữ mặc định
export const getDefaultLanguage = (): Language => {
  // Có thể detect từ browser hoặc trả về mặc định
  if (typeof window !== 'undefined') {
    const browserLang = navigator.language.toLowerCase();
    if (browserLang.startsWith('vi')) return 'vi';
    if (browserLang.startsWith('ja')) return 'ja';
    if (browserLang.startsWith('ko')) return 'ko';
    if (browserLang.startsWith('zh-cn')) return 'zh-CN';
    if (browserLang.startsWith('zh-tw')) return 'zh-TW';
  }
  return 'en'; // Mặc định là English
};
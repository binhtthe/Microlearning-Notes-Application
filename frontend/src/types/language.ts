// types/language.ts

// Định nghĩa các ngôn ngữ được hỗ trợ
export type Language = 'en' | 'vi' | 'ja' | 'ko' | 'zh-CN' | 'zh-TW';

// Interface cho các bản dịch
export interface Translations {
  [key: string]: string;
}

// Interface cho thông tin ngôn ngữ
export interface LanguageInfo {
  code: Language;
  name: string;
  nativeName: string;
}
// components/LanguageSelector.tsx
'use client';

import React from 'react';
import { useTranslation } from '../hooks/useTranslation';
import { languages } from '../locales';
import type { Language } from '../types/language';
import { Globe } from 'lucide-react';

interface LanguageSelectorProps {
  className?: string;
  showLabel?: boolean;
  variant?: 'dropdown' | 'inline';
  // Props for manual mode
  value?: Language;
  onChange?: (language: Language) => void;
  preventAutoChange?: boolean;
  // New disabled prop
  disabled?: boolean;
}

const LanguageSelector: React.FC<LanguageSelectorProps> = ({
  className = '',
  showLabel = true,
  variant = 'dropdown',
  value,
  onChange,
  preventAutoChange = false,
  disabled = false
}) => {
  const { t, language, setLanguage } = useTranslation();

  // Use value prop if available, otherwise use language from context
  const currentLanguage = value || language;

  const handleLanguageChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    if (disabled) return; // Prevent changes when disabled
    
    const selectedLanguage = e.target.value as Language;
    
    if (preventAutoChange && onChange) {
      // Manual mode: only call callback, don't auto change
      onChange(selectedLanguage);
    } else {
      // Auto mode: change language directly (old behavior)
      setLanguage(selectedLanguage);
    }
  };

  if (variant === 'inline') {
    return (
      <div className={`flex items-center space-x-2 ${className} ${disabled ? 'opacity-50 cursor-not-allowed' : ''}`}>
        <Globe className="w-4 h-4 text-[var(--muted)]" />
        <select
          value={currentLanguage}
          onChange={handleLanguageChange}
          disabled={disabled}
          className={`bg-transparent border-none text-sm text-[var(--foreground)] focus:outline-none ${
            disabled ? 'cursor-not-allowed' : 'cursor-pointer'
          }`}
        >
          {languages.map((lang) => (
            <option key={lang.code} value={lang.code}>
              {lang.nativeName}
            </option>
          ))}
        </select>
      </div>
    );
  }

  return (
    <div className={`space-y-2 ${className}`}>
      {showLabel && (
        <label className={`block text-sm font-medium text-[var(--foreground)] ${
          disabled ? 'opacity-50' : ''
        }`}>
          {t('language.display')}
        </label>
      )}
      <div className="relative">
        <select
          value={currentLanguage}
          onChange={handleLanguageChange}
          disabled={disabled}
          className={`w-full px-3 py-2 bg-[var(--card)] border border-[var(--border)] rounded-lg focus:ring-2 focus:ring-[var(--primary)] focus:border-transparent text-[var(--foreground)] appearance-none ${
            disabled 
              ? 'cursor-not-allowed opacity-50' 
              : 'cursor-pointer hover:border-[var(--primary)]/50'
          }`}
        >
          {languages.map((lang) => (
            <option key={lang.code} value={lang.code}>
              {lang.nativeName}
            </option>
          ))}
        </select>
        <div className={`absolute inset-y-0 right-0 flex items-center pr-3 pointer-events-none ${
          disabled ? 'opacity-50' : ''
        }`}>
          <Globe className="w-4 h-4 text-[var(--muted)]" />
        </div>
      </div>
    </div>
  );
};

export default LanguageSelector;
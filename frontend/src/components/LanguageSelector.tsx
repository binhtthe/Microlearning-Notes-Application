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
}

const LanguageSelector: React.FC<LanguageSelectorProps> = ({
  className = '',
  showLabel = true,
  variant = 'dropdown'
}) => {
  const { t, language, setLanguage } = useTranslation();

  const handleLanguageChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const selectedLanguage = e.target.value as Language;
    setLanguage(selectedLanguage);
  };

  const currentLanguage = languages.find(lang => lang.code === language);

  if (variant === 'inline') {
    return (
      <div className={`flex items-center space-x-2 ${className}`}>
        <Globe className="w-4 h-4 text-[var(--muted)]" />
        <select
          value={language}
          onChange={handleLanguageChange}
          className="bg-transparent border-none text-sm text-[var(--foreground)] focus:outline-none cursor-pointer"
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
        <label className="block text-sm font-medium text-[var(--foreground)]">
          {t('language.display')}
        </label>
      )}
      <div className="relative">
        <select
          value={language}
          onChange={handleLanguageChange}
          className="w-full px-3 py-2 bg-[var(--card)] border border-[var(--border)] rounded-lg focus:ring-2 focus:ring-[var(--primary)] focus:border-transparent text-[var(--foreground)] appearance-none cursor-pointer"
        >
          {languages.map((lang) => (
            <option key={lang.code} value={lang.code}>
              {lang.nativeName}
            </option>
          ))}
        </select>
        <div className="absolute inset-y-0 right-0 flex items-center pr-3 pointer-events-none">
          <Globe className="w-4 h-4 text-[var(--muted)]" />
        </div>
      </div>
      {currentLanguage && (
        <p className="text-xs text-[var(--muted)]">
          Current: {currentLanguage.name}
        </p>
      )}
    </div>
  );
};

export default LanguageSelector;
// components/settings/sections/LanguageSection.tsx
'use client';

import React from 'react';
import { useTranslation } from '../../../hooks/useTranslation';
import LanguageSelector from '../../LanguageSelector';


const LanguageSection = () => {
  const { t, language, setLanguage, isLoading } = useTranslation();

  // Handler cho nút Save
  const handleSave = () => {
    // Hiển thị thông báo thành công
    alert(t('message.saved'));
    
    // Có thể thêm logic khác ở đây như:
    // - Gọi API để lưu setting lên server
    // - Trigger refresh một số component khác
    // - Navigate về trang trước
  };

  // Handler cho nút Cancel
  const handleCancel = () => {
    // Có thể reset về ngôn ngữ trước đó hoặc navigate back
    if (typeof window !== 'undefined' && window.history.length > 1) {
      window.history.back();
    }
  };

  // Hiển thị loading state
  if (isLoading) {
    return (
      <div className="flex items-center justify-center p-8">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[var(--primary)]"></div>
        <span className="ml-3 text-[var(--muted)]">{t('message.loading')}</span>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* Header Section */}
      <div className="space-y-2">
        <h2 className="text-2xl font-bold text-[var(--foreground)]">
          {t('language.settings')}
        </h2>
        <p className="text-[var(--muted)]">
          {t('language.description')}
        </p>
      </div>

      {/* Settings Card */}
      <div className="bg-[var(--card)] p-6 rounded-xl border border-[var(--border)] shadow-sm">
        <div className="space-y-6">
          {/* Language Selector */}
          <div>
            <LanguageSelector 
              showLabel={true}
              variant="dropdown"
              className="w-full"
            />
            
            {/* Helper text */}
            
          </div>

         
         
          {/* Action Buttons */}
          <div className="flex justify-end space-x-3 pt-4 border-t border-[var(--border)]">
            <button 
              type="button"
              className="px-6 py-2 text-sm font-medium text-[var(--foreground)] bg-[var(--accent)] rounded-lg hover:bg-[var(--accent)]/80 transition-colors"
              onClick={handleCancel}
            >
              {t('button.cancel')}
            </button>
            <button 
              type="button"
              className="px-6 py-2 text-sm font-medium text-white bg-[var(--primary)] rounded-lg hover:bg-[var(--primary)]/80 transition-colors"
              onClick={handleSave}
            >
              {t('button.save')}
            </button>
          </div>
        </div>
      </div>

    

     
    </div>
  );
};

export default LanguageSection;
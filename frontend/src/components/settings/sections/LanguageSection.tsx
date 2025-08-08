// components/settings/sections/LanguageSection.tsx
'use client';

import React, { useState, useEffect } from 'react';
import { useTranslation } from '../../../hooks/useTranslation';
import { toast } from 'react-toastify';
import LanguageSelector from '../../LanguageSelector';
import type { Language } from '../../../types/language';

interface LanguageSectionProps {
  onClose?: () => void;
}

const LanguageSection: React.FC<LanguageSectionProps> = ({ onClose }) => {
  const { t, language, setLanguage } = useTranslation();
  
  // State to store temporarily selected language (not saved yet)
  const [selectedLanguage, setSelectedLanguage] = useState<Language>(language);
  const [isSaving, setIsSaving] = useState(false);
  
  // Update selectedLanguage when language changes
  useEffect(() => {
    setSelectedLanguage(language);
  }, [language]);

  // Handler for dropdown changes (only updates temporary state)
  const handleLanguageChange = (newLanguage: Language) => {
    setSelectedLanguage(newLanguage);
  };

  // Handler for Save button - only uses toast notifications
  const handleSave = async () => {
    if (selectedLanguage === language) {
      // No changes
      toast.info('No changes to save', {
        position: "top-right",
        autoClose: 2000,
        hideProgressBar: false,
        closeOnClick: true,
        pauseOnHover: true,
        draggable: true,
      });
      return;
    }

    try {
      setIsSaving(true);
      
      // Perform language change
      setLanguage(selectedLanguage);
      
      // TODO: Add API call logic if needed
      // await saveLanguageSettings(selectedLanguage);
      
      // Only use toast notification
      toast.success('Language updated successfully!', {
        position: "top-right",
        autoClose: 3000,
        hideProgressBar: false,
        closeOnClick: true,
        pauseOnHover: true,
        draggable: true,
        style: {
          background: 'var(--card)',
          color: 'var(--foreground)',
          border: '1px solid var(--border)'
        }
      });

      // Close popup after successful language update
      if (onClose) {
        setTimeout(() => {
          onClose();
        }, 1000); // Delay 1 second to show toast before closing
      }
      
    } catch (error) {
      console.error('Error saving language settings:', error);
      
      // Error toast notification
      toast.error('Error saving settings!', {
        position: "top-right",
        autoClose: 4000,
        hideProgressBar: false,
        closeOnClick: true,
        pauseOnHover: true,
        draggable: true,
        style: {
          background: 'var(--card)',
          color: 'var(--foreground)',
          border: '1px solid var(--destructive)'
        }
      });
    } finally {
      setIsSaving(false);
    }
  };

  // Handler for Cancel button - reset to current language
  // const handleCancel = () => {
  //   if (selectedLanguage !== language) {
  //     setSelectedLanguage(language); // Reset to current language
      
  //     // Cancel toast notification
  //     toast.info('Changes cancelled', {
  //       position: "top-right",
  //       autoClose: 2000,
  //       hideProgressBar: false,
  //       closeOnClick: true,
  //       pauseOnHover: true,
  //       draggable: true,
  //       style: {
  //         background: 'var(--card)',
  //         color: 'var(--foreground)',
  //         border: '1px solid var(--border)'
  //       }
  //     });
  //   }
    
  //   // Navigate back if possible
  // };

  // Check if there are any changes
  const hasChanges = selectedLanguage !== language;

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
              value={selectedLanguage}
              onChange={handleLanguageChange}
              preventAutoChange={true}
              disabled={isSaving}
            />
          </div>

          {/* Status indicator when saving */}
          {isSaving && (
            <div className="flex items-center justify-center p-2">
              <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-[var(--primary)]"></div>
              <span className="ml-2 text-sm text-[var(--muted)]">Saving...</span>
            </div>
          )}

          {/* Action Buttons */}
          <div className="flex justify-end space-x-3 pt-4 border-t border-[var(--border)]">          
            <button 
              type="button"
              className={`px-6 py-2 text-sm font-medium text-white rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed ${
                hasChanges && !isSaving
                  ? 'bg-[var(--primary)] hover:bg-[var(--primary)]/80' 
                  : 'bg-gray-400 cursor-not-allowed'
              }`}
              onClick={handleSave}
              disabled={!hasChanges || isSaving}
            >
              {isSaving ? 'Saving...' : 'Save'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default LanguageSection;
'use client';

import React, { useEffect, useState, useRef } from 'react';
import { userPreferenceService, UserPreference } from '@/services/userPreferenceService';
import { getCurrentUserId } from '@/utils/auth';

const THEME_OPTIONS = ['Light', 'Dark', 'Auto'];
const REVIEW_DIFFICULTY_OPTIONS = ['Easy', 'Medium', 'Hard'];
const REVIEW_MODE_OPTIONS = ['Spaced', 'Classic'];
const NOTIFICATION_OPTIONS = ['Daily', 'None'];
const LEARNING_STYLE_OPTIONS = ['Visual', 'Auditory', 'Reading', 'Writing', 'Kinesthetic'];

// CustomDropdown component
interface CustomDropdownProps {
  options: { value: string; label: string }[];
  value: string;
  onChange: (val: string) => void;
  disabled?: boolean;
}
function CustomDropdown({ options, value, onChange, disabled }: CustomDropdownProps) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (ref.current && event.target instanceof Node && !ref.current.contains(event.target)) {
        setOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  return (
    <div className="relative w-48" ref={ref}>
      <button
        type="button"
        className={`w-full px-4 py-2 bg-white border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-400 focus:border-transparent text-gray-800 appearance-none cursor-pointer pr-10 transition-all duration-200 shadow-sm flex justify-between items-center ${disabled ? 'opacity-60 cursor-not-allowed' : ''}`}
        onClick={() => !disabled && setOpen((o) => !o)}
        disabled={disabled}
      >
        <span>{options.find(opt => opt.value === value)?.label || value}</span>
        <svg className="w-4 h-4 text-gray-400" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" /></svg>
      </button>
      {open && (
        <div className="absolute z-10 mt-1 w-full bg-white border border-gray-200 rounded-lg shadow-lg max-h-60 overflow-auto animate-fade-in">
          {options.map((opt) => (
            <div
              key={opt.value}
              className={`cursor-pointer select-none py-2 px-4 hover:bg-purple-50 transition-colors duration-150 ${value === opt.value ? 'bg-purple-100 text-purple-700 font-semibold' : 'text-gray-900'}`}
              onClick={() => { onChange(opt.value); setOpen(false); }}
            >
              {opt.label}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

const PreferenceSection = () => {
  const [preferences, setPreferences] = useState<UserPreference | null>(null);
  const [loading, setLoading] = useState(true);
  const [updating, setUpdating] = useState(false);
  const userId = typeof window !== 'undefined' ? getCurrentUserId() : '';

  console.log('PreferenceSection mounted, userId:', userId);

  useEffect(() => {
    console.log('useEffect run, userId:', userId);
    if (!userId) return;
    userPreferenceService.getUserPreferences(userId).then((data) => {
      setPreferences(data);
      setLoading(false);
    });
  }, [userId]);

  const handleChange = async (field: keyof UserPreference, value: string | boolean) => {
    if (!preferences) return;
    setUpdating(true);
    const updated = { ...preferences, [field]: value };
    setPreferences(updated);
    try {
      await userPreferenceService.updateUserPreferences(userId, updated);
    } finally {
      setUpdating(false);
    }
  };

  if (loading || !preferences) return <div className="p-8 text-center text-gray-500">Loading...</div>;

  return (
    <div className="space-y-8">
      <div className="space-y-2">
        <h2 className="text-2xl font-bold text-gray-900">Preference Settings</h2>
        <p className="text-gray-600">Customize your application preferences</p>
      </div>
      <div className="grid gap-8">
        {/* Appearance */}
        <div className="bg-white p-6 rounded-xl border border-gray-200 shadow-sm">
          <div className="flex items-center mb-4">
            <span className="text-lg font-semibold text-gray-900">Appearance</span>
          </div>
          <div className="flex items-center justify-between py-2">
            <div>
              <span className="text-sm font-medium text-gray-700">Theme</span>
              <p className="text-xs text-gray-500">Choose your preferred theme</p>
            </div>
            <CustomDropdown
              options={THEME_OPTIONS.map(opt => ({ value: opt, label: opt }))}
              value={preferences.theme || 'Auto'}
              onChange={val => handleChange('theme', val)}
              disabled={updating}
            />
          </div>
        </div>
        {/* Review */}
        <div className="bg-white p-6 rounded-xl border border-gray-200 shadow-sm">
          <div className="flex items-center mb-4">
            <span className="text-lg font-semibold text-gray-900">Review</span>
          </div>
          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between py-2">
              <div>
                <span className="text-sm font-medium text-gray-700">Difficulty</span>
                <p className="text-xs text-gray-500">How hard should your reviews be?</p>
              </div>
              <CustomDropdown
                options={REVIEW_DIFFICULTY_OPTIONS.map(opt => ({ value: opt.toLowerCase(), label: opt }))}
                value={preferences.reviewDifficulty}
                onChange={val => handleChange('reviewDifficulty', val)}
                disabled={updating}
              />
            </div>
            <div className="flex items-center justify-between py-2">
              <div>
                <span className="text-sm font-medium text-gray-700">Mode</span>
                <p className="text-xs text-gray-500">Choose your review mode</p>
              </div>
              <CustomDropdown
                options={REVIEW_MODE_OPTIONS.map(opt => ({ value: opt.toLowerCase(), label: opt }))}
                value={preferences.reviewMode}
                onChange={val => handleChange('reviewMode', val)}
                disabled={updating}
              />
            </div>
          </div>
        </div>
        {/* Notifications */}
        <div className="bg-white p-6 rounded-xl border border-gray-200 shadow-sm">
          <div className="flex items-center mb-4">
            <span className="text-lg font-semibold text-gray-900">Notifications</span>
          </div>
          <div className="flex items-center justify-between py-2">
            <div>
              <span className="text-sm font-medium text-gray-700">Notification</span>
              <p className="text-xs text-gray-500">How often to notify you</p>
            </div>
            <CustomDropdown
              options={NOTIFICATION_OPTIONS.map(opt => ({ value: opt.toLowerCase(), label: opt }))}
              value={preferences.notificationSettings}
              onChange={val => handleChange('notificationSettings', val)}
              disabled={updating}
            />
          </div>
        </div>
        {/* Learning Style */}
        <div className="bg-white p-6 rounded-xl border border-gray-200 shadow-sm">
          <div className="flex items-center mb-4">
            <span className="text-lg font-semibold text-gray-900">Learning Style</span>
          </div>
          <div className="flex items-center justify-between py-2">
            <div>
              <span className="text-sm font-medium text-gray-700">Style</span>
              <p className="text-xs text-gray-500">Your preferred learning style</p>
            </div>
            <CustomDropdown
              options={LEARNING_STYLE_OPTIONS.map(opt => ({ value: opt.toLowerCase(), label: opt }))}
              value={preferences.learningStyle}
              onChange={val => handleChange('learningStyle', val)}
              disabled={updating}
            />
          </div>
        </div>
        {/* Auto-save */}
        <div className="bg-white p-6 rounded-xl border border-gray-200 shadow-sm">
          <div className="flex items-center mb-4">
            <span className="text-lg font-semibold text-gray-900">Auto-save</span>
          </div>
          <div className="flex items-center justify-between py-2">
            <div>
              <span className="text-sm font-medium text-gray-700">Auto-save</span>
              <p className="text-xs text-gray-500">Automatically save changes</p>
            </div>
            <div className="flex items-center gap-4">
              <button
                type="button"
                aria-label="Toggle Auto-save"
                className={`relative inline-flex h-10 w-20 items-center rounded-full transition-colors duration-300 focus:outline-none border-2 border-white shadow-md ${preferences.autoExtractAtoms ? 'bg-purple-600' : 'bg-gray-300'}`}
                onClick={() => handleChange('autoExtractAtoms', !preferences.autoExtractAtoms)}
                disabled={updating}
              >
                <span
                  className={`inline-block h-9 w-9 transform rounded-full bg-white shadow-lg ring-1 ring-purple-200 transition-transform duration-300 ${preferences.autoExtractAtoms ? 'translate-x-10' : 'translate-x-1'}`}
                />
                <span
                  className={`absolute left-2 text-sm font-bold transition-colors duration-200 ${preferences.autoExtractAtoms ? 'text-white' : 'text-gray-400'}`}
                  style={{ letterSpacing: '0.05em' }}
                >OFF</span>
                <span
                  className={`absolute right-2 text-sm font-bold transition-colors duration-200 ${preferences.autoExtractAtoms ? 'text-white' : 'text-gray-400'}`}
                  style={{ letterSpacing: '0.05em' }}
                >ON</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default PreferenceSection;

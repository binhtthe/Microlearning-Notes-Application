// components/settings/SettingsPopup.tsx
'use client';

import { X } from 'lucide-react';
import SettingsPage from './SettingsPage';

interface SettingsPopupProps {
  isOpen: boolean;
  onClose: () => void;
}

const SettingsPopup: React.FC<SettingsPopupProps> = ({ isOpen, onClose }) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[100] bg-black/40 flex items-center justify-center">
      <div className="relative w-[90vw] max-w-[1280px] max-h-[90vh] bg-white rounded-2xl shadow-2xl overflow-hidden">
        <button
          className="absolute top-4 right-4 text-gray-600 hover:text-black z-10"
          onClick={onClose}
        >
          <X className="w-6 h-6" />
        </button>
        <div className="overflow-y-auto h-full">
          <SettingsPage />
        </div>
      </div>
    </div>
  );
};

export default SettingsPopup;

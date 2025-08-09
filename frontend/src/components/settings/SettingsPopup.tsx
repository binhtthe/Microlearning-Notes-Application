// components/settings/SettingsPopup.tsx
'use client';

import SettingsPage from './SettingsPage';
import React from 'react';

interface SettingsPopupProps {
  isOpen: boolean;
  onClose: () => void;
}

const SettingsPopup: React.FC<SettingsPopupProps> = ({ isOpen, onClose }) => {
  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-[100] bg-black/40 flex items-center justify-center"
      onClick={onClose}
    >
      <div
        className="relative w-[90vw] max-w-[1280px] max-h-[90vh] bg-white rounded-2xl shadow-2xl overflow-hidden flex flex-col"
        onClick={e => e.stopPropagation()}
      >
        {/* Header đã bị xóa hoàn toàn, chỉ giữ lại nội dung bên dưới */}
        <div className="flex-1 h-full overflow-auto" style={{ maxHeight: '90vh' }}>
          <SettingsPage onClose={onClose} />
        </div>
      </div>
    </div>
  );
};

export default SettingsPopup;
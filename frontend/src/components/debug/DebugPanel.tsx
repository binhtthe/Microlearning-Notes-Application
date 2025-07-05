"use client";

import { useState } from 'react';

interface DebugPanelProps {
  title: string;
  data: any;
  isVisible?: boolean;
}

export function DebugPanel({ title, data, isVisible = false }: DebugPanelProps) {
  const [isOpen, setIsOpen] = useState(isVisible);

  if (!isOpen) {
    return (
      <button
        onClick={() => setIsOpen(true)}
        className="fixed bottom-4 right-4 bg-red-500 text-white px-4 py-2 rounded-lg z-50"
      >
        Debug: {title}
      </button>
    );
  }

  return (
    <div className="fixed bottom-4 right-4 bg-black text-green-400 p-4 rounded-lg z-50 max-w-md max-h-96 overflow-auto">
      <div className="flex justify-between items-center mb-2">
        <h3 className="font-bold">{title}</h3>
        <button
          onClick={() => setIsOpen(false)}
          className="text-white hover:text-red-400"
        >
          ✕
        </button>
      </div>
      <pre className="text-xs whitespace-pre-wrap">
        {JSON.stringify(data, null, 2)}
      </pre>
    </div>
  );
} 
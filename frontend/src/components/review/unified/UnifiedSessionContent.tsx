'use client';

import React from 'react';
import { Brain, Target, Layers } from 'lucide-react';

export function UnifiedSessionContent() {
  return (
    <div className="min-h-screen bg-[var(--background-secondary)] flex items-center justify-center">
      <div className="text-center max-w-md mx-auto p-6">
        <div className="w-16 h-16 bg-blue-100 rounded-full flex items-center justify-center mx-auto mb-6">
          <Brain className="w-8 h-8 text-blue-600" />
        </div>
        <h3 className="text-lg font-semibold text-[var(--foreground)] mb-2">
          Unified Session Coming Soon
        </h3>
        <p className="text-[var(--foreground-secondary)] mb-6">
          The unified session system for mixed-level review is being implemented. 
          For now, please use the individual level review sessions.
        </p>
        <div className="space-y-3">
          <button
            onClick={() => window.location.href = '/review'}
            className="w-full px-6 py-3 bg-[var(--primary)] text-white rounded-lg hover:bg-[var(--primary)]/90 transition-colors"
          >
            Back to Review
          </button>
          <div className="text-sm text-[var(--foreground-secondary)]">
            <p className="mb-2">Current implementation supports:</p>
            <div className="flex justify-center space-x-4">
              <div className="flex items-center space-x-1">
                <Brain className="w-4 h-4 text-blue-600" />
                <span>Level 1</span>
              </div>
              <div className="flex items-center space-x-1">
                <Target className="w-4 h-4 text-green-600" />
                <span>Level 2</span>
              </div>
              <div className="flex items-center space-x-1">
                <Layers className="w-4 h-4 text-purple-600" />
                <span>Level 3 (Coming)</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

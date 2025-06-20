"use client";

import { Suspense } from 'react';
import { Brain } from 'lucide-react';
import { Level1SessionContent } from '@/components/review/level1/Level1SessionContent';

function Level1SessionPageContent() {
  return <Level1SessionContent />;
}

export default function Level1SessionPage() {
  return (
    <Suspense fallback={
      <div className="h-screen bg-[var(--background)] flex items-center justify-center">
        <div className="text-center">
          <div className="relative mx-auto w-16 h-16 mb-4">
            <div className="absolute inset-0 bg-gradient-to-r from-purple-400 via-pink-500 to-purple-600 rounded-full animate-spin opacity-20"></div>
            <div className="absolute inset-1 bg-[var(--card)] rounded-full flex items-center justify-center shadow-lg">
              <Brain className="w-8 h-8 text-[var(--primary)] animate-pulse" />
            </div>
          </div>
          <p className="text-[var(--foreground-secondary)]">Loading Level 1 session...</p>
        </div>
      </div>
    }>
      <Level1SessionPageContent />
    </Suspense>
  );
}
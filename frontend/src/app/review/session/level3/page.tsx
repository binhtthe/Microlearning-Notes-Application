"use client";

import { Suspense } from 'react';
import { Trophy } from 'lucide-react';
import { Level3SessionContent } from '@/components/review/level3/Level3SessionContent';

function Level3SessionPageContent() {
  return <Level3SessionContent />;
}

export default function Level3SessionPage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen bg-[var(--background-secondary)] flex items-center justify-center">
        <div className="text-center">
          <div className="w-16 h-16 bg-gradient-to-r from-pink-500 to-purple-500 rounded-full flex items-center justify-center mx-auto mb-6 animate-pulse">
            <Trophy className="w-8 h-8 text-white" />
          </div>
          <p className="text-[var(--foreground-secondary)] font-medium">Loading Level 3 session...</p>
        </div>
      </div>
    }>
      <Level3SessionPageContent />
    </Suspense>
  );
}

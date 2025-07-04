"use client";

import { Suspense } from 'react';
import { Brain } from 'lucide-react';
import { UnifiedSessionContent } from '@/components/review/unified/UnifiedSessionContent';

function UnifiedSessionPageContent() {
  return <UnifiedSessionContent />;
}

export default function UnifiedSessionPage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen bg-[var(--background-secondary)] flex items-center justify-center">
        <div className="text-center">
          <div className="w-16 h-16 bg-[var(--primary-light)] rounded-full flex items-center justify-center mx-auto mb-6 animate-pulse">
            <Brain className="w-8 h-8 text-[var(--primary)]" />
          </div>
          <p className="text-[var(--foreground-secondary)] font-medium">Loading review session...</p>
        </div>
      </div>
    }>
      <UnifiedSessionPageContent />
    </Suspense>
  );
}

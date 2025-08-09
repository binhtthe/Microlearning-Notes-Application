"use client";

import { useState, useEffect } from "react";
import { authorizationService, type UserLimits } from "@/services/authorizationService";
import { Crown, AlertCircle, Info } from "lucide-react";
import { useRouter } from "next/navigation";

interface NoteLimitIndicatorProps {
  className?: string;
  showUpgradeButton?: boolean;
}

export function NoteLimitIndicator({ 
  className = "", 
  showUpgradeButton = false
}: NoteLimitIndicatorProps) {
  const [limits, setLimits] = useState<UserLimits | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();

  useEffect(() => {
    const fetchLimits = async () => {
      try {
        setLoading(true);
        setError(null);
        const userLimits = await authorizationService.getUserLimits();
        setLimits(userLimits);
      } catch (err) {
        setError("Failed to load user limits");
        console.error("Error fetching user limits:", err);
      } finally {
        setLoading(false);
      }
    };

    fetchLimits();
  }, []);

  if (loading) {
    return (
      <div className={`flex items-center gap-2 text-sm text-gray-500 ${className}`}>
        <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-gray-500"></div>
        Loading limits...
      </div>
    );
  }

  if (error || !limits) {
    return null; // Don't show anything if there's an error
  }

  // Don't show for unlimited users
  if (limits.isUnlimited) {
    return (
      <div className={`flex items-center gap-2 text-sm text-green-600 ${className}`}>
        <Crown size={16} />
        <span>Premium Plan - Unlimited Notes</span>
      </div>
    );
  }

  // Show warning when approaching limit
  const isNearLimit = limits.remainingNotes <= 2;
  const isAtLimit = limits.remainingNotes === 0;

  if (isAtLimit) {
    return (
      <div className={`flex items-center gap-2 text-sm text-red-600 ${className}`}>
        <AlertCircle size={16} />
        <span>Note limit reached ({limits.currentNoteCount}/{limits.maxNotes})</span>
        {showUpgradeButton && (
          <button
            onClick={() => router.push('/payment')}
            className="ml-2 px-2 py-1 text-xs bg-red-600 text-white rounded hover:bg-red-700 transition-colors"
          >
            Upgrade
          </button>
        )}
      </div>
    );
  }

  if (isNearLimit) {
    return (
      <div className={`flex items-center gap-2 text-sm text-orange-600 ${className}`}>
        <AlertCircle size={16} />
        <span>
          {limits.remainingNotes} note{limits.remainingNotes !== 1 ? 's' : ''} remaining 
          ({limits.currentNoteCount}/{limits.maxNotes})
        </span>
        {showUpgradeButton && (
          <button
            onClick={() => router.push('/payment')}
            className="ml-2 px-2 py-1 text-xs bg-orange-600 text-white rounded hover:bg-orange-700 transition-colors"
          >
            Upgrade
          </button>
        )}
      </div>
    );
  }

  // Normal state
  return (
    <div className={`flex items-center gap-2 text-sm text-gray-600 ${className}`}>
      <Info size={16} />
      <span>
        {limits.remainingNotes} note{limits.remainingNotes !== 1 ? 's' : ''} remaining 
        ({limits.currentNoteCount}/{limits.maxNotes})
      </span>
    </div>
  );
} 
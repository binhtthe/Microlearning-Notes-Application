"use client";

import { useRouter } from "next/navigation";
import { X, Crown, AlertCircle } from "lucide-react";
import { useEffect } from "react";

interface UserLimits {
  maxNotes: number;
  isUnlimited: boolean;
  currentNoteCount: number;
  remainingNotes: number;
  userRole: string;
  totalNotesCreated: number;
  lifetimeLimitReached: boolean;
  quotaResetAt?: string;
}

interface UpgradePopupProps {
  isOpen: boolean;
  onClose: () => void;
  limits?: UserLimits;
}

export function UpgradePopup({
  isOpen,
  onClose,
  limits,
}: UpgradePopupProps) {
  const router = useRouter();

  // Prevent body scroll when popup is open
  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "unset";
    }

    return () => {
      document.body.style.overflow = "unset";
    };
  }, [isOpen]);

  // Handle ESC key
  useEffect(() => {
    const handleEscKey = (event: KeyboardEvent) => {
      if (event.key === "Escape" && isOpen) {
        onClose();
      }
    };

    document.addEventListener("keydown", handleEscKey);
    return () => {
      document.removeEventListener("keydown", handleEscKey);
    };
  }, [isOpen, onClose]);

  const handleUpgrade = () => {
    router.push("/payment");
    onClose();
  };

  const handleBackdropClick = (e: React.MouseEvent) => {
    if (e.target === e.currentTarget) {
      onClose();
    }
  };

  // Generate dynamic messages based on limits
  const getHeaderTitle = () => {
    if (!limits) return "Note Limit Reached";
    
    if (limits.lifetimeLimitReached) {
      return "Lifetime Limit Reached";
    }
    
    return "Note Limit Reached";
  };

  const getMainMessage = () => {
    if (!limits) return "You have reached your note limit.";
    
    if (limits.lifetimeLimitReached) {
      if (limits.quotaResetAt) {
        const resetDate = new Date(limits.quotaResetAt).toLocaleDateString();
        return `You've used all ${limits.totalNotesCreated} lifetime notes since ${resetDate}.`;
      }
      return `You've used all ${limits.totalNotesCreated} lifetime notes for your ${limits.userRole} plan.`;
    }
    
    return `You've used ${limits.totalNotesCreated}/${limits.maxNotes} notes for your ${limits.userRole} plan.`;
  };

  const getDisplayNumbers = () => {
    if (!limits) return { current: 20, max: 20 };
    
    if (limits.lifetimeLimitReached) {
      return { current: limits.totalNotesCreated, max: limits.maxNotes };
    }
    
    return { current: limits.totalNotesCreated, max: limits.maxNotes };
  };

  const getFooterMessage = () => {
    if (!limits) return "You can continue using your existing notes. Upgrade anytime to create more.";
    
    if (limits.lifetimeLimitReached) {
      return "Your existing notes remain accessible. Upgrade to Premium to create unlimited new notes.";
    }
    
    return "You can continue using your existing notes. Upgrade anytime to create more.";
  };

  // Do not show popup when user has unlimited notes (Premium)
  if (!isOpen || (limits && limits.isUnlimited)) return null;

  const displayNumbers = getDisplayNumbers();

  return (
    <div
      className="fixed inset-0 bg-black/20 backdrop-blur-sm flex items-center justify-center z-50 p-4"
      onClick={handleBackdropClick}
    >
      <div
        className="bg-white rounded-xl shadow-2xl max-w-md w-full mx-4 relative animate-in zoom-in-95 duration-200 border border-gray-300"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b border-gray-200">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-red-100 rounded-full flex items-center justify-center">
              <AlertCircle className="w-5 h-5 text-red-600" />
            </div>
            <h2 className="text-lg font-semibold text-gray-900">
              {getHeaderTitle()}
            </h2>
          </div>
          <button
            onClick={onClose}
            className="p-1 hover:bg-gray-100 rounded-lg transition-colors"
          >
            <X className="w-5 h-5 text-gray-400" />
          </button>
        </div>

        {/* Content */}
        <div className="p-6">
          <div className="text-center mb-6">
            <div className="text-3xl font-bold text-red-600 mb-2">
              {displayNumbers.current}/{displayNumbers.max}
            </div>
            <p className="text-gray-600 mb-4">
              {getMainMessage()}
            </p>
            <p className="text-sm text-gray-500">
              Upgrade to Premium to create unlimited notes and unlock advanced features.
            </p>
            {limits?.quotaResetAt && (
              <p className="text-xs text-blue-600 mt-2">
                Quota was reset on {new Date(limits.quotaResetAt).toLocaleDateString()}
              </p>
            )}
          </div>

          {/* Action Buttons */}
          <div className="flex gap-3">
            <button
              onClick={onClose}
              className="flex-1 px-4 py-2 text-gray-700 bg-gray-100 hover:bg-gray-200 rounded-lg font-medium transition-colors"
            >
              Maybe Later
            </button>
            <button
              onClick={handleUpgrade}
              className="flex-1 px-4 py-2 bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-600 hover:to-purple-600 text-white rounded-lg font-medium transition-all transform hover:scale-105 flex items-center justify-center gap-2"
            >
              <Crown className="w-4 h-4" />
              Upgrade Now
            </button>
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-4 bg-gray-50 rounded-b-xl">
          <p className="text-xs text-gray-500 text-center">
            {getFooterMessage()}
          </p>
        </div>
      </div>
    </div>
  );
}
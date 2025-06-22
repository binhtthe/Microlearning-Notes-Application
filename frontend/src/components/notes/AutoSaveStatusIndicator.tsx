"use client";

import { CheckCircle, XCircle, Circle, Loader2 } from "lucide-react";
import { AutoSaveStatus } from "@/hooks/useNoteAutoSave";

interface AutoSaveStatusIndicatorProps {
  status: AutoSaveStatus;
  size?: 'small' | 'medium' | 'large';
  showText?: boolean;
  className?: string;
}

export function AutoSaveStatusIndicator({
  status,
  size = 'medium',
  showText = true,
  className = '',
}: AutoSaveStatusIndicatorProps) {
  const getIconSize = () => {
    switch (size) {
      case 'small': return 'w-3 h-3';
      case 'medium': return 'w-4 h-4';
      case 'large': return 'w-5 h-5';
      default: return 'w-4 h-4';
    }
  };

  const getTextSize = () => {
    switch (size) {
      case 'small': return 'text-xs';
      case 'medium': return 'text-sm';
      case 'large': return 'text-base';
      default: return 'text-sm';
    }
  };

  const renderStatusContent = () => {
    const iconSize = getIconSize();
    const textSize = getTextSize();

    switch (status) {
      case 'saving':
        return (
          <>
            <Loader2 className={`${iconSize} animate-spin text-blue-500`} />
            {showText && (
              <span className={`${textSize} text-blue-500 font-medium`}>
                Saving...
              </span>
            )}
          </>
        );
      
      case 'saved':
        return (
          <>
            <CheckCircle className={`${iconSize} text-green-500`} />
            {showText && (
              <span className={`${textSize} text-green-500 font-medium`}>
                Auto-saved
              </span>
            )}
          </>
        );
      
      case 'error':
        return (
          <>
            <XCircle className={`${iconSize} text-red-500`} />
            {showText && (
              <span className={`${textSize} text-red-500 font-medium`}>
                Save failed
              </span>
            )}
          </>
        );
      
      case 'unsaved':
        return (
          <>
            <Circle className={`${iconSize} text-orange-500 fill-current`} />
            {showText && (
              <span className={`${textSize} text-orange-500 font-medium`}>
                Unsaved changes
              </span>
            )}
          </>
        );
      
      case 'idle':
      default:
        return null;
    }
  };

  const content = renderStatusContent();
  
  if (!content) {
    return null;
  }

  return (
    <div className={`flex items-center gap-2 ${className}`}>
      {content}
    </div>
  );
}

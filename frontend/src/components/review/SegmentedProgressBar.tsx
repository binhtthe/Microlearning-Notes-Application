import React from 'react';

/**
 * Segmented Progress Bar for Unified Review Sessions
 *
 * Displays a progress bar divided into equal segments, where each segment represents
 * one atom in the review session. Modern, professional color coding indicates the status:
 *
 * Color Palette (WCAG AA compliant):
 * - Emerald Green (emerald-500): Completed successfully - #10b981
 * - Amber Orange (amber-500): Failed or skipped - #f59e0b
 * - Indigo Blue (indigo-500): Currently active (pulsing) - #6366f1
 * - Slate Gray (slate-300): Not yet attempted - #cbd5e1
 *
 * Progress Counter Logic:
 * - Shows current position in session (e.g., "3/8" means on atom 3 of 8 total)
 * - Updates immediately when progressing to next atom (skip, fail, or complete)
 * - Remains consistent during level transitions within the same atom
 *
 * Enhanced with subtle ring effects and smooth transitions for premium UX.
 */

interface SegmentedProgressBarProps {
  /** Total number of atoms in the session */
  totalAtoms: number;
  /** Zero-based index of the current atom */
  currentAtomIndex: number;
  /** Current atom data including completion status */
  currentAtom?: {
    atomId?: string;
    isCompleted: boolean;
    completionStatus: string; // 'completed', 'failed', etc.
  } | null;
  /** Complete list of all atoms in the session with their actual status */
  allAtoms?: Array<{
    atomId: string;
    isCompleted: boolean;
    completionStatus: string;
    level1Passed?: boolean;
    level2Passed?: boolean;
    level3Passed?: boolean;
    finalScore?: number;
    maxLevelReached?: number;
  }>;
  /** Size variant of the progress bar */
  size?: 'sm' | 'md' | 'lg';
  /** Additional CSS classes */
  className?: string;
}

export default function SegmentedProgressBar({
  totalAtoms,
  currentAtomIndex,
  currentAtom,
  allAtoms = [],
  size = 'md',
  className = ''
}: SegmentedProgressBarProps) {

  // Size configurations
  const sizeConfig = {
    sm: {
      height: 'h-1.5',
      containerHeight: 'h-2.5',
      minWidth: '6px',
      maxWidth: '16px',
      spacing: 'space-x-px'
    },
    md: {
      height: 'h-2',
      containerHeight: 'h-3',
      minWidth: '8px',
      maxWidth: '20px',
      spacing: 'space-x-px'
    },
    lg: {
      height: 'h-2.5',
      containerHeight: 'h-3.5',
      minWidth: '10px',
      maxWidth: '24px',
      spacing: 'space-x-0.5'
    }
  };

  const config = sizeConfig[size];

  if (!totalAtoms || totalAtoms <= 0) {
    return null;
  }

  return (
    <div className={`flex items-center bg-slate-200 rounded-full p-0.5 shadow-inner ${config.containerHeight} ${className}`}>
      {Array.from({ length: totalAtoms }, (_, index) => {
        const atomIndex = index;

        // Get the actual atom data if available
        const atomData = allAtoms[atomIndex];

        // Determine segment color and style based on actual atom status
        // Modern, professional color palette with excellent accessibility
        let segmentColor = 'bg-slate-300'; // Default: not attempted (cool gray)
        let segmentOpacity = 'opacity-70';
        let segmentShadow = '';
        let segmentAnimation = '';
        let segmentRing = ''; // For enhanced visual feedback

        if (atomData) {
          // Use real atom data when available
          if (atomData.isCompleted) {
            if (atomData.completionStatus === 'completed') {
              // Success: Emerald green - professional and calming
              segmentColor = 'bg-emerald-500';
              segmentOpacity = 'opacity-100';
              segmentShadow = 'shadow-sm';
              segmentRing = 'ring-1 ring-emerald-200';
            } else if (atomData.completionStatus === 'failed' || atomData.completionStatus === 'skipped') {
              // Warning: Amber orange - attention-grabbing but not harsh
              segmentColor = 'bg-amber-500';
              segmentOpacity = 'opacity-100';
              segmentShadow = 'shadow-sm';
              segmentRing = 'ring-1 ring-amber-200';
            }
          } else if (atomIndex === currentAtomIndex) {
            // Active: Indigo blue - trustworthy and engaging
            segmentColor = 'bg-indigo-500';
            segmentOpacity = 'opacity-100';
            segmentShadow = 'shadow-md';
            segmentAnimation = 'animate-pulse';
            segmentRing = 'ring-2 ring-indigo-300';
          }
        } else {
          // Fallback to previous logic when atom data is not available
          if (atomIndex < currentAtomIndex) {
            // Previous atoms - assume completed successfully
            segmentColor = 'bg-emerald-500';
            segmentOpacity = 'opacity-100';
            segmentShadow = 'shadow-sm';
            segmentRing = 'ring-1 ring-emerald-200';
          } else if (atomIndex === currentAtomIndex) {
            // Current atom
            if (currentAtom?.isCompleted) {
              if (currentAtom.completionStatus === 'completed') {
                segmentColor = 'bg-emerald-500';
                segmentOpacity = 'opacity-100';
                segmentShadow = 'shadow-sm';
                segmentRing = 'ring-1 ring-emerald-200';
              } else if (currentAtom.completionStatus === 'failed') {
                segmentColor = 'bg-amber-500';
                segmentOpacity = 'opacity-100';
                segmentShadow = 'shadow-sm';
                segmentRing = 'ring-1 ring-amber-200';
              }
            } else {
              // Currently active
              segmentColor = 'bg-indigo-500';
              segmentOpacity = 'opacity-100';
              segmentShadow = 'shadow-md';
              segmentAnimation = 'animate-pulse';
              segmentRing = 'ring-2 ring-indigo-300';
            }
          }
        }

        const isFirst = atomIndex === 0;
        const isLast = atomIndex === totalAtoms - 1;

        // Determine status text for tooltip with real data
        let statusText = '';
        let detailText = '';

        if (atomData) {
          if (atomData.isCompleted) {
            statusText = atomData.completionStatus === 'completed' ? ' - Completed' :
                        atomData.completionStatus === 'skipped' ? ' - Skipped' : ' - Failed';

            // Add level completion details
            const levels = [];
            if (atomData.level1Passed) levels.push('L1');
            if (atomData.level2Passed) levels.push('L2');
            if (atomData.level3Passed) levels.push('L3');
            if (levels.length > 0) {
              detailText = ` (${levels.join(', ')})`;
            }
            if (atomData.finalScore !== undefined) {
              detailText += ` Score: ${atomData.finalScore}`;
            }
          } else if (atomIndex === currentAtomIndex) {
            statusText = ' - Current';
            if (atomData.maxLevelReached) {
              detailText = ` (Level ${atomData.maxLevelReached})`;
            }
          } else {
            statusText = ' - Pending';
          }
        } else {
          // Fallback status text
          if (atomIndex < currentAtomIndex) {
            statusText = ' - Completed';
          } else if (atomIndex === currentAtomIndex) {
            if (currentAtom?.isCompleted) {
              statusText = currentAtom.completionStatus === 'completed' ? ' - Completed' : ' - Failed';
            } else {
              statusText = ' - Current';
            }
          } else {
            statusText = ' - Pending';
          }
        }

        return (
          <div
            key={atomIndex}
            className={`${config.height} transition-all duration-500 ease-in-out ${segmentColor} ${segmentOpacity} ${segmentShadow} ${segmentAnimation} ${segmentRing} ${
              isFirst ? 'rounded-l-full' : isLast ? 'rounded-r-full' : ''
            }`}
            style={{
              width: `${100 / totalAtoms}%`,
              minWidth: config.minWidth,
              maxWidth: config.maxWidth
            }}
            title={`Atom ${atomIndex + 1} of ${totalAtoms}${statusText}${detailText}`}
          />
        );
      })}
    </div>
  );
}

/**
 * Enhanced progress bar with text indicators and completion statistics
 */
interface SegmentedProgressWithTextProps extends SegmentedProgressBarProps {
  /** Whether to show text indicators */
  showText?: boolean;
  /** Position of text indicators */
  textPosition?: 'left' | 'right' | 'both';
  /** Show completion percentage */
  showPercentage?: boolean;
}

export function SegmentedProgressWithText({
  totalAtoms,
  currentAtomIndex,
  currentAtom,
  allAtoms = [],
  size = 'md',
  className = '',
  showText = true,
  textPosition = 'right',
  showPercentage = false
}: SegmentedProgressWithTextProps) {
  // Calculate current position by finding which segment would be blue (active)
  // This uses the exact same logic as the segment rendering to find the current atom
  let currentPosition = currentAtomIndex + 1; // Default fallback

  // Find the active segment using the same logic as the visual segments
  for (let atomIndex = 0; atomIndex < totalAtoms; atomIndex++) {
    const atomData = allAtoms[atomIndex];
    let isCurrentAtom = false;

    if (atomData) {
      // Use real atom data when available
      if (!atomData.isCompleted && atomIndex === currentAtomIndex) {
        isCurrentAtom = true;
      }
    } else {
      // Fallback logic when atom data is not available
      if (atomIndex === currentAtomIndex && !currentAtom?.isCompleted) {
        isCurrentAtom = true;
      }
    }

    if (isCurrentAtom) {
      currentPosition = atomIndex + 1; // This matches the tooltip: "Atom X of Y"
      break;
    }
  }



  // Calculate completed atoms for percentage calculation
  const completedAtoms = allAtoms.length > 0
    ? allAtoms.filter(atom => atom.isCompleted && atom.completionStatus === 'completed').length
    : (currentAtom?.isCompleted && currentAtom.completionStatus === 'completed' ? currentPosition : currentPosition - 1);

  const percentage = Math.round((completedAtoms / totalAtoms) * 100);



  return (
    <div className={`flex items-center space-x-2 ${className}`}>
      {(showText && (textPosition === 'left' || textPosition === 'both')) && (
        <div className="text-sm text-gray-600 font-medium">
          {showPercentage ? `${percentage}%` : `${currentPosition} / ${totalAtoms}`}
        </div>
      )}

      <SegmentedProgressBar
        totalAtoms={totalAtoms}
        currentAtomIndex={currentAtomIndex}
        currentAtom={currentAtom}
        allAtoms={allAtoms}
        size={size}
        className="flex-1"
      />

      {(showText && (textPosition === 'right' || textPosition === 'both')) && (
        <div className="text-sm text-gray-600">
          {showPercentage ? `${percentage}%` : `${currentPosition} / ${totalAtoms}`}
        </div>
      )}
    </div>
  );
}

/**
 * Utility function to calculate progress statistics
 */
export function calculateProgressStats(
  totalAtoms: number,
  currentAtomIndex: number,
  currentAtom?: { isCompleted: boolean; completionStatus: string } | null,
  allAtoms?: Array<{ isCompleted: boolean; completionStatus: string }>
) {
  // Current position in session (1-based)
  const currentPosition = currentAtomIndex + 1;

  // Use real data when available for completion statistics
  const completedAtoms = allAtoms && allAtoms.length > 0
    ? allAtoms.filter(atom => atom.isCompleted && atom.completionStatus === 'completed').length
    : (currentAtom?.isCompleted && currentAtom.completionStatus === 'completed' ? currentPosition : currentPosition - 1);

  const failedAtoms = allAtoms && allAtoms.length > 0
    ? allAtoms.filter(atom => atom.isCompleted && (atom.completionStatus === 'failed' || atom.completionStatus === 'skipped')).length
    : 0;

  const remainingAtoms = totalAtoms - currentPosition;
  const percentage = Math.round((completedAtoms / totalAtoms) * 100);

  return {
    currentPosition,
    completedAtoms,
    failedAtoms,
    remainingAtoms,
    percentage,
    isComplete: currentPosition >= totalAtoms
  };
}

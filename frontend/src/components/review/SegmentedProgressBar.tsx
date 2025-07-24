/**
 * Segmented Progress Bar for Unified Review Sessions
 *
 * Displays a progress bar divided into equal segments, where each segment represents
 * one atom in the review session. Color coding indicates the status of each atom:
 * - Green: Completed successfully
 * - Red: Failed or skipped
 * - Blue (pulsing): Currently active
 * - Gray: Not yet attempted
 */

interface SegmentedProgressBarProps {
  /** Total number of atoms in the session */
  totalAtoms: number;
  /** Zero-based index of the current atom */
  currentAtomIndex: number;
  /** Current atom data including completion status */
  currentAtom?: {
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
    <div className={`flex items-center bg-gray-200 rounded-full p-0.5 shadow-inner ${config.containerHeight} ${className}`}>
      {Array.from({ length: totalAtoms }, (_, index) => {
        const atomIndex = index;

        // Get the actual atom data if available
        const atomData = allAtoms[atomIndex];

        // Determine segment color and style based on actual atom status
        let segmentColor = 'bg-gray-300'; // Default: not attempted
        let segmentOpacity = 'opacity-60';
        let segmentShadow = '';
        let segmentAnimation = '';

        if (atomData) {
          // Use real atom data when available
          if (atomData.isCompleted) {
            if (atomData.completionStatus === 'completed') {
              segmentColor = 'bg-green-500';
              segmentOpacity = 'opacity-100';
              segmentShadow = 'shadow-sm';
            } else if (atomData.completionStatus === 'failed' || atomData.completionStatus === 'skipped') {
              segmentColor = 'bg-red-500';
              segmentOpacity = 'opacity-100';
              segmentShadow = 'shadow-sm';
            }
          } else if (atomIndex === currentAtomIndex) {
            // Current atom - active
            segmentColor = 'bg-blue-500';
            segmentOpacity = 'opacity-100';
            segmentShadow = 'shadow-sm';
            segmentAnimation = 'animate-pulse';
          }
        } else {
          // Fallback to previous logic when atom data is not available
          if (atomIndex < currentAtomIndex) {
            // Previous atoms - assume completed successfully
            segmentColor = 'bg-green-500';
            segmentOpacity = 'opacity-100';
            segmentShadow = 'shadow-sm';
          } else if (atomIndex === currentAtomIndex) {
            // Current atom
            if (currentAtom?.isCompleted) {
              if (currentAtom.completionStatus === 'completed') {
                segmentColor = 'bg-green-500';
                segmentOpacity = 'opacity-100';
                segmentShadow = 'shadow-sm';
              } else if (currentAtom.completionStatus === 'failed') {
                segmentColor = 'bg-red-500';
                segmentOpacity = 'opacity-100';
                segmentShadow = 'shadow-sm';
              }
            } else {
              segmentColor = 'bg-blue-500'; // Currently active
              segmentOpacity = 'opacity-100';
              segmentShadow = 'shadow-sm';
              segmentAnimation = 'animate-pulse';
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
            className={`${config.height} transition-all duration-500 ${segmentColor} ${segmentOpacity} ${segmentShadow} ${segmentAnimation} ${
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
  // Calculate completed atoms using real data when available
  const completedAtoms = allAtoms.length > 0
    ? allAtoms.filter(atom => atom.isCompleted && atom.completionStatus === 'completed').length
    : currentAtomIndex + (currentAtom?.isCompleted ? 1 : 0);
  const percentage = Math.round((completedAtoms / totalAtoms) * 100);

  return (
    <div className={`flex items-center space-x-2 ${className}`}>
      {(showText && (textPosition === 'left' || textPosition === 'both')) && (
        <div className="text-sm text-gray-600 font-medium">
          {showPercentage ? `${percentage}%` : `${completedAtoms} / ${totalAtoms}`}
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
          {showPercentage ? `${percentage}%` : `${completedAtoms} / ${totalAtoms}`}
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
  // Use real data when available
  const completedAtoms = allAtoms && allAtoms.length > 0
    ? allAtoms.filter(atom => atom.isCompleted && atom.completionStatus === 'completed').length
    : currentAtomIndex + (currentAtom?.isCompleted ? 1 : 0);

  const failedAtoms = allAtoms && allAtoms.length > 0
    ? allAtoms.filter(atom => atom.isCompleted && (atom.completionStatus === 'failed' || atom.completionStatus === 'skipped')).length
    : 0;

  const remainingAtoms = totalAtoms - completedAtoms - failedAtoms;
  const percentage = Math.round((completedAtoms / totalAtoms) * 100);

  return {
    completedAtoms,
    failedAtoms,
    remainingAtoms,
    percentage,
    isComplete: completedAtoms === totalAtoms
  };
}

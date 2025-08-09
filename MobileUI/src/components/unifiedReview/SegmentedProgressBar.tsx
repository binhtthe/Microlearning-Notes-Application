import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  Dimensions,
  ScrollView,
} from 'react-native';
import { currentColors, Shadows, BorderRadius } from '@/src/constants';

/**
 * Segmented Progress Bar for Unified Review Sessions (Mobile)
 *
 * Displays a progress bar divided into equal segments, where each segment represents
 * one atom in the review session. Modern, professional color coding indicates the status:
 *
 * Color Palette (WCAG AA compliant):
 * - Emerald Green (#10b981): Completed successfully
 * - Amber Orange (#f59e0b): Failed or skipped
 * - Indigo Blue (#6366f1): Currently active (pulsing)
 * - Slate Gray (#cbd5e1): Not yet attempted
 *
 * Progress Counter Logic:
 * - Shows current position in session (e.g., "3/5" means on atom 3 of 5 total)
 * - Dynamically adapts to any number of atoms (3, 8, 15, 50, etc.)
 * - Updates immediately when progressing to next atom (skip, fail, or complete)
 * - Remains consistent during level transitions within the same atom
 *
 * Mobile optimizations:
 * - Responsive sizing for different screen widths
 * - Touch-friendly segments
 * - Horizontal scrolling for many segments
 * - Optimized performance for mobile rendering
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
  /** Additional styles */
  style?: object;
  /** Force condensed mode regardless of atom count */
  forceCondensed?: boolean;
  /** Alternative display mode for very large atom counts */
  displayMode?: 'segments' | 'summary' | 'hybrid';
}

export default function SegmentedProgressBar({
  totalAtoms,
  currentAtomIndex,
  currentAtom,
  allAtoms = [],
  size = 'md',
  style = {},
  forceCondensed = false,
  displayMode = 'segments'
}: SegmentedProgressBarProps) {

  // Enhanced size configurations with mobile-optimized dimensions
  const sizeConfig = {
    sm: {
      height: 2,
      containerHeight: 4,
      baseMinWidth: 6,
      baseMaxWidth: 16,
      spacing: 1
    },
    md: {
      height: 3,
      containerHeight: 6,
      baseMinWidth: 8,
      baseMaxWidth: 20,
      spacing: 1
    },
    lg: {
      height: 4,
      containerHeight: 8,
      baseMinWidth: 10,
      baseMaxWidth: 24,
      spacing: 2
    }
  };

  const config = sizeConfig[size];
  const { width: screenWidth } = Dimensions.get('window');

  if (!totalAtoms || totalAtoms <= 0) {
    return null;
  }

  // Calculate responsive segment sizing to prevent overflow
  const calculateSegmentSizing = () => {
    // Determine if we need to use condensed mode based on atom count or force flag
    const isCondensedMode = forceCondensed || totalAtoms > 15;
    const isUltraCondensedMode = totalAtoms > 30;
    const shouldUseSummaryMode = totalAtoms > 50 && displayMode !== 'segments';

    let minWidth: number;
    let maxWidth: number;
    let useGaps = true;

    if (shouldUseSummaryMode) {
      // Summary mode: show progress bar with summary text instead of individual segments
      return {
        minWidth: screenWidth - 64, // Account for padding
        maxWidth: screenWidth - 64,
        useGaps: false,
        isCondensedMode: true,
        isUltraCondensedMode: true,
        useSummaryMode: true
      };
    } else if (isUltraCondensedMode) {
      // Ultra condensed: very thin segments, no gaps
      minWidth = Math.max(1, config.baseMinWidth * 0.25);
      maxWidth = Math.max(2, config.baseMaxWidth * 0.3);
      useGaps = false;
    } else if (isCondensedMode) {
      // Condensed: thinner segments, minimal gaps
      minWidth = Math.max(2, config.baseMinWidth * 0.5);
      maxWidth = Math.max(4, config.baseMaxWidth * 0.6);
      useGaps = false;
    } else {
      // Normal mode: use base sizing
      minWidth = config.baseMinWidth;
      maxWidth = config.baseMaxWidth;
    }

    return {
      minWidth,
      maxWidth,
      useGaps,
      isCondensedMode,
      isUltraCondensedMode,
      useSummaryMode: false
    };
  };

  const segmentSizing = calculateSegmentSizing();

  // For very large atom counts, show a summary progress bar instead
  if (segmentSizing.useSummaryMode) {
    const completedAtoms = allAtoms.filter(atom => atom.isCompleted && atom.completionStatus === 'completed').length;
    const currentPosition = currentAtomIndex + 1;
    const progressPercentage = Math.round((completedAtoms / totalAtoms) * 100);

    return (
      <View style={[styles.summaryContainer, style]}>
        <View style={[styles.summaryProgressBackground, { height: config.containerHeight }]}>
          <View
            style={[
              styles.summaryProgressFill,
              {
                width: `${progressPercentage}%`,
                height: config.height,
              }
            ]}
          />
        </View>
        <Text style={[styles.summaryText, { color: currentColors.muted }]}>
          {currentPosition}/{totalAtoms}
        </Text>
        <Text style={[styles.summaryPercentage, { color: currentColors.muted }]}>
          ({progressPercentage}%)
        </Text>
      </View>
    );
  }

  // Calculate total width needed for all segments
  const totalSegmentWidth = totalAtoms * segmentSizing.maxWidth; // Remove spacing calculation
  const needsScrolling = totalSegmentWidth > screenWidth - 32; // Account for container padding and margins

  // Render segments
  const renderSegments = () => {
    return Array.from({ length: totalAtoms }, (_, index) => {
      const atomIndex = index;

      // Get the actual atom data if available
      const atomData = allAtoms[atomIndex];

             // Determine segment color and style based on actual atom status
       let segmentColor = '#f1f5f9'; // Default: not attempted (very light gray)
       let segmentOpacity = 1.0;

       if (atomData) {
         // Use real atom data when available
                   if (atomData.isCompleted) {
            if (atomData.completionStatus === 'completed') {
              // Success: Modern gradient green - vibrant and positive
              segmentColor = '#22c55e';
              segmentOpacity = 1.0;
            } else if (atomData.completionStatus === 'failed' || atomData.completionStatus === 'skipped') {
              // Warning: Modern orange - attention-grabbing but elegant
              segmentColor = '#f97316';
              segmentOpacity = 1.0;
            }
          } else if (atomIndex === currentAtomIndex) {
            // Active: Modern blue - trustworthy and engaging
            segmentColor = '#3b82f6';
            segmentOpacity = 1.0;
          }
         // If not completed and not current, keep default gray color
       } else {
         // Fallback to previous logic when atom data is not available
         if (atomIndex < currentAtomIndex) {
           // Previous atoms - assume completed successfully
           segmentColor = '#22c55e';
           segmentOpacity = 1.0;
         } else if (atomIndex === currentAtomIndex) {
           // Current atom
           if (currentAtom?.isCompleted) {
             if (currentAtom.completionStatus === 'completed') {
               segmentColor = '#22c55e';
               segmentOpacity = 1.0;
             } else if (currentAtom.completionStatus === 'failed') {
               segmentColor = '#f97316';
               segmentOpacity = 1.0;
             }
           } else {
             // Currently active
             segmentColor = '#3b82f6';
             segmentOpacity = 1.0;
           }
         }
         // If not completed and not current, keep default gray color
       }

      const isFirst = atomIndex === 0;
      const isLast = atomIndex === totalAtoms - 1;

             const segmentWidth = needsScrolling
         ? segmentSizing.maxWidth
         : (screenWidth - 32) / totalAtoms;

             // Only apply shadow effects to colored segments (not gray ones)
       const hasShadow = segmentColor !== '#f1f5f9';
       
       return (
         <View
           key={atomIndex}
           style={[
             styles.segment,
             {
               backgroundColor: segmentColor,
               opacity: segmentOpacity,
               height: config.height,
               flex: needsScrolling ? 0 : 1,
               width: needsScrolling ? segmentWidth : undefined,
               marginRight: 0, // Remove all margins to eliminate gaps
               borderTopLeftRadius: isFirst ? config.height / 2 : 0,
               borderBottomLeftRadius: isFirst ? config.height / 2 : 0,
               borderTopRightRadius: isLast ? config.height / 2 : 0,
               borderBottomRightRadius: isLast ? config.height / 2 : 0,
               // Only apply shadow to colored segments
               shadowColor: hasShadow ? '#000' : 'transparent',
               shadowOffset: hasShadow ? { width: 0, height: 1 } : { width: 0, height: 0 },
               shadowOpacity: hasShadow ? 0.15 : 0,
               shadowRadius: hasShadow ? 2 : 0,
               elevation: hasShadow ? 2 : 0,
             }
           ]}
         />
       );
    });
  };

  const segmentsContent = (
    <View style={[styles.segmentsContainer, { height: config.containerHeight }]}>
      <View style={styles.segmentsWrapper}>
        {renderSegments()}
      </View>
    </View>
  );

  // If we need scrolling, wrap in ScrollView
  if (needsScrolling) {
    return (
      <View style={[styles.container, style]}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.scrollContent}
        >
          {segmentsContent}
        </ScrollView>
      </View>
    );
  }

  return (
    <View style={[styles.container, style]}>
      {segmentsContent}
    </View>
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
  style = {},
  showText = true,
  textPosition = 'right',
  showPercentage = false,
  forceCondensed = false,
  displayMode = 'segments'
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
    <View style={[styles.withTextContainer, style]}>
      {(showText && (textPosition === 'left' || textPosition === 'both')) && (
        <Text style={[styles.textIndicator, { color: currentColors.muted }]}>
          {showPercentage ? `${percentage}%` : `${currentPosition} / ${totalAtoms}`}
        </Text>
      )}

      <SegmentedProgressBar
        totalAtoms={totalAtoms}
        currentAtomIndex={currentAtomIndex}
        currentAtom={currentAtom}
        allAtoms={allAtoms}
        size={size}
        style={styles.progressBarFlex}
        forceCondensed={forceCondensed}
        displayMode={displayMode}
      />

      {(showText && (textPosition === 'right' || textPosition === 'both')) && (
        <Text style={[styles.textIndicator, { color: currentColors.muted }]}>
          {showPercentage ? `${percentage}%` : `${currentPosition} / ${totalAtoms}`}
        </Text>
      )}
    </View>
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

const styles = StyleSheet.create({
  // Summary mode styles
  summaryContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  summaryProgressBackground: {
    flex: 1,
    backgroundColor: '#f1f5f9',
    borderRadius: 25,
    overflow: 'hidden',
    marginRight: 12,
    height: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  summaryProgressFill: {
    backgroundColor: '#22c55e',
    borderRadius: 25,
    shadowColor: '#22c55e',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 4,
  },
  summaryText: {
    fontSize: 13,
    fontWeight: '600',
    marginRight: 6,
    color: '#374151',
  },
  summaryPercentage: {
    fontSize: 13,
    fontWeight: '500',
    color: '#6b7280',
  },

  // Main container styles
  container: {
    paddingHorizontal: 0,
    paddingVertical: 4,
  },
  segmentsContainer: {
    backgroundColor: '#f8fafc',
    borderRadius: 12,
    paddingHorizontal: 0,
    paddingVertical: 0,
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 4,
    elevation: 3,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  segmentsWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    width: '100%',
  },
  segment: {
    borderRadius: 0, // Will be overridden for first/last segments
    // Shadow effects will be applied conditionally in the component
  },

  // Scrolling styles
  scrollContent: {
    paddingHorizontal: 0,
  },

  // With text styles
  withTextContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  textIndicator: {
    fontSize: 14,
    fontWeight: '600',
    marginHorizontal: 10,
    color: '#374151',
  },
  progressBarFlex: {
    flex: 1,
  },
});
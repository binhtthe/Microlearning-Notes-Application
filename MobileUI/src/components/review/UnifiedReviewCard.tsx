import React from 'react';
import { StyleSheet, TouchableOpacity, View, Text } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { ThemedText, ThemedView } from '@/src/components/shared/common';
import { Colors } from '@/src/constants';
import { useColorScheme } from '@/src/hooks';
import { getReviewLevelColor, formatDuration, calculateProgressPercentage } from '@/src/utils/unifiedReviewUtils';

interface UnifiedReviewAtom {
  id: string;
  title: string;
  content: string;
  difficulty: number;
  importance: number;
  reviewLevel: number;
  category: string;
  tags: string[];
}

interface UnifiedReviewCardProps {
  atoms: UnifiedReviewAtom[];
  onStartReview: () => void;
  onAtomPress: (atomId: string) => void;
  estimatedTimeMinutes?: number;
  isLoading?: boolean;
}

export function UnifiedReviewCard({ 
  atoms, 
  onStartReview, 
  onAtomPress, 
  estimatedTimeMinutes = 15,
  isLoading = false 
}: UnifiedReviewCardProps) {
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme ?? 'light'];
  
  // Calculate level distribution
  const levelCounts = atoms.reduce((acc, atom) => {
    acc[atom.reviewLevel] = (acc[atom.reviewLevel] || 0) + 1;
    return acc;
  }, {} as Record<number, number>);

  const getLevelIcon = (level: number) => {
    switch (level) {
      case 1: return 'eye-outline'; // Recognition
      case 2: return 'create-outline'; // Expression
      case 3: return 'bulb-outline'; // Application
      default: return 'help-circle-outline';
    }
  };

  const getLevelName = (level: number) => {
    switch (level) {
      case 1: return 'Recognition';
      case 2: return 'Expression';
      case 3: return 'Application';
      default: return 'Unknown';
    }
  };

  const getDifficultyColor = (difficulty: number) => {
    if (difficulty <= 2) return '#10B981'; // Easy - Green
    if (difficulty <= 3) return '#F59E0B'; // Medium - Orange
    return '#EF4444'; // Hard - Red
  };

  return (
    <ThemedView style={styles.card}>
      <View style={styles.cardHeader}>
        <View style={styles.headerLeft}>
          <ThemedText type="subtitle">Today's Review</ThemedText>
          <View style={styles.countBadge}>
            <ThemedText style={[styles.countText, { color: colors.tint }]}>
              {atoms.length} atoms
            </ThemedText>
          </View>
        </View>
        <View style={styles.timeEstimate}>
          <Ionicons name="time-outline" size={16} color={colors.icon} />
          <ThemedText style={styles.timeText}>
            ~{estimatedTimeMinutes}min
          </ThemedText>
        </View>
      </View>

      {/* Level Distribution */}
      {atoms.length > 0 && (
        <View style={styles.levelDistribution}>
          {[1, 2, 3].map(level => {
            const count = levelCounts[level] || 0;
            if (count === 0) return null;
            
            return (
              <View key={level} style={styles.levelItem}>
                <View style={[styles.levelIcon, { backgroundColor: getReviewLevelColor(level) + '20' }]}>
                  <Ionicons 
                    name={getLevelIcon(level)} 
                    size={16} 
                    color={getReviewLevelColor(level)} 
                  />
                </View>
                <ThemedText style={styles.levelText}>
                  L{level}: {count}
                </ThemedText>
              </View>
            );
          })}
        </View>
      )}
      
      {atoms.length === 0 ? (
        <View style={styles.emptyState}>
          <Ionicons name="checkmark-circle-outline" size={48} color={colors.tint} />
          <ThemedText style={styles.emptyTitle}>All Caught Up!</ThemedText>
          <ThemedText style={styles.emptyText}>
            Great job! You've completed all your reviews for today.
          </ThemedText>
        </View>
      ) : (
        <>
          {/* Atom Preview List */}
          <View style={styles.atomsList}>
            {atoms.slice(0, 3).map((atom) => (
              <TouchableOpacity 
                key={atom.id} 
                style={styles.atomItem}
                onPress={() => onAtomPress(atom.id)}
              >
                <View style={styles.atomLeft}>
                  <View style={[styles.levelBadge, { backgroundColor: getReviewLevelColor(atom.reviewLevel) }]}>
                    <Text style={styles.levelBadgeText}>L{atom.reviewLevel}</Text>
                  </View>
                  <View style={styles.atomContent}>
                    <ThemedText style={styles.atomTitle} numberOfLines={1}>
                      {atom.title}
                    </ThemedText>
                    <ThemedText style={styles.atomPreview} numberOfLines={2}>
                      {atom.content}
                    </ThemedText>
                  </View>
                </View>
                <View style={styles.atomRight}>
                  <View style={[styles.difficultyDot, { backgroundColor: getDifficultyColor(atom.difficulty) }]} />
                  <Ionicons name="chevron-forward" size={16} color={colors.icon} />
                </View>
              </TouchableOpacity>
            ))}
            
            {atoms.length > 3 && (
              <View style={styles.moreAtomsIndicator}>
                <ThemedText style={styles.moreAtomsText}>
                  +{atoms.length - 3} more atoms
                </ThemedText>
              </View>
            )}
          </View>
          
          {/* Start Review Button */}
          <TouchableOpacity 
            style={[styles.startButton, { backgroundColor: colors.tint }]}
            onPress={onStartReview}
            disabled={isLoading}
          >
            {isLoading ? (
              <ThemedText style={styles.startButtonText}>Loading...</ThemedText>
            ) : (
              <>
                <Ionicons name="play" size={20} color="white" />
                <ThemedText style={styles.startButtonText}>Start Review Session</ThemedText>
              </>
            )}
          </TouchableOpacity>
        </>
      )}
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 3.84,
    elevation: 5,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  countBadge: {
    backgroundColor: 'rgba(10, 126, 164, 0.1)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
  },
  countText: {
    fontSize: 12,
    fontWeight: 'bold',
  },
  timeEstimate: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  timeText: {
    fontSize: 12,
    opacity: 0.7,
  },
  levelDistribution: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 16,
  },
  levelItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  levelIcon: {
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  levelText: {
    fontSize: 12,
    fontWeight: '500',
  },
  emptyState: {
    alignItems: 'center',
    paddingVertical: 32,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    marginTop: 12,
    marginBottom: 8,
  },
  emptyText: {
    textAlign: 'center',
    opacity: 0.7,
    lineHeight: 20,
  },
  atomsList: {
    marginBottom: 16,
  },
  atomItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: 'rgba(0, 0, 0, 0.1)',
  },
  atomLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    gap: 12,
  },
  levelBadge: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  levelBadgeText: {
    color: 'white',
    fontSize: 10,
    fontWeight: 'bold',
  },
  atomContent: {
    flex: 1,
  },
  atomTitle: {
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 2,
  },
  atomPreview: {
    fontSize: 12,
    opacity: 0.7,
    lineHeight: 16,
  },
  atomRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  difficultyDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  moreAtomsIndicator: {
    paddingVertical: 8,
    alignItems: 'center',
  },
  moreAtomsText: {
    fontSize: 12,
    opacity: 0.6,
    fontStyle: 'italic',
  },
  startButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 8,
    padding: 16,
    gap: 8,
  },
  startButtonText: {
    color: 'white',
    fontWeight: 'bold',
    fontSize: 16,
  },
});

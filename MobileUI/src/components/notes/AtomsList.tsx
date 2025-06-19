import React from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  Animated,
  ActivityIndicator,
  StyleSheet
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { currentColors } from '@/src/constants';
import { AtomCard } from './AtomCard';
import { UIAtom } from '@/src/services/api/atomService';

interface AtomsListProps {
  atoms: UIAtom[];
  isLoading: boolean;
  isSaving: boolean;
  isAllSaved: boolean;
  editingAtomId: string | null;
  onSaveAll: () => void;
  onEditAtom: (atomId: string, updatedAtom: { title: string; content: string; tags: string[] }) => void;
  onDeleteAtom: (atomId: string) => void;
  onToggleEdit: (atomId: string) => void;
}

export function AtomsList({
  atoms,
  isLoading,
  isSaving,
  isAllSaved,
  editingAtomId,
  onSaveAll,
  onEditAtom,
  onDeleteAtom,
  onToggleEdit
}: AtomsListProps) {
  if (atoms.length === 0) {
    return (
      <View style={styles.emptyAtoms}>
        <LinearGradient
          colors={[currentColors.accent, currentColors.accentHover]}
          style={styles.emptyAtomsGradient}
        >
          <View style={styles.emptyAtomsIconContainer}>
            <Ionicons name="document-text-outline" size={64} color={currentColors.primary} />
            <View style={styles.sparkleContainer}>
              <Ionicons name="sparkles" size={24} color={currentColors.secondary} style={styles.sparkle1} />
              <Ionicons name="sparkles" size={16} color={currentColors.pink} style={styles.sparkle2} />
            </View>
          </View>
          <Text style={styles.emptyAtomsTitle}>
            Ready to extract atoms! ✨
          </Text>
          <Text style={styles.emptyAtomsSubtitle}>
            Write your content above and tap the lightning bolt to extract knowledge atoms
          </Text>
        </LinearGradient>
      </View>
    );
  }

  return (
    <>
      {/* Enhanced Atoms Header */}
      <View style={styles.atomsHeader}>
        <LinearGradient
          colors={[currentColors.primaryLight, currentColors.secondaryLight]}
          style={styles.atomsHeaderGradient}
        >
          <View style={styles.atomsHeaderContent}>
            <View style={styles.atomsCountContainer}>
              <Ionicons name="flash" size={20} color={currentColors.primary} />
              <Text style={styles.atomsCountText}>
                {atoms.length} atoms extracted
              </Text>
            </View>

            <TouchableOpacity
              style={[
                styles.saveAllButton,
                (isSaving || isAllSaved) && styles.saveAllButtonDisabled
              ]}
              onPress={onSaveAll}
              disabled={isSaving || isAllSaved}
            >
              <LinearGradient
                colors={isAllSaved ? [currentColors.success, currentColors.success] : [currentColors.secondary, currentColors.pink]}
                style={styles.saveAllButtonGradient}
              >
                {isSaving ? (
                  <ActivityIndicator size="small" color="#ffffff" />
                ) : (
                  <>
                    <Ionicons
                      name={isAllSaved ? "checkmark-done" : "cloud-upload"}
                      size={16}
                      color="#ffffff"
                    />
                    <Text style={styles.saveAllButtonText}>
                      {isAllSaved ? "Saved All" : `Save All (${atoms.length})`}
                    </Text>
                  </>
                )}
              </LinearGradient>
            </TouchableOpacity>
          </View>
        </LinearGradient>
      </View>

      {/* Enhanced Atoms List */}
      <ScrollView
        style={styles.atomsList}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.atomsListContent}
      >
        {atoms.map((atom, index) => (
          <Animated.View
            key={atom.id}
            style={[
              styles.atomCardWrapper,
              {
                transform: [{
                  translateY: new Animated.Value(50 * index).interpolate({
                    inputRange: [0, 50 * index],
                    outputRange: [0, 0],
                    extrapolate: 'clamp'
                  })
                }]
              }
            ]}
          >
            <AtomCard
              atom={atom}
              onEdit={onEditAtom}
              onDelete={onDeleteAtom}
              isEditing={editingAtomId === atom.id}
              onToggleEdit={() => onToggleEdit(atom.id)}
            />
          </Animated.View>
        ))}
      </ScrollView>
    </>
  );
}

const styles = StyleSheet.create({
  emptyAtoms: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 32,
    paddingVertical: 64,
  },
  emptyAtomsGradient: {
    borderRadius: 16,
    padding: 32,
    alignItems: 'center',
    width: '100%',
  },
  emptyAtomsIconContainer: {
    position: 'relative',
    marginBottom: 24,
  },
  sparkleContainer: {
    position: 'absolute',
    top: -8,
    right: -8,
  },
  sparkle1: {
    position: 'absolute',
    top: 0,
    right: 0,
  },
  sparkle2: {
    position: 'absolute',
    top: 16,
    right: 16,
  },
  emptyAtomsTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: currentColors.foreground,
    textAlign: 'center',
    marginBottom: 8,
  },
  emptyAtomsSubtitle: {
    fontSize: 14,
    color: currentColors.muted,
    textAlign: 'center',
    lineHeight: 20,
  },
  atomsHeader: {
    marginBottom: 16,
    borderRadius: 12,
    overflow: 'hidden',
  },
  atomsHeaderGradient: {
    padding: 16,
  },
  atomsHeaderContent: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  atomsCountContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  atomsCountText: {
    fontSize: 16,
    fontWeight: '600',
    color: currentColors.foreground,
  },
  saveAllButton: {
    borderRadius: 8,
    overflow: 'hidden',
  },
  saveAllButtonDisabled: {
    opacity: 0.6,
  },
  saveAllButtonGradient: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 8,
    gap: 6,
  },
  saveAllButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#ffffff',
  },
  atomsList: {
    flex: 1,
  },
  atomsListContent: {
    paddingBottom: 20,
  },
  atomCardWrapper: {
    marginBottom: 12,
  },
});

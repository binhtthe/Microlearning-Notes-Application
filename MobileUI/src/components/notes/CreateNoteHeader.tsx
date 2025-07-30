import React from 'react';
import {
  View,
  StyleSheet,
  Text,
  TouchableOpacity,
  ActivityIndicator,
} from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useThemeColor } from '@/src/hooks';
import type { AutoSaveStatus } from '@/src/hooks/notes/useNoteAutoSave';
import { AutoSaveStatusIndicator } from './AutoSaveStatusIndicator';

interface CreateNoteHeaderProps {
  hasContent: boolean;
  hasExtractedCurrentContent: boolean;
  isExtracting: boolean;
  extractedAtomsCount: number;
  saveStatus?: AutoSaveStatus;
  title?: string;
  hasLoadedExistingAtoms?: boolean;
  onExtractAtoms: () => void;
  onViewAtoms: () => void;
  onGenerateMindmap?: () => void;
  onShowMoreMenu: () => void;
  onBack?: () => void;
}

export function CreateNoteHeader({
  hasContent,
  hasExtractedCurrentContent,
  isExtracting,
  extractedAtomsCount,
  saveStatus = 'idle',
  title = 'New Note',
  hasLoadedExistingAtoms = false,
  onExtractAtoms,
  onViewAtoms,
  onGenerateMindmap,
  onShowMoreMenu,
  onBack,
}: CreateNoteHeaderProps) {
  // Call all hooks at the top level to avoid conditional hook calls
  const insets = useSafeAreaInsets();
  const textColor = useThemeColor({}, 'text');
  const tintColor = useThemeColor({}, 'tint');
  const tabIconDefaultColor = useThemeColor({}, 'tabIconDefault');

  const handleBack = () => {
    if (onBack) {
      onBack();
    } else {
      router.back();
    }
  };

  return (
    <View style={[styles.headerContainer, { paddingTop: insets.top + 8 }]}>
      <TouchableOpacity
        style={styles.backButton}
        onPress={handleBack}
      >
        <Ionicons name="chevron-back" size={24} color={textColor} />
      </TouchableOpacity>

      <View style={styles.titleContainer}>
        <Text style={[styles.headerTitle, { color: textColor }]}>
          {title}
        </Text>
        <AutoSaveStatusIndicator
          status={saveStatus}
          size="small"
          style={styles.autoSaveIndicator}
        />
      </View>

      <View style={styles.headerActions}>
        {/* Extract/View Atoms Button */}
        {extractedAtomsCount > 0 ? (
          // Show "View Atoms" button when atoms are available
          <TouchableOpacity
            style={styles.viewAtomsButton}
            onPress={onViewAtoms}
          >
            <View style={styles.viewAtomsContent}>
              <Ionicons
                name="book-outline"
                size={16}
                color={tintColor}
              />
              <Text style={[styles.viewAtomsText, { color: tintColor }]}>
                {extractedAtomsCount}
              </Text>
            </View>
          </TouchableOpacity>
        ) : (
          // Show "Extract Atoms" button when no atoms
          <TouchableOpacity
            style={[
              styles.extractButton,
              (!hasContent || isExtracting) && styles.extractButtonDisabled
            ]}
            onPress={onExtractAtoms}
            disabled={!hasContent || isExtracting}
          >
            {isExtracting ? (
              <ActivityIndicator size="small" color={tintColor} />
            ) : (
              <Ionicons
                name="book-outline"
                size={20}
                color={!hasContent ? tabIconDefaultColor : tintColor}
              />
            )}
          </TouchableOpacity>
        )}

        {/* Generate Mindmap Button */}
        {onGenerateMindmap && (
          <TouchableOpacity
            style={[
              styles.mindmapButton,
              !hasContent && styles.mindmapButtonDisabled
            ]}
            onPress={onGenerateMindmap}
            disabled={!hasContent}
          >
            <Ionicons
              name="git-network-outline"
              size={20}
              color={!hasContent ? tabIconDefaultColor : '#007AFF'}
            />
          </TouchableOpacity>
        )}

        <TouchableOpacity
          style={styles.moreButton}
          onPress={onShowMoreMenu}
        >
          <Ionicons name="ellipsis-horizontal" size={20} color={textColor} />
        </TouchableOpacity>
      </View>
    </View>
  );
}

// EditNoteHeader component for edit mode
export function EditNoteHeader({
  hasContent,
  hasExtractedCurrentContent,
  isExtracting,
  extractedAtomsCount,
  saveStatus = 'idle',
  title = 'Edit Note',
  hasLoadedExistingAtoms = false,
  onExtractAtoms,
  onViewAtoms,
  onGenerateMindmap,
  onShowMoreMenu,
  onBack,
}: CreateNoteHeaderProps) {
  const insets = useSafeAreaInsets();
  const textColor = useThemeColor({}, 'text');
  const tintColor = useThemeColor({}, 'tint');
  const tabIconDefaultColor = useThemeColor({}, 'tabIconDefault');

  const handleBack = () => {
    if (onBack) {
      onBack();
    } else {
      router.back();
    }
  };

  // For edit mode: Show different states based on atoms existence and content changes
  const shouldShowViewButton = () => {
    // If we're loading, show loading state
    if (isExtracting) {
      return true; // Show loading in view button
    }
    
    // If no atoms exist, show extract button (sparkles) - Trạng thái 2
    if (extractedAtomsCount === 0) {
      return false;
    }
    
    // If we have atoms and user has edited content, show extract button - Trạng thái 2
    if (extractedAtomsCount > 0 && hasLoadedExistingAtoms && hasContent && !hasExtractedCurrentContent) {
      return false;
    }
    
    // Otherwise, show view button (book + number) - Trạng thái 3
    return true;
  };
  
  // Determine the text to show in the view atoms button
  const getViewAtomsText = () => {
    if (isExtracting) return 'Loading...';
    if (extractedAtomsCount > 0) return extractedAtomsCount.toString();
    return 'View'; // Fallback text
  };

  return (
    <View style={[styles.headerContainer, { paddingTop: insets.top + 8 }]}>
      <TouchableOpacity
        style={styles.backButton}
        onPress={handleBack}
      >
        <Ionicons name="chevron-back" size={24} color={textColor} />
      </TouchableOpacity>

      <View style={styles.titleContainer}>
        <Text style={[styles.headerTitle, { color: textColor }]}>
          {title}
        </Text>
        <AutoSaveStatusIndicator
          status={saveStatus}
          size="small"
          style={styles.autoSaveIndicator}
        />
      </View>

      <View style={styles.headerActions}>
        {/* For Edit Mode: Show View Atoms button if atoms exist, Extract button if content changed */}
        {shouldShowViewButton() ? (
          <TouchableOpacity
            style={styles.viewAtomsButton}
            onPress={onViewAtoms}
            disabled={isExtracting}
          >
            {isExtracting ? (
              <ActivityIndicator size="small" color={tintColor} />
            ) : (
              <View style={styles.viewAtomsContent}>
                <Ionicons
                  name="book-outline"
                  size={16}
                  color={tintColor}
                />
                <Text style={[styles.viewAtomsText, { color: tintColor }]}>
                  {getViewAtomsText()}
                </Text>
              </View>
            )}
          </TouchableOpacity>
        ) : (
          <TouchableOpacity
            style={[
              styles.extractButton,
              (!hasContent || isExtracting) && styles.extractButtonDisabled
            ]}
            onPress={onExtractAtoms}
            disabled={!hasContent || isExtracting}
          >
            {isExtracting ? (
              <ActivityIndicator size="small" color={tintColor} />
            ) : (
              <Ionicons
                name="book-outline"
                size={20}
                color={!hasContent ? tabIconDefaultColor : tintColor}
              />
            )}
          </TouchableOpacity>
        )}

        {/* Generate Mindmap Button */}
        {onGenerateMindmap && (
          <TouchableOpacity
            style={[
              styles.mindmapButton,
              !hasContent && styles.mindmapButtonDisabled
            ]}
            onPress={onGenerateMindmap}
            disabled={!hasContent}
          >
            <Ionicons
              name="git-network-outline"
              size={20}
              color={!hasContent ? tabIconDefaultColor : '#007AFF'}
            />
          </TouchableOpacity>
        )}

        <TouchableOpacity
          style={styles.moreButton}
          onPress={onShowMoreMenu}
        >
          <Ionicons name="ellipsis-horizontal" size={20} color={textColor} />
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  headerContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#E5E5E7',
  },
  backButton: {
    padding: 8,
    alignSelf: 'flex-start',
  },
  titleContainer: {
    flex: 1,
    alignItems: 'center',
    marginHorizontal: 16,
  },
  headerTitle: {
    fontSize: 17,
    fontWeight: '600',
    textAlign: 'center',
  },
  saveStatus: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 2,
    gap: 4,
  },
  saveStatusText: {
    fontSize: 12,
    fontWeight: '500',
  },
  errorText: {
    fontSize: 12,
    fontWeight: '500',
    marginTop: 2,
  },
  autoSaveIndicator: {
    marginTop: 2,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
  extractButton: {
    padding: 4,
  },
  extractButtonDisabled: {
    opacity: 0.3,
  },
  viewAtomsButton: {
    backgroundColor: 'rgba(0, 122, 255, 0.1)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
  },
  viewAtomsContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  viewAtomsText: {
    fontSize: 12,
    fontWeight: '600',
  },
  mindmapButton: {
    padding: 4,
  },
  mindmapButtonDisabled: {
    opacity: 0.3,
  },
  moreButton: {
    padding: 4,
  },
});

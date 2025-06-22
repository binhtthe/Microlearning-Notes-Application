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
import { useThemeColor } from '@/src/hooks';
import type { AutoSaveStatus } from '@/src/hooks/notes/useNoteAutoSave';
import { AutoSaveStatusIndicator } from './AutoSaveStatusIndicator';

interface CreateNoteHeaderProps {
  hasContent: boolean;
  hasExtractedCurrentContent: boolean;
  isExtracting: boolean;
  saveStatus?: AutoSaveStatus;
  onExtractAtoms: () => void;
  onShowMoreMenu: () => void;
  onBack?: () => void;
}

export function CreateNoteHeader({
  hasContent,
  hasExtractedCurrentContent,
  isExtracting,
  saveStatus = 'idle',
  onExtractAtoms,
  onShowMoreMenu,
  onBack,
}: CreateNoteHeaderProps) {
  const handleBack = () => {
    if (onBack) {
      onBack();
    } else {
      router.back();
    }
  };



  return (
    <View style={styles.headerContainer}>
      <TouchableOpacity
        style={styles.backButton}
        onPress={handleBack}
      >
        <Ionicons name="chevron-back" size={24} color={useThemeColor({}, 'text')} />
      </TouchableOpacity>

      <View style={styles.titleContainer}>
        <Text style={[styles.headerTitle, { color: useThemeColor({}, 'text') }]}>
          New Note
        </Text>
        <AutoSaveStatusIndicator
          status={saveStatus}
          size="small"
          style={styles.autoSaveIndicator}
        />
      </View>

      <View style={styles.headerActions}>
        <TouchableOpacity
          style={[
            styles.extractButton,
            (!hasContent || hasExtractedCurrentContent) && styles.extractButtonDisabled
          ]}
          onPress={onExtractAtoms}
          disabled={!hasContent || hasExtractedCurrentContent}
        >
          {isExtracting ? (
            <ActivityIndicator size="small" color={useThemeColor({}, 'tint')} />
          ) : (
            <Ionicons
              name="sparkles"
              size={20}
              color={(!hasContent || hasExtractedCurrentContent) ? useThemeColor({}, 'tabIconDefault') : useThemeColor({}, 'tint')}
            />
          )}
        </TouchableOpacity>

        <TouchableOpacity 
          style={styles.moreButton}
          onPress={onShowMoreMenu}
        >
          <Ionicons name="ellipsis-horizontal" size={20} color={useThemeColor({}, 'text')} />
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
  moreButton: {
    padding: 4,
  },
});

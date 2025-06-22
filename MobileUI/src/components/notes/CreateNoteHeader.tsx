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

interface CreateNoteHeaderProps {
  title: string;
  hasContent: boolean;
  hasExtractedCurrentContent: boolean;
  isExtracting: boolean;
  onExtractAtoms: () => void;
  onShowMoreMenu: () => void;
  onBack?: () => void;
}

export function CreateNoteHeader({
  title,
  hasContent,
  hasExtractedCurrentContent,
  isExtracting,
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

      <Text style={[styles.headerTitle, { color: useThemeColor({}, 'text') }]}>
        {title || 'New Note'}
      </Text>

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
  headerTitle: {
    fontSize: 17,
    fontWeight: '600',
    flex: 1,
    textAlign: 'center',
    marginHorizontal: 16,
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

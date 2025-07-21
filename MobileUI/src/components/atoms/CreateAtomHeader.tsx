import React, { useState } from 'react';
import {
  View,
  StyleSheet,
  Text,
  TouchableOpacity,
  TextInput,
  Alert,
} from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useThemeColor } from '@/src/hooks';
import type { AutoSaveStatus } from '@/src/hooks/atoms/useAtomAutoSave';
import { AutoSaveStatusIndicator } from '../notes/AutoSaveStatusIndicator';

interface CreateAtomHeaderProps {
  hasContent: boolean;
  saveStatus?: AutoSaveStatus;
  onShowMoreMenu: () => void;
  onBack?: () => void;
  isEditMode?: boolean;
}

export function CreateAtomHeader({
  hasContent,
  saveStatus = 'idle',
  onShowMoreMenu,
  onBack,
  isEditMode = false,
}: CreateAtomHeaderProps) {

  // Call all hooks at the top level to avoid conditional hook calls
  const insets = useSafeAreaInsets();
  const textColor = useThemeColor({}, 'text');
  const tintColor = useThemeColor({}, 'tint');
  const backgroundColor = useThemeColor({}, 'background');
  const borderColor = useThemeColor({}, 'border');

  const handleBack = () => {
    if (hasContent && !isEditMode) {
      Alert.alert(
        'Discard Changes',
        'Are you sure you want to discard your changes?',
        [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Discard', style: 'destructive', onPress: () => {
            if (onBack) {
              onBack();
            } else {
              router.back();
            }
          }}
        ]
      );
    } else {
      if (onBack) {
        onBack();
      } else {
        router.back();
      }
    }
  };



  return (
    <View style={[styles.headerContainer, { 
      paddingTop: insets.top + 8,
      backgroundColor,
      borderBottomColor: borderColor
    }]}>
      <TouchableOpacity
        style={styles.backButton}
        onPress={handleBack}
      >
        <Ionicons name="chevron-back" size={24} color={textColor} />
      </TouchableOpacity>

      <View style={styles.titleContainer}>
        <Text style={[styles.headerTitle, { color: textColor }]}>
          {isEditMode ? 'Edit Atom' : 'Create Atom'}
        </Text>

        <AutoSaveStatusIndicator
          status={saveStatus}
          size="small"
          style={styles.autoSaveIndicator}
        />
      </View>

      <View style={styles.headerActions}>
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
  autoSaveIndicator: {
    marginTop: 2,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
  moreButton: {
    padding: 4,
  },
});

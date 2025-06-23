import React from 'react';
import {
  View,
  StyleSheet,
  Text,
  ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useThemeColor } from '@/src/hooks';
import type { AutoSaveStatus } from '@/src/hooks/notes/useNoteAutoSave';

interface AutoSaveStatusIndicatorProps {
  status: AutoSaveStatus;
  size?: 'small' | 'medium' | 'large';
  showText?: boolean;
  style?: any;
}

export function AutoSaveStatusIndicator({
  status,
  size = 'medium',
  showText = true,
  style,
}: AutoSaveStatusIndicatorProps) {
  const getIconSize = () => {
    switch (size) {
      case 'small': return 12;
      case 'medium': return 14;
      case 'large': return 16;
      default: return 14;
    }
  };

  const getTextSize = () => {
    switch (size) {
      case 'small': return 10;
      case 'medium': return 12;
      case 'large': return 14;
      default: return 12;
    }
  };

  const renderStatusContent = () => {
    const iconSize = getIconSize();
    const textSize = getTextSize();

    switch (status) {
      case 'saving':
        return (
          <>
            <ActivityIndicator size="small" color={useThemeColor({}, 'tint')} />
            {showText && (
              <Text style={[styles.statusText, { color: useThemeColor({}, 'tint'), fontSize: textSize }]}>
                Saving...
              </Text>
            )}
          </>
        );
      
      case 'saved':
        return (
          <>
            <Ionicons name="checkmark-circle" size={iconSize} color="#34C759" />
            {showText && (
              <Text style={[styles.statusText, { color: '#34C759', fontSize: textSize }]}>
                Auto-saved
              </Text>
            )}
          </>
        );
      
      case 'error':
        return (
          <>
            <Ionicons name="close-circle" size={iconSize} color="#FF3B30" />
            {showText && (
              <Text style={[styles.statusText, { color: '#FF3B30', fontSize: textSize }]}>
                Save failed
              </Text>
            )}
          </>
        );
      
      case 'unsaved':
        return (
          <>
            <Ionicons name="ellipse" size={iconSize} color="#FF9500" />
            {showText && (
              <Text style={[styles.statusText, { color: '#FF9500', fontSize: textSize }]}>
                Unsaved changes
              </Text>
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
    <View style={[styles.container, style]}>
      {content}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  statusText: {
    fontWeight: '500',
  },
});

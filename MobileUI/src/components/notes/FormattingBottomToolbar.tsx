import React from 'react';
import {
  View,
  StyleSheet,
  Text,
  TouchableOpacity,
  ScrollView,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useThemeColor } from '@/src/hooks';

interface FormattingBottomToolbarProps {
  hasContent: boolean;
  hasExtractedCurrentContent: boolean;
  extractedAtomsCount: number;
  activeTab: 'create' | 'atoms';
  isRecording: boolean;
  showFormattingToolbar: boolean;
  isFormattingActive: (format: string) => boolean;
  onFormatting: (format: string) => void;
  onExtractAtoms: () => void;
  onToggleAtomView: () => void;
  onToggleRecording: () => void;
  onToggleFormattingToolbar: () => void;
}

export function FormattingBottomToolbar({
  hasContent,
  hasExtractedCurrentContent,
  extractedAtomsCount,
  activeTab,
  isRecording,
  showFormattingToolbar,
  isFormattingActive,
  onFormatting,
  onExtractAtoms,
  onToggleAtomView,
  onToggleRecording,
  onToggleFormattingToolbar,
}: FormattingBottomToolbarProps) {
  return (
    <View style={[styles.bottomToolbar, { backgroundColor: useThemeColor({}, 'background') }]}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.toolbarContent}
      >
        {/* Bold */}
        <TouchableOpacity
          style={[styles.toolbarButton, isFormattingActive('bold') && styles.toolbarButtonActive]}
          onPress={() => onFormatting('bold')}
        >
          <Text style={[styles.formatButtonText, {
            color: isFormattingActive('bold') ? useThemeColor({}, 'tint') : useThemeColor({}, 'text'),
            fontWeight: 'bold'
          }]}>B</Text>
        </TouchableOpacity>

        {/* Italic */}
        <TouchableOpacity
          style={[styles.toolbarButton, isFormattingActive('italic') && styles.toolbarButtonActive]}
          onPress={() => onFormatting('italic')}
        >
          <Text style={[styles.formatButtonText, {
            color: isFormattingActive('italic') ? useThemeColor({}, 'tint') : useThemeColor({}, 'text'),
            fontStyle: 'italic'
          }]}>I</Text>
        </TouchableOpacity>

        {/* Underline */}
        <TouchableOpacity
          style={[styles.toolbarButton, isFormattingActive('underline') && styles.toolbarButtonActive]}
          onPress={() => onFormatting('underline')}
        >
          <Text style={[styles.formatButtonText, {
            color: isFormattingActive('underline') ? useThemeColor({}, 'tint') : useThemeColor({}, 'text'),
            textDecorationLine: 'underline'
          }]}>U</Text>
        </TouchableOpacity>

        {/* Separator */}
        <View style={[styles.separator, { backgroundColor: useThemeColor({}, 'border') }]} />

        {/* H1 */}
        <TouchableOpacity
          style={[styles.toolbarButton, isFormattingActive('h1') && styles.toolbarButtonActive]}
          onPress={() => onFormatting('h1')}
        >
          <Text style={[styles.formatButtonText, {
            color: isFormattingActive('h1') ? useThemeColor({}, 'tint') : useThemeColor({}, 'text')
          }]}>H1</Text>
        </TouchableOpacity>

        {/* H2 */}
        <TouchableOpacity
          style={[styles.toolbarButton, isFormattingActive('h2') && styles.toolbarButtonActive]}
          onPress={() => onFormatting('h2')}
        >
          <Text style={[styles.formatButtonText, {
            color: isFormattingActive('h2') ? useThemeColor({}, 'tint') : useThemeColor({}, 'text')
          }]}>H2</Text>
        </TouchableOpacity>

        {/* Separator */}
        <View style={[styles.separator, { backgroundColor: useThemeColor({}, 'border') }]} />

        {/* Link */}
        <TouchableOpacity style={styles.toolbarButton} onPress={() => onFormatting('link')}>
          <Ionicons name="link" size={16} color={useThemeColor({}, 'text')} />
        </TouchableOpacity>

        {/* Bullet List */}
        <TouchableOpacity
          style={[styles.toolbarButton, isFormattingActive('bulletList') && styles.toolbarButtonActive]}
          onPress={() => onFormatting('bulletList')}
        >
          <Ionicons
            name="list"
            size={16}
            color={isFormattingActive('bulletList') ? useThemeColor({}, 'tint') : useThemeColor({}, 'text')}
          />
        </TouchableOpacity>

        {/* Numbered List */}
        <TouchableOpacity
          style={[styles.toolbarButton, isFormattingActive('numberedList') && styles.toolbarButtonActive]}
          onPress={() => onFormatting('numberedList')}
        >
          <Ionicons
            name="list-outline"
            size={16}
            color={isFormattingActive('numberedList') ? useThemeColor({}, 'tint') : useThemeColor({}, 'text')}
          />
        </TouchableOpacity>

        {/* Separator */}
        <View style={[styles.separator, { backgroundColor: useThemeColor({}, 'border') }]} />

        {/* Voice Recording */}
        <TouchableOpacity
          style={[styles.toolbarButton, isRecording && styles.recordingActive]}
          onPress={onToggleRecording}
        >
          <Ionicons
            name={isRecording ? "mic" : "mic-outline"}
            size={16}
            color={isRecording ? '#FF3B30' : useThemeColor({}, 'text')}
          />
        </TouchableOpacity>

        {/* Upload (placeholder) */}
        <TouchableOpacity style={styles.toolbarButton}>
          <Ionicons name="cloud-upload" size={16} color={useThemeColor({}, 'text')} />
        </TouchableOpacity>

        {/* Text Style */}
        <TouchableOpacity style={styles.toolbarButton} onPress={onToggleFormattingToolbar}>
          <Text style={[styles.formatButtonText, {
            color: showFormattingToolbar ? useThemeColor({}, 'tint') : useThemeColor({}, 'text')
          }]}>T</Text>
        </TouchableOpacity>

        {/* Separator */}
        <View style={[styles.separator, { backgroundColor: useThemeColor({}, 'border') }]} />

        {/* Extract Atoms */}
        <TouchableOpacity
          style={styles.toolbarButton}
          onPress={onExtractAtoms}
          disabled={!hasContent || hasExtractedCurrentContent}
        >
          <Ionicons
            name="flash"
            size={16}
            color={(!hasContent || hasExtractedCurrentContent) ? useThemeColor({}, 'tabIconDefault') : useThemeColor({}, 'tint')}
          />
        </TouchableOpacity>

        {/* View Atoms */}
        <TouchableOpacity
          style={[styles.toolbarButton, extractedAtomsCount > 0 && styles.toolbarButtonActive]}
          onPress={onToggleAtomView}
        >
          <Ionicons
            name="document-text"
            size={16}
            color={extractedAtomsCount > 0 ? useThemeColor({}, 'tint') : useThemeColor({}, 'text')}
          />
          {extractedAtomsCount > 0 && (
            <View style={styles.badgeContainer}>
              <Text style={styles.badgeText}>{extractedAtomsCount}</Text>
            </View>
          )}
        </TouchableOpacity>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  bottomToolbar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: '#E5E5E7',
  },
  toolbarContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingRight: 16,
  },
  toolbarButton: {
    paddingHorizontal: 8,
    paddingVertical: 6,
    borderRadius: 6,
    position: 'relative',
    minWidth: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  separator: {
    width: 1,
    height: 20,
    marginHorizontal: 8,
  },
  toolbarButtonActive: {
    backgroundColor: 'rgba(0, 122, 255, 0.1)',
  },
  recordingActive: {
    backgroundColor: 'rgba(255, 59, 48, 0.1)',
  },
  badgeContainer: {
    position: 'absolute',
    top: 2,
    right: 2,
    backgroundColor: '#FF3B30',
    borderRadius: 8,
    minWidth: 16,
    height: 16,
    justifyContent: 'center',
    alignItems: 'center',
  },
  badgeText: {
    color: 'white',
    fontSize: 10,
    fontWeight: '600',
  },
  formatButtonText: {
    fontSize: 14,
    fontWeight: '600',
  },
});

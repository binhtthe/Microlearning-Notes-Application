import React, { useState, useRef } from 'react';
import {
  View,
  StyleSheet,
  Text,
  TouchableOpacity,
  Animated,
  ScrollView,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useThemeColor } from '@/src/hooks';
// import * as ImagePicker from 'expo-image-picker';

interface AtomFormattingToolbarProps {
  wordCount: number;
  isRecording?: boolean;
  showFormattingToolbar?: boolean;
  isFormattingActive?: boolean;
  onFormatting?: (format: string) => void;
  onToggleRecording?: () => void;
  onToggleFormattingToolbar?: () => void;
  onImageUpload?: (uri: string) => void;
}

export function AtomFormattingToolbar({
  wordCount,
  isRecording = false,
  showFormattingToolbar = false,
  isFormattingActive = false,
  onFormatting,
  onToggleRecording,
  onToggleFormattingToolbar,
  onImageUpload,
}: AtomFormattingToolbarProps) {
  // Theme colors
  const backgroundColor = useThemeColor({}, 'background');
  const borderColor = useThemeColor({}, 'border');
  const textColor = useThemeColor({}, 'text');
  const mutedColor = useThemeColor({}, 'tabIconDefault');
  const primaryColor = '#7c3aed';
  const primaryLightColor = '#f3f0ff';
  const accentColor = '#f6f5fa';

  const handleFormatting = (format: string) => {
    if (onFormatting) {
      onFormatting(format);
    }
  };

  const handleImageUpload = async () => {
    try {
      // TODO: Re-enable when expo-image-picker is properly configured
      alert('Image upload feature is temporarily disabled');
      // const permissionResult = await ImagePicker.requestMediaLibraryPermissionsAsync();
      // 
      // if (permissionResult.granted === false) {
      //   alert('Permission to access camera roll is required!');
      //   return;
      // }

      // const result = await ImagePicker.launchImageLibraryAsync({
      //   mediaTypes: ImagePicker.MediaTypeOptions.Images,
      //   allowsEditing: true,
      //   aspect: [4, 3],
      //   quality: 1,
      // });
      // 
      // if (!result.canceled && result.assets[0]) {
      //   onImageUpload?.(result.assets[0].uri);
      // }
    } catch (error) {
      console.error('Error picking image:', error);
    }
  };

  // Check if format is active (simplified for now)
  const isFormatActive = (format: string) => {
    // This would need to be connected to actual editor state
    return false;
  };

  return (
    <View style={[styles.container, { 
      backgroundColor,
      borderTopColor: borderColor
    }]}>
      <View style={styles.toolbarContent}>
        <ScrollView 
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.formattingContainer}
          contentContainerStyle={styles.formattingButtons}
        >
          {/* Bold */}
          <TouchableOpacity
            style={[styles.formatButton, {
              backgroundColor: isFormatActive('bold') ? primaryLightColor : 'transparent'
            }]}
            onPress={() => handleFormatting('bold')}
          >
            <Ionicons 
              name="text" 
              size={16} 
              color={isFormatActive('bold') ? primaryColor : mutedColor}
              style={{ fontWeight: 'bold' }}
            />
          </TouchableOpacity>

          {/* Italic */}
          <TouchableOpacity
            style={[styles.formatButton, {
              backgroundColor: isFormatActive('italic') ? primaryLightColor : 'transparent'
            }]}
            onPress={() => handleFormatting('italic')}
          >
            <Text style={[styles.italicText, { 
              color: isFormatActive('italic') ? primaryColor : mutedColor 
            }]}>I</Text>
          </TouchableOpacity>

          {/* Underline */}
          <TouchableOpacity
            style={[styles.formatButton, {
              backgroundColor: isFormatActive('underline') ? primaryLightColor : 'transparent'
            }]}
            onPress={() => handleFormatting('underline')}
          >
            <Text style={[styles.underlineText, { 
              color: isFormatActive('underline') ? primaryColor : mutedColor 
            }]}>U</Text>
          </TouchableOpacity>

          {/* Separator */}
          <View style={[styles.separator, { backgroundColor: borderColor }]} />

          {/* H1 */}
          <TouchableOpacity
            style={[styles.formatButton, {
              backgroundColor: isFormatActive('h1') ? primaryLightColor : 'transparent'
            }]}
            onPress={() => handleFormatting('h1')}
          >
            <Text style={[styles.headingText, { 
              color: isFormatActive('h1') ? primaryColor : mutedColor 
            }]}>H1</Text>
          </TouchableOpacity>

          {/* H2 */}
          <TouchableOpacity
            style={[styles.formatButton, {
              backgroundColor: isFormatActive('h2') ? primaryLightColor : 'transparent'
            }]}
            onPress={() => handleFormatting('h2')}
          >
            <Text style={[styles.headingText, { 
              color: isFormatActive('h2') ? primaryColor : mutedColor 
            }]}>H2</Text>
          </TouchableOpacity>

          {/* Separator */}
          <View style={[styles.separator, { backgroundColor: borderColor }]} />

          {/* Link */}
          <TouchableOpacity
            style={[styles.formatButton, { backgroundColor: 'transparent' }]}
            onPress={() => handleFormatting('link')}
          >
            <Ionicons name="link" size={16} color={mutedColor} />
          </TouchableOpacity>

          {/* Bullet List */}
          <TouchableOpacity
            style={[styles.formatButton, {
              backgroundColor: isFormatActive('bulletList') ? primaryLightColor : 'transparent'
            }]}
            onPress={() => handleFormatting('bulletList')}
          >
            <Ionicons 
              name="list" 
              size={16} 
              color={isFormatActive('bulletList') ? primaryColor : mutedColor} 
            />
          </TouchableOpacity>

          {/* Numbered List */}
          <TouchableOpacity
            style={[styles.formatButton, {
              backgroundColor: isFormatActive('numberedList') ? primaryLightColor : 'transparent'
            }]}
            onPress={() => handleFormatting('numberedList')}
          >
            <Ionicons 
              name="list-outline" 
              size={16} 
              color={isFormatActive('numberedList') ? primaryColor : mutedColor} 
            />
          </TouchableOpacity>

          {/* Separator */}
          <View style={[styles.separator, { backgroundColor: borderColor }]} />

          {/* Recording Button */}
          <TouchableOpacity
            style={[styles.formatButton, {
              backgroundColor: isRecording ? '#fef2f2' : 'transparent'
            }]}
            onPress={onToggleRecording}
          >
            <Ionicons 
              name={isRecording ? "mic-off" : "mic"} 
              size={16} 
              color={isRecording ? '#dc2626' : mutedColor} 
            />
          </TouchableOpacity>

          {/* Image Upload */}
          <TouchableOpacity
            style={[styles.formatButton, { backgroundColor: 'transparent' }]}
            onPress={handleImageUpload}
          >
            <Ionicons name="image" size={16} color={mutedColor} />
          </TouchableOpacity>

          {/* Text Style */}
          <TouchableOpacity
            style={[styles.formatButton, { backgroundColor: 'transparent' }]}
            onPress={() => handleFormatting('textStyle')}
          >
            <Ionicons name="text-outline" size={16} color={mutedColor} />
          </TouchableOpacity>
        </ScrollView>

        {/* Word Count */}
        <View style={styles.wordCountContainer}>
          <Text style={[styles.wordCount, { color: mutedColor }]}>
            {wordCount} words
          </Text>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    borderTopWidth: StyleSheet.hairlineWidth,
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    zIndex: 10,
  },
  toolbarContent: {
    paddingHorizontal: 16,
    paddingVertical: 16,
  },
  formattingContainer: {
    marginBottom: 8,
  },
  formattingButtons: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingRight: 16,
  },
  formatButton: {
    width: 32,
    height: 32,
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  separator: {
    width: 1,
    height: 24,
    marginHorizontal: 8,
  },
  headingText: {
    fontSize: 14,
    fontWeight: '500',
  },
  italicText: {
    fontSize: 16,
    fontWeight: '500',
    fontStyle: 'italic',
  },
  underlineText: {
    fontSize: 16,
    fontWeight: '500',
    textDecorationLine: 'underline',
  },
  wordCountContainer: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    width: '100%',
  },
  wordCount: {
    fontSize: 14,
  },
});

/**
 * Research Content Modifier Component
 * 
 * Handles Research mode content modification workflow with specific options
 * for making content more detailed, concise, adding examples, or focusing on aspects.
 */

import React, { useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  TextInput,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useThemeColor } from '@/src/hooks';
import { currentColors, Typography, Shadows } from '@/src/constants/Colors';
import { ApprovalRequest } from '@/src/types/aiChat';

interface ResearchContentModifierProps {
  approvalData: ApprovalRequest;
  onModificationRequest: (modificationType: string, customInput?: string) => void;
  isLoading: boolean;
}

interface ModificationOption {
  id: string;
  title: string;
  description: string;
  icon: string;
  color: string;
  action: string;
}

export function ResearchContentModifier({ 
  approvalData, 
  onModificationRequest, 
  isLoading 
}: ResearchContentModifierProps) {
  const [selectedOption, setSelectedOption] = useState<string | null>(null);
  const [customInput, setCustomInput] = useState('');
  const [showCustomInput, setShowCustomInput] = useState(false);

  // Theme colors
  const backgroundColor = useThemeColor({}, 'background');
  const textColor = useThemeColor({}, 'text');
  const mutedColor = useThemeColor({}, 'tabIconDefault');
  const primaryColor = useThemeColor({}, 'tint');
  const cardColor = useThemeColor({}, 'card');

  const modificationOptions: ModificationOption[] = [
    {
      id: 'detailed',
      title: 'Make More Detailed',
      description: 'Add more depth, explanations, and comprehensive information',
      icon: 'add-circle',
      color: '#059669',
      action: 'make_detailed',
    },
    {
      id: 'concise',
      title: 'Make More Concise',
      description: 'Summarize and focus on key points only',
      icon: 'remove-circle',
      color: '#DC2626',
      action: 'make_concise',
    },
    {
      id: 'examples',
      title: 'Add Practical Examples',
      description: 'Include real-world examples and use cases',
      icon: 'bulb',
      color: '#D97706',
      action: 'add_examples',
    },
    {
      id: 'focus',
      title: 'Focus on Specific Aspect',
      description: 'Narrow down to a particular area or topic',
      icon: 'target',
      color: '#7C3AED',
      action: 'focus_aspect',
    },
    {
      id: 'custom',
      title: 'Custom Modification',
      description: 'Specify exactly how you want the content modified',
      icon: 'create',
      color: '#3B82F6',
      action: 'custom_modification',
    },
  ];

  /**
   * Handle modification option selection
   */
  const handleOptionPress = (option: ModificationOption) => {
    if (isLoading) return;

    setSelectedOption(option.id);

    if (option.id === 'custom') {
      setShowCustomInput(true);
      return;
    }

    onModificationRequest(option.action);
  };

  /**
   * Handle custom modification submission
   */
  const handleCustomSubmit = () => {
    if (!customInput.trim() || isLoading) return;

    onModificationRequest('custom_modification', customInput.trim());
    setCustomInput('');
    setShowCustomInput(false);
  };

  return (
    <View style={[styles.container, { backgroundColor: cardColor }]}>
      {/* Header */}
      <View style={styles.header}>
        <View style={[styles.iconContainer, { backgroundColor: primaryColor + '20' }]}>
          <Ionicons name="construct" size={20} color={primaryColor} />
        </View>
        <View style={styles.headerText}>
          <Text style={[styles.title, { color: textColor }]}>
            Content Modification
          </Text>
          <Text style={[styles.subtitle, { color: mutedColor }]}>
            How would you like to modify the research content?
          </Text>
        </View>
      </View>

      {/* Current Content Preview */}
      <View style={[styles.previewContainer, { backgroundColor: backgroundColor }]}>
        <Text style={[styles.previewLabel, { color: mutedColor }]}>
          Current Content:
        </Text>
        <ScrollView style={styles.previewScroll} showsVerticalScrollIndicator={false}>
          <Text style={[styles.previewText, { color: textColor }]}>
            {approvalData.research_preview}
          </Text>
        </ScrollView>
      </View>

      {/* Modification Options */}
      <View style={styles.optionsContainer}>
        <Text style={[styles.optionsLabel, { color: mutedColor }]}>
          Modification Options:
        </Text>
        
        <ScrollView style={styles.optionsScroll} showsVerticalScrollIndicator={false}>
          {modificationOptions.map((option) => {
            const isSelected = selectedOption === option.id;
            
            return (
              <TouchableOpacity
                key={option.id}
                style={[
                  styles.optionButton,
                  { 
                    borderColor: option.color,
                    backgroundColor: isSelected ? option.color + '20' : 'transparent',
                  }
                ]}
                onPress={() => handleOptionPress(option)}
                disabled={isLoading}
                activeOpacity={0.7}
              >
                <View style={[styles.optionIconContainer, { backgroundColor: option.color + '20' }]}>
                  <Ionicons name={option.icon as any} size={20} color={option.color} />
                </View>
                
                <View style={styles.optionContent}>
                  <Text style={[styles.optionTitle, { color: textColor }]}>
                    {option.title}
                  </Text>
                  <Text style={[styles.optionDescription, { color: mutedColor }]}>
                    {option.description}
                  </Text>
                </View>

                {isSelected && isLoading && (
                  <View style={styles.loadingIndicator}>
                    <Ionicons name="hourglass" size={16} color={option.color} />
                  </View>
                )}
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      {/* Custom Input */}
      {showCustomInput && (
        <View style={styles.customInputContainer}>
          <Text style={[styles.customInputLabel, { color: textColor }]}>
            Describe your modification request:
          </Text>
          <TextInput
            style={[
              styles.customInput,
              { 
                backgroundColor: backgroundColor,
                borderColor: primaryColor,
                color: textColor,
              }
            ]}
            value={customInput}
            onChangeText={setCustomInput}
            placeholder="e.g., Focus more on practical applications..."
            placeholderTextColor={mutedColor}
            multiline
            numberOfLines={3}
            textAlignVertical="top"
          />
          
          <View style={styles.customInputButtons}>
            <TouchableOpacity
              style={[styles.customButton, styles.cancelButton]}
              onPress={() => {
                setShowCustomInput(false);
                setCustomInput('');
                setSelectedOption(null);
              }}
              activeOpacity={0.7}
            >
              <Text style={styles.cancelButtonText}>Cancel</Text>
            </TouchableOpacity>
            
            <TouchableOpacity
              style={[
                styles.customButton,
                styles.submitButton,
                { backgroundColor: primaryColor }
              ]}
              onPress={handleCustomSubmit}
              disabled={!customInput.trim() || isLoading}
              activeOpacity={0.7}
            >
              <Text style={styles.submitButtonText}>Submit</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginVertical: 8,
    marginHorizontal: 16,
    borderRadius: 16,
    padding: 16,
    ...Shadows.sm,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
  },
  iconContainer: {
    width: 32,
    height: 32,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  headerText: {
    flex: 1,
  },
  title: {
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 2,
  },
  subtitle: {
    fontSize: 12,
    opacity: 0.8,
  },
  previewContainer: {
    borderRadius: 8,
    padding: 12,
    marginBottom: 16,
    maxHeight: 100,
  },
  previewLabel: {
    fontSize: 12,
    fontWeight: '500',
    marginBottom: 6,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  previewScroll: {
    maxHeight: 60,
  },
  previewText: {
    fontSize: 12,
    lineHeight: 16,
  },
  optionsContainer: {
    marginBottom: 16,
  },
  optionsLabel: {
    fontSize: 12,
    fontWeight: '500',
    marginBottom: 12,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  optionsScroll: {
    maxHeight: 300,
  },
  optionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    marginBottom: 8,
  },
  optionIconContainer: {
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  optionContent: {
    flex: 1,
  },
  optionTitle: {
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 2,
  },
  optionDescription: {
    fontSize: 12,
    lineHeight: 16,
  },
  loadingIndicator: {
    marginLeft: 8,
  },
  customInputContainer: {
    marginTop: 8,
  },
  customInputLabel: {
    fontSize: 14,
    fontWeight: '500',
    marginBottom: 8,
  },
  customInput: {
    borderWidth: 1,
    borderRadius: 8,
    padding: 12,
    fontSize: 14,
    minHeight: 80,
    marginBottom: 12,
  },
  customInputButtons: {
    flexDirection: 'row',
    gap: 8,
  },
  customButton: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 8,
    alignItems: 'center',
  },
  cancelButton: {
    backgroundColor: '#F3F4F6',
  },
  cancelButtonText: {
    color: '#6B7280',
    fontSize: 14,
    fontWeight: '500',
  },
  submitButton: {
    // backgroundColor set dynamically
  },
  submitButtonText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
  },
});

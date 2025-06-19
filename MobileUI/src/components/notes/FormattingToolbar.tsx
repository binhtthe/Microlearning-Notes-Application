import React from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  Animated,
  StyleSheet
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { currentColors } from '@/src/constants';

interface FormattingToolbarProps {
  isVisible: boolean;
  onToggle: () => void;
  onFormat: (format: string) => void;
  slideAnim: Animated.Value;
}

export function FormattingToolbar({ 
  isVisible, 
  onToggle, 
  onFormat, 
  slideAnim 
}: FormattingToolbarProps) {
  return (
    <>
      {/* Formatting Toolbar Toggle */}
      <TouchableOpacity
        style={styles.toolbarToggle}
        onPress={onToggle}
      >
        <LinearGradient
          colors={[currentColors.accent, currentColors.accentHover]}
          style={styles.toolbarToggleGradient}
        >
          <Ionicons
            name={isVisible ? "chevron-up" : "text"}
            size={16}
            color={currentColors.primary}
          />
          <Text style={styles.toolbarToggleText}>
            {isVisible ? "Hide Formatting" : "Show Formatting"}
          </Text>
        </LinearGradient>
      </TouchableOpacity>

      {/* Collapsible Formatting Toolbar */}
      <Animated.View
        style={[
          styles.formattingToolbarContainer,
          {
            height: slideAnim.interpolate({
              inputRange: [0, 1],
              outputRange: [0, 60],
            }),
            opacity: slideAnim,
            transform: [{
              translateY: slideAnim.interpolate({
                inputRange: [0, 1],
                outputRange: [-20, 0],
              })
            }]
          }
        ]}
      >
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.formattingToolbar}
          contentContainerStyle={styles.formattingToolbarContent}
        >
          <TouchableOpacity style={styles.formatButton} onPress={() => onFormat('bold')}>
            <View style={styles.formatButtonContainer}>
              <Ionicons name="text" size={16} color={currentColors.primary} />
            </View>
          </TouchableOpacity>

          <TouchableOpacity style={styles.formatButton} onPress={() => onFormat('italic')}>
            <View style={styles.formatButtonContainer}>
              <Text style={styles.formatButtonText}>I</Text>
            </View>
          </TouchableOpacity>

          <TouchableOpacity style={styles.formatButton} onPress={() => onFormat('underline')}>
            <View style={styles.formatButtonContainer}>
              <Text style={styles.formatButtonText}>U</Text>
            </View>
          </TouchableOpacity>

          <TouchableOpacity style={styles.formatButton} onPress={() => onFormat('h1')}>
            <View style={styles.formatButtonContainer}>
              <Text style={styles.formatButtonText}>H1</Text>
            </View>
          </TouchableOpacity>

          <TouchableOpacity style={styles.formatButton} onPress={() => onFormat('h2')}>
            <View style={styles.formatButtonContainer}>
              <Text style={styles.formatButtonText}>H2</Text>
            </View>
          </TouchableOpacity>

          <TouchableOpacity style={styles.formatButton} onPress={() => onFormat('list')}>
            <View style={styles.formatButtonContainer}>
              <Ionicons name="list" size={16} color={currentColors.primary} />
            </View>
          </TouchableOpacity>

          <TouchableOpacity style={styles.formatButton} onPress={() => onFormat('link')}>
            <View style={styles.formatButtonContainer}>
              <Ionicons name="link" size={16} color={currentColors.primary} />
            </View>
          </TouchableOpacity>
        </ScrollView>
      </Animated.View>
    </>
  );
}

const styles = StyleSheet.create({
  toolbarToggle: {
    marginBottom: 12,
    borderRadius: 8,
    overflow: 'hidden',
  },
  toolbarToggleGradient: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
    paddingHorizontal: 12,
    gap: 6,
  },
  toolbarToggleText: {
    fontSize: 12,
    fontWeight: '600',
    color: currentColors.primary,
  },
  formattingToolbarContainer: {
    overflow: 'hidden',
    marginBottom: 12,
  },
  formattingToolbar: {
    backgroundColor: currentColors.accent,
    borderRadius: 8,
  },
  formattingToolbarContent: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    gap: 8,
  },
  formatButton: {
    borderRadius: 6,
    overflow: 'hidden',
  },
  formatButtonContainer: {
    width: 32,
    height: 32,
    backgroundColor: currentColors.card,
    borderRadius: 6,
    justifyContent: 'center',
    alignItems: 'center',
  },
  formatButtonText: {
    fontSize: 12,
    fontWeight: 'bold',
    color: currentColors.primary,
  },
});

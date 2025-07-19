import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { MaterialCommunityIcons } from '@expo/vector-icons';

import { currentColors, Typography } from '@/src/constants';

export const Level3Slide = () => {
  return (
    <View style={styles.container}>
      {/* Instructions */}
      <View style={styles.instructionsContainer}>
        <LinearGradient
          colors={[currentColors.secondary, currentColors.accent]}
          style={styles.gradientCard}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
        >
          <View style={styles.cardHeader}>
            <MaterialCommunityIcons name="code-braces" size={20} color="#fff" />
            <Text style={styles.cardTitle}>Application Challenge</Text>
          </View>
          <Text style={styles.cardDescription}>
            "Build a counter component using useState. Show the increment and decrement functionality."
          </Text>
        </LinearGradient>

        <View style={styles.masterSection}>
          <View style={styles.sectionHeader}>
            <MaterialCommunityIcons name="trophy" size={16} color="#FFB800" />
            <Text style={styles.sectionTitle}>Master Level:</Text>
          </View>

          {[
            { icon: 'code-braces', text: 'Solve real-world problems' },
            { icon: 'target', text: 'Apply knowledge practically' },
            { icon: 'brain', text: 'Think like a developer' },
            { icon: 'trophy', text: 'Achieve true mastery' }
          ].map((item, index) => (
            <View key={index} style={styles.featureItem}>
              <View style={styles.featureIcon}>
                <MaterialCommunityIcons name={item.icon} size={12} color={currentColors.accent} />
              </View>
              <Text style={styles.featureText}>{item.text}</Text>
            </View>
          ))}
        </View>
      </View>

      {/* Code Demo */}
      <View style={styles.demoContainer}>
        <View style={styles.demoHeader}>
          <View style={styles.trophyIcon}>
            <MaterialCommunityIcons name="trophy" size={28} color={currentColors.accent} />
          </View>
          <Text style={styles.demoTitle}>Code Challenge</Text>
        </View>

        <View style={styles.codeEditor}>
          <View style={styles.editorHeader}>
            <View style={styles.windowButtons}>
              <View style={[styles.windowButton, { backgroundColor: '#FF5F56' }]} />
              <View style={[styles.windowButton, { backgroundColor: '#FFBD2E' }]} />
              <View style={[styles.windowButton, { backgroundColor: '#27C93F' }]} />
            </View>
            <Text style={styles.fileName}>Counter.jsx</Text>
          </View>

          <View style={styles.codeContent}>
            <Text style={styles.codeLine}>
              <Text style={styles.codeBlue}>const</Text>
              <Text style={styles.codeYellow}> [count, setCount]</Text>
              <Text style={styles.codePurple}> = useState</Text>
              <Text style={styles.codeOrange}>(0)</Text>
            </Text>
            <Text style={styles.codeComment}>
              {/* Your solution here... */}
            </Text>
          </View>
        </View>

        <View style={styles.previewContainer}>
          <View style={styles.previewHeader}>
            <MaterialCommunityIcons name="sparkles" size={12} color={currentColors.primary} />
            <Text style={styles.previewTitle}>Live Preview</Text>
          </View>

          <View style={styles.counterPreview}>
            <Text style={styles.counterValue}>Counter: 5</Text>
            <View style={styles.counterButtons}>
              <View style={[styles.counterButton, { backgroundColor: '#EF4444' }]}>
                <Text style={styles.buttonText}>-</Text>
              </View>
              <View style={[styles.counterButton, { backgroundColor: '#22C55E' }]}>
                <Text style={styles.buttonText}>+</Text>
              </View>
            </View>
          </View>
        </View>

        <View style={styles.feedback}>
          <MaterialCommunityIcons name="trophy" size={12} color="#22C55E" />
          <Text style={styles.feedbackText}>Perfect! You've mastered useState implementation.</Text>
        </View>

        <View style={styles.footer}>
          <View style={styles.levelBadge}>
            <Text style={styles.levelText}>Level 3: Application</Text>
          </View>
          <View style={styles.progressDots}>
            <View style={[styles.progressDot, { backgroundColor: currentColors.accent }]} />
            <View style={[styles.progressDot, { backgroundColor: currentColors.secondary }]} />
            <View style={[styles.progressDot, { backgroundColor: currentColors.accent }]} />
          </View>
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: 20,
  },
  instructionsContainer: {
    marginBottom: 24,
  },
  gradientCard: {
    padding: 16,
    borderRadius: 12,
    marginBottom: 20,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 12,
  },
  cardTitle: {
    fontSize: Typography.fontSize.base,
    fontWeight: Typography.fontWeight.semibold,
    color: '#fff',
  },
  cardDescription: {
    fontSize: Typography.fontSize.sm,
    color: 'rgba(255, 255, 255, 0.9)',
    lineHeight: 20,
  },
  masterSection: {
    gap: 8,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 8,
  },
  sectionTitle: {
    fontSize: Typography.fontSize.lg,
    fontWeight: Typography.fontWeight.semibold,
    color: currentColors.text,
  },
  featureItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 8,
    paddingHorizontal: 8,
    borderRadius: 8,
  },
  featureIcon: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: `${currentColors.accent}20`,
    alignItems: 'center',
    justifyContent: 'center',
  },
  featureText: {
    fontSize: Typography.fontSize.sm,
    color: currentColors.secondary,
  },
  demoContainer: {
    backgroundColor: currentColors.card,
    borderRadius: 12,
    padding: 20,
    gap: 16,
  },
  demoHeader: {
    alignItems: 'center',
    marginBottom: 16,
  },
  trophyIcon: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: `${currentColors.accent}20`,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  demoTitle: {
    fontSize: Typography.fontSize.lg,
    fontWeight: Typography.fontWeight.bold,
    color: currentColors.text,
  },
  codeEditor: {
    backgroundColor: '#1F2937',
    borderRadius: 8,
    overflow: 'hidden',
  },
  editorHeader: {
    backgroundColor: '#374151',
    paddingVertical: 6,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  windowButtons: {
    flexDirection: 'row',
    gap: 6,
  },
  windowButton: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  fileName: {
    fontSize: Typography.fontSize.xs,
    color: '#9CA3AF',
    marginLeft: 8,
  },
  codeContent: {
    padding: 16,
  },
  codeLine: {
    fontSize: Typography.fontSize.xs,
    fontFamily: 'monospace',
  },
  codeBlue: {
    color: '#60A5FA',
  },
  codeYellow: {
    color: '#FCD34D',
  },
  codePurple: {
    color: '#C084FC',
  },
  codeOrange: {
    color: '#FB923C',
  },
  codeComment: {
    color: '#6B7280',
    fontSize: Typography.fontSize.xs,
    fontFamily: 'monospace',
    marginTop: 4,
  },
  previewContainer: {
    backgroundColor: '#EFF6FF',
    borderRadius: 8,
    padding: 12,
  },
  previewHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 8,
  },
  previewTitle: {
    fontSize: Typography.fontSize.xs,
    fontWeight: Typography.fontWeight.semibold,
    color: '#1E40AF',
  },
  counterPreview: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    borderRadius: 8,
    padding: 12,
    alignItems: 'center',
  },
  counterValue: {
    fontSize: Typography.fontSize.lg,
    fontWeight: Typography.fontWeight.bold,
    color: currentColors.text,
    marginBottom: 8,
  },
  counterButtons: {
    flexDirection: 'row',
    gap: 8,
  },
  counterButton: {
    width: 32,
    height: 32,
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonText: {
    color: '#FFFFFF',
    fontSize: Typography.fontSize.sm,
    fontWeight: Typography.fontWeight.bold,
  },
  feedback: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#F0FDF4',
    borderWidth: 1,
    borderColor: '#BBF7D0',
    borderRadius: 8,
    padding: 10,
  },
  feedbackText: {
    fontSize: Typography.fontSize.xs,
    fontWeight: Typography.fontWeight.medium,
    color: '#166534',
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: currentColors.border,
  },
  levelBadge: {
    backgroundColor: `${currentColors.accent}20`,
    paddingVertical: 4,
    paddingHorizontal: 8,
    borderRadius: 12,
  },
  levelText: {
    fontSize: Typography.fontSize.xs,
    color: currentColors.accent,
    fontWeight: Typography.fontWeight.semibold,
  },
  progressDots: {
    flexDirection: 'row',
    gap: 4,
  },
  progressDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
});

export default Level3Slide; 
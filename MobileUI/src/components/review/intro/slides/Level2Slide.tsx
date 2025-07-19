import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { MaterialCommunityIcons } from '@expo/vector-icons';

import { currentColors, Typography } from '@/src/constants';

interface Level2SlideProps {
  showTypingDemo: boolean;
  typedText: string;
  onStartTypingDemo: () => void;
}

export const Level2Slide = ({ showTypingDemo, typedText, onStartTypingDemo }: Level2SlideProps) => {
  return (
    <View style={styles.container}>
      {/* Instructions */}
      <View style={styles.instructionsContainer}>
        <LinearGradient
          colors={[currentColors.primary, currentColors.secondary]}
          style={styles.gradientCard}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
        >
          <View style={styles.cardHeader}>
            <MaterialCommunityIcons name="message-text" size={24} color="#fff" />
            <Text style={styles.cardTitle}>Expression Challenge</Text>
          </View>
          <Text style={styles.cardDescription}>
            "Explain how useState works and why it's useful in your own words."
          </Text>
        </LinearGradient>

        <View style={styles.yourTurnSection}>
          <View style={styles.sectionHeader}>
            <MaterialCommunityIcons name="star" size={20} color="#FFB800" />
            <Text style={styles.sectionTitle}>Your Turn:</Text>
          </View>

          {[
            { icon: 'message-text', text: 'Explain in your own words' },
            { icon: 'brain', text: 'AI evaluates your understanding' },
            { icon: 'target', text: 'Receive personalized feedback' },
            { icon: 'sparkles', text: 'Deepen your comprehension' }
          ].map((item, index) => (
            <View key={index} style={styles.featureItem}>
              <View style={styles.featureIcon}>
                <MaterialCommunityIcons name={item.icon} size={16} color={currentColors.secondary} />
              </View>
              <Text style={styles.featureText}>{item.text}</Text>
            </View>
          ))}
        </View>
      </View>

      {/* Interactive Demo */}
      <View style={styles.demoContainer}>
        <View style={styles.demoHeader}>
          <View style={styles.userIcon}>
            <MaterialCommunityIcons name="account" size={32} color={currentColors.secondary} />
          </View>
          <Text style={styles.demoTitle}>Your Explanation</Text>
        </View>

        <View style={styles.typingContainer}>
          <View style={styles.typingStatus}>
            <View style={styles.typingDot} />
            <Text style={styles.typingText}>Typing...</Text>
          </View>

          <TouchableOpacity
            style={styles.typingArea}
            onPress={onStartTypingDemo}
            disabled={showTypingDemo}
          >
            {!showTypingDemo ? (
              <View style={styles.startTyping}>
                <MaterialCommunityIcons name="message-text" size={32} color={currentColors.secondary} />
                <Text style={styles.startTypingText}>Click to see typing demo</Text>
              </View>
            ) : (
              <View style={styles.typedContent}>
                <Text style={styles.typedText}>{typedText}</Text>
                <View style={styles.cursor} />
              </View>
            )}
          </TouchableOpacity>
        </View>

        <View style={styles.footer}>
          <View style={styles.levelBadge}>
            <Text style={styles.levelText}>Level 2: Expression</Text>
          </View>
          <View style={styles.analysisStatus}>
            <MaterialCommunityIcons name="clock" size={12} color={currentColors.secondary} />
            <Text style={styles.analysisText}>AI Analysis in progress...</Text>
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
    padding: 20,
    borderRadius: 12,
    marginBottom: 24,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 16,
  },
  cardTitle: {
    fontSize: Typography.fontSize.lg,
    fontWeight: Typography.fontWeight.semibold,
    color: '#fff',
  },
  cardDescription: {
    fontSize: Typography.fontSize.base,
    color: 'rgba(255, 255, 255, 0.9)',
    lineHeight: 24,
  },
  yourTurnSection: {
    gap: 12,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 8,
  },
  sectionTitle: {
    fontSize: Typography.fontSize.xl,
    fontWeight: Typography.fontWeight.semibold,
    color: currentColors.text,
  },
  featureItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 8,
  },
  featureIcon: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: `${currentColors.secondary}20`,
    alignItems: 'center',
    justifyContent: 'center',
  },
  featureText: {
    fontSize: Typography.fontSize.base,
    color: currentColors.secondary,
  },
  demoContainer: {
    backgroundColor: currentColors.card,
    borderRadius: 12,
    padding: 24,
    gap: 20,
  },
  demoHeader: {
    alignItems: 'center',
    marginBottom: 16,
  },
  userIcon: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: `${currentColors.secondary}20`,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  demoTitle: {
    fontSize: Typography.fontSize.xl,
    fontWeight: Typography.fontWeight.bold,
    color: currentColors.text,
  },
  typingContainer: {
    backgroundColor: currentColors.background,
    borderRadius: 8,
    padding: 16,
  },
  typingStatus: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 12,
  },
  typingDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: '#22C55E',
  },
  typingText: {
    fontSize: Typography.fontSize.xs,
    color: currentColors.secondary,
    fontWeight: Typography.fontWeight.medium,
  },
  typingArea: {
    minHeight: 100,
    backgroundColor: currentColors.card,
    borderRadius: 8,
    borderWidth: 2,
    borderStyle: 'dashed',
    borderColor: currentColors.border,
    padding: 16,
  },
  startTyping: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  startTypingText: {
    fontSize: Typography.fontSize.sm,
    color: currentColors.secondary,
    marginTop: 8,
  },
  typedContent: {
    flex: 1,
  },
  typedText: {
    fontSize: Typography.fontSize.base,
    color: currentColors.text,
    lineHeight: 24,
  },
  cursor: {
    width: 2,
    height: 20,
    backgroundColor: currentColors.primary,
    marginLeft: 4,
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: currentColors.border,
  },
  levelBadge: {
    backgroundColor: `${currentColors.secondary}20`,
    paddingVertical: 4,
    paddingHorizontal: 12,
    borderRadius: 12,
  },
  levelText: {
    fontSize: Typography.fontSize.xs,
    color: currentColors.secondary,
    fontWeight: Typography.fontWeight.semibold,
  },
  analysisStatus: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  analysisText: {
    fontSize: Typography.fontSize.xs,
    color: currentColors.secondary,
  },
});

export default Level2Slide; 
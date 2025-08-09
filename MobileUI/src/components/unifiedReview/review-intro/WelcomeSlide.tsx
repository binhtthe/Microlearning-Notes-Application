import React from 'react';
import {
  View,
  Text,
  StyleSheet
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { currentColors } from '@/src/constants';

interface WelcomeSlideProps {
  atomsCount: number;
}

export default function WelcomeSlide({ atomsCount }: WelcomeSlideProps) {
  return (
    <View style={styles.container}>
      {/* Hero Section */}
      <View style={styles.heroSection}>
        <View style={styles.iconContainer}>
          <Ionicons name="school" size={48} color={currentColors.primary} />
        </View>
        <Text style={styles.subtitle}>
          Experience the power of scientifically-designed spaced repetition that transforms passive reading into active knowledge mastery
        </Text>
      </View>

      {/* Key Features */}
      <View style={styles.featuresSection}>
        <Text style={styles.featuresTitle}>What Makes It Special</Text>

        <View style={styles.featuresList}>
          <View style={styles.featureItem}>
            <View style={styles.featureIcon}>
              <Ionicons name="bulb" size={20} color="#8B5CF6" />
            </View>
            <View style={styles.featureContent}>
              <Text style={styles.featureTitle}>Adaptive Learning</Text>
              <Text style={styles.featureDesc}>AI adjusts to your pace</Text>
            </View>
          </View>

          <View style={styles.featureItem}>
            <View style={styles.featureIcon}>
              <Ionicons name="refresh" size={20} color="#EC4899" />
            </View>
            <View style={styles.featureContent}>
              <Text style={styles.featureTitle}>Spaced Repetition</Text>
              <Text style={styles.featureDesc}>Scientifically proven method</Text>
            </View>
          </View>

          <View style={styles.featureItem}>
            <View style={styles.featureIcon}>
              <Ionicons name="trending-up" size={20} color="#10B981" />
            </View>
            <View style={styles.featureContent}>
              <Text style={styles.featureTitle}>Progressive Mastery</Text>
              <Text style={styles.featureDesc}>From recognition to application</Text>
            </View>
          </View>
        </View>
      </View>

      {/* Session Preview */}
      {atomsCount > 0 && (
        <View style={styles.sessionPreview}>
          <Text style={styles.previewText}>
            {atomsCount} learning atoms ready for your session
          </Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    width: '100%',
    paddingHorizontal: 20,
    paddingVertical: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },

  // Hero Section
  heroSection: {
    alignItems: 'center',
    marginBottom: 50,
  },
  iconContainer: {
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: `${currentColors.primary}15`,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 24,
  },
  title: {
    fontSize: 32,
    fontWeight: '700',
    color: currentColors.text,
    textAlign: 'center',
    marginBottom: 12,
  },
  subtitle: {
    fontSize: 16,
    color: currentColors.text,
    opacity: 0.7,
    textAlign: 'center',
    lineHeight: 24,
    paddingHorizontal: 10,
  },

  // Features Section
  featuresSection: {
    width: '100%',
    marginBottom: 40,
  },
  featuresTitle: {
    fontSize: 20,
    fontWeight: '600',
    color: currentColors.text,
    textAlign: 'center',
    marginBottom: 24,
  },
  featuresList: {
    gap: 16,
  },
  featureItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: currentColors.card,
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
    borderColor: `${currentColors.primary}10`,
  },
  featureIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: `${currentColors.primary}15`,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 16,
  },
  featureContent: {
    flex: 1,
  },
  featureTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: currentColors.text,
    marginBottom: 2,
  },
  featureDesc: {
    fontSize: 14,
    color: currentColors.text,
    opacity: 0.6,
  },

  // Session Preview
  sessionPreview: {
    backgroundColor: `${currentColors.primary}10`,
    borderRadius: 12,
    padding: 16,
    width: '100%',
    alignItems: 'center',
  },
  previewText: {
    fontSize: 14,
    color: currentColors.primary,
    fontWeight: '500',
    textAlign: 'center',
  },
});
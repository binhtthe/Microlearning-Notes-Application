import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { currentColors } from '@/src/constants';

interface ReadySlideProps {
  atomsCount: number;
  estimatedTime: number;
  onStartReview: () => void;
  isStarting: boolean;
}

export default function ReadySlide({
  atomsCount,
  estimatedTime
}: ReadySlideProps) {
  return (
    <ScrollView style={styles.container} showsVerticalScrollIndicator={false}>
      <View style={styles.content}>
        {/* Hero Section */}
        <View style={styles.heroSection}>
          <View style={styles.heroIcon}>
            <Ionicons name="rocket" size={32} color={currentColors.primary} />
          </View>
          <Text style={styles.heroSubtitle}>
            Everything is set up for your personalized learning experience. Let's transform your knowledge into true mastery!
          </Text>
        </View>

        {/* Learning Path */}
        <View style={styles.pathContainer}>
          <Text style={styles.pathTitle}>Your Learning Path</Text>
          <View style={styles.pathFlow}>
            <View style={styles.pathStep}>
              <View style={[styles.stepIcon, { backgroundColor: '#8B5CF6' }]}>
                <Ionicons name="eye" size={18} color="white" />
              </View>
              <Text style={styles.stepLabel}>Recognition</Text>
            </View>

            <View style={styles.pathArrow}>
              <Ionicons name="arrow-forward" size={16} color={currentColors.text} opacity={0.4} />
            </View>

            <View style={styles.pathStep}>
              <View style={[styles.stepIcon, { backgroundColor: '#EC4899' }]}>
                <Ionicons name="chatbubble" size={18} color="white" />
              </View>
              <Text style={styles.stepLabel}>Expression</Text>
            </View>

            <View style={styles.pathArrow}>
              <Ionicons name="arrow-forward" size={16} color={currentColors.text} opacity={0.4} />
            </View>

            <View style={styles.pathStep}>
              <View style={[styles.stepIcon, { backgroundColor: '#EF4444' }]}>
                <Ionicons name="code-working" size={18} color="white" />
              </View>
              <Text style={styles.stepLabel}>Application</Text>
            </View>
          </View>
        </View>

        {/* Learning Tips */}
        <View style={styles.tipsContainer}>
          <View style={styles.tipHeader}>
            <Ionicons name="bulb" size={20} color="#D97706" />
            <Text style={styles.tipTitle}>Learning Tips</Text>
          </View>
          <View style={styles.tipsList}>
            <View style={styles.tipItem}>
              <Text style={styles.tipBullet}>•</Text>
              <Text style={styles.tipText}>Take your time - there's no rush to perfect everything</Text>
            </View>
            <View style={styles.tipItem}>
              <Text style={styles.tipBullet}>•</Text>
              <Text style={styles.tipText}>Focus on understanding rather than memorization</Text>
            </View>
            <View style={styles.tipItem}>
              <Text style={styles.tipBullet}>•</Text>
              <Text style={styles.tipText}>The system adapts to your learning pace automatically</Text>
            </View>
          </View>
        </View>

        {/* Error Message for No Atoms */}
        {atomsCount === 0 && (
          <View style={styles.noAtomsMessage}>
            <Ionicons name="information-circle" size={24} color="#F59E0B" />
            <Text style={styles.noAtomsText}>
              No atoms available. Create some notes first!
            </Text>
          </View>
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    width: '100%',
  },
  content: {
    padding: 20,
    width: '100%',
    alignItems: 'center',
  },

  // Hero Section
  heroSection: {
    alignItems: 'center',
    marginBottom: 40,
    paddingTop: 20,
  },
  heroIcon: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: `${currentColors.primary}15`,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 20,
  },
  heroTitle: {
    fontSize: 28,
    fontWeight: '700',
    color: currentColors.text,
    textAlign: 'center',
    marginBottom: 8,
  },
  heroSubtitle: {
    fontSize: 16,
    color: currentColors.text,
    opacity: 0.7,
    textAlign: 'center',
    lineHeight: 22,
  },

  // Learning Path
  pathContainer: {
    width: '100%',
    marginBottom: 40,
  },
  pathTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: currentColors.text,
    textAlign: 'center',
    marginBottom: 24,
  },
  pathFlow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 10,
  },
  pathStep: {
    alignItems: 'center',
    flex: 1,
  },
  stepIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  stepLabel: {
    fontSize: 12,
    fontWeight: '500',
    color: currentColors.text,
    textAlign: 'center',
  },
  pathArrow: {
    marginHorizontal: 8,
  },

  // Learning Tips
  tipsContainer: {
    width: '100%',
    backgroundColor: '#FEF3C7',
    borderRadius: 16,
    padding: 20,
    borderWidth: 1,
    borderColor: '#F59E0B',
    marginBottom: 20,
  },
  tipHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
    justifyContent: 'center',
  },
  tipTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#92400E',
    marginLeft: 8,
  },
  tipsList: {
    gap: 12,
  },
  tipItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  tipBullet: {
    fontSize: 16,
    color: '#D97706',
    fontWeight: 'bold',
    marginRight: 8,
    marginTop: 1,
  },
  tipText: {
    fontSize: 14,
    color: '#92400E',
    lineHeight: 20,
    flex: 1,
  },

  // No Atoms Message
  noAtomsMessage: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FEF3C7',
    borderColor: '#F59E0B',
    borderWidth: 1,
    borderRadius: 12,
    padding: 16,
  },
  noAtomsText: {
    fontSize: 14,
    color: '#92400E',
    fontWeight: '500',
    marginLeft: 12,
    flex: 1,
  },
});
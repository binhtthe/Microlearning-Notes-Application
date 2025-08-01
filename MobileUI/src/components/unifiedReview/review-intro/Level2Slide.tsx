import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Dimensions
} from 'react-native';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { currentColors } from '@/src/constants';

interface Level2SlideProps {
  showTypingDemo: boolean;
  typedText: string;
  onStartTypingDemo: () => void;
}

const { width } = Dimensions.get('window');

export default function Level2Slide({
  showTypingDemo,
  typedText,
  onStartTypingDemo
}: Level2SlideProps) {
  const steps = [
    { icon: 'chatbubble', text: 'Explain in your own words', color: '#EC4899' },
    { icon: 'checkmark-circle', text: 'AI evaluates your understanding', color: '#8B5CF6' },
    { icon: 'radio-button-on', text: 'Receive personalized feedback', color: '#10B981' },
    { icon: 'sparkles', text: 'Deepen your comprehension', color: '#F59E0B' }
  ];

  return (
    <ScrollView style={styles.container} showsVerticalScrollIndicator={false}>
      <View style={styles.content}>
        {/* Header Card */}
        <View style={styles.headerCard}>
          <View style={styles.headerIconContainer}>
            <Ionicons name="chatbubble" size={24} color="white" />
          </View>
          <View style={styles.headerContent}>
            <Text style={styles.headerTitle}>Expression Challenge</Text>
            <Text style={styles.headerSubtitle}>
              Now it's your turn to explain the concept in your own words. Show us you truly understand it!
            </Text>
          </View>
        </View>

        {/* Steps Section */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Ionicons name="star" size={20} color="#F59E0B" />
            <Text style={styles.sectionTitle}>Your Turn:</Text>
          </View>

          <View style={styles.stepsList}>
            {steps.map((step, index) => (
              <View key={index} style={styles.stepItem}>
                <View style={[styles.stepIcon, { backgroundColor: `${step.color}20` }]}>
                  <Ionicons name={step.icon as any} size={16} color={step.color} />
                </View>
                <Text style={styles.stepText}>{step.text}</Text>
              </View>
            ))}
          </View>
        </View>

        {/* Interactive Demo Section */}
        <View style={styles.demoSection}>
          <View style={styles.demoHeader}>
            <View style={styles.demoIconContainer}>
              <Ionicons name="person-circle" size={32} color={currentColors.primary} />
            </View>
            <Text style={styles.demoTitle}>Your Explanation</Text>
          </View>

          <View style={styles.demoCard}>
            <Text style={styles.demoQuestion}>
              Explain what useState does in React:
            </Text>

            <View style={styles.textInputContainer}>
              {!showTypingDemo ? (
                <TouchableOpacity
                  style={styles.demoButton}
                  onPress={onStartTypingDemo}
                >
                  <Ionicons name="chatbubble-outline" size={24} color={currentColors.primary} />
                  <Text style={styles.demoButtonText}>Click to see typing demo</Text>
                </TouchableOpacity>
              ) : (
                <View style={styles.typingDemo}>
                  <Text style={styles.typedText}>
                    {typedText}
                    <Text style={styles.cursor}>|</Text>
                  </Text>
                </View>
              )}
            </View>

            <View style={styles.demoFooter}>
              <View style={styles.levelBadge}>
                <Text style={styles.levelBadgeText}>Level 2: Expression</Text>
              </View>
              <View style={styles.statusIndicator}>
                <View style={[styles.statusDot, { opacity: 0.3 }]} />
                <View style={styles.statusDot} />
                <View style={[styles.statusDot, { opacity: 0.5 }]} />
              </View>
            </View>
          </View>
        </View>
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
  },
  headerCard: {
    backgroundColor: '#8B5CF6',
    borderRadius: 16,
    padding: 20,
    marginBottom: 24,
    flexDirection: 'row',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 4,
    },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 8,
  },
  headerIconContainer: {
    marginRight: 16,
  },
  headerContent: {
    flex: 1,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: 'white',
    marginBottom: 8,
  },
  headerSubtitle: {
    fontSize: 14,
    color: 'rgba(255, 255, 255, 0.9)',
    lineHeight: 20,
  },
  section: {
    marginBottom: 24,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: currentColors.text,
    marginLeft: 8,
  },
  stepsList: {
    gap: 12,
  },
  stepItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: currentColors.card,
    padding: 16,
    borderRadius: 12,
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 2,
  },
  stepIcon: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  stepText: {
    fontSize: 14,
    color: currentColors.text,
    flex: 1,
  },
  demoSection: {
    marginBottom: 24,
  },
  demoHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
  },
  demoIconContainer: {
    marginRight: 12,
  },
  demoTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: currentColors.text,
  },
  demoCard: {
    backgroundColor: currentColors.card,
    borderRadius: 16,
    padding: 20,
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 4,
    },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 4,
  },
  demoQuestion: {
    fontSize: 16,
    fontWeight: '600',
    color: currentColors.text,
    marginBottom: 16,
    textAlign: 'center',
  },
  textInputContainer: {
    minHeight: 120,
    marginBottom: 16,
  },
  demoButton: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: '#E5E7EB',
    borderStyle: 'dashed',
    borderRadius: 12,
    padding: 20,
    backgroundColor: '#F9FAFB',
  },
  demoButtonText: {
    fontSize: 14,
    color: currentColors.primary,
    marginTop: 8,
    textAlign: 'center',
  },
  typingDemo: {
    backgroundColor: 'white',
    borderRadius: 12,
    padding: 16,
    minHeight: 120,
    borderWidth: 2,
    borderColor: '#E5E7EB',
  },
  typedText: {
    fontSize: 14,
    color: currentColors.text,
    lineHeight: 20,
  },
  cursor: {
    color: '#8B5CF6',
    fontWeight: 'bold',
  },
  demoFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: '#E5E7EB',
  },
  levelBadge: {
    backgroundColor: '#8B5CF620',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
  },
  levelBadgeText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#8B5CF6',
  },
  statusIndicator: {
    flexDirection: 'row',
    gap: 4,
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#8B5CF6',
  },
});
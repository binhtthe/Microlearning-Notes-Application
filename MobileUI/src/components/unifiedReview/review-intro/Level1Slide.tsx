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

const { width } = Dimensions.get('window');

export default function Level1Slide() {
  const questionTypes = [
    { icon: 'checkmark-circle', text: 'Multiple Choice - Select the best answer', color: '#3B82F6' },
    { icon: 'checkmark', text: 'True/False - Verify statements', color: '#10B981' },
    { icon: 'text', text: 'Fill in Blanks - Complete sentences', color: '#F59E0B' },
    { icon: 'flash', text: 'Flashcards - Quick recall practice', color: '#EC4899' },
    { icon: 'link', text: 'Matching - Connect related concepts', color: currentColors.primary }
  ];

  const options = [
    { text: 'Adds state to functional components', correct: true },
    { text: 'Handles HTTP requests', correct: false },
    { text: 'Manages CSS styling', correct: false },
    { text: 'Controls page routing', correct: false }
  ];

  return (
    <ScrollView style={styles.container} showsVerticalScrollIndicator={false}>
      <View style={styles.content}>
        {/* Header Card */}
        <View style={styles.headerCard}>
          <View style={styles.headerIconContainer}>
            <Ionicons name="eye" size={24} color="white" />
          </View>
          <View style={styles.headerContent}>
            <Text style={styles.headerTitle}>Recognition Challenge</Text>
            <Text style={styles.headerSubtitle}>
              "What is the primary purpose of the useState hook in React?"
            </Text>
          </View>
        </View>

        {/* Question Types Section */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Ionicons name="bulb" size={20} color="#F59E0B" />
            <Text style={styles.sectionTitle}>5 Question Types:</Text>
          </View>

          <View style={styles.questionTypesList}>
            {questionTypes.map((type, index) => (
              <View key={index} style={styles.questionTypeItem}>
                <View style={[styles.questionTypeIcon, { backgroundColor: `${type.color}20` }]}>
                  <Ionicons name={type.icon as any} size={16} color={type.color} />
                </View>
                <Text style={styles.questionTypeText}>{type.text}</Text>
              </View>
            ))}
          </View>
        </View>

        {/* Demo Section */}
        <View style={styles.demoSection}>
          <View style={styles.demoHeader}>
            <View style={styles.demoIconContainer}>
              <Ionicons name="play-circle" size={32} color={currentColors.primary} />
            </View>
            <Text style={styles.demoTitle}>Quick Demo</Text>
          </View>

          <View style={styles.demoCard}>
            <Text style={styles.demoQuestion}>
              What is the primary purpose of the useState hook?
            </Text>

            <View style={styles.optionsList}>
              {options.map((option, index) => (
                <TouchableOpacity
                  key={index}
                  style={[
                    styles.optionButton,
                    option.correct && styles.correctOption
                  ]}
                  disabled={true}
                >
                  <View style={[
                    styles.radioButton,
                    option.correct && styles.radioButtonSelected
                  ]}>
                    {option.correct && (
                      <Ionicons name="checkmark" size={12} color="white" />
                    )}
                  </View>
                  <Text style={[
                    styles.optionText,
                    option.correct && styles.correctOptionText
                  ]}>
                    {option.text}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            <View style={styles.demoFooter}>
              <View style={styles.levelBadge}>
                <Text style={styles.levelBadgeText}>Level 1: Recognition</Text>
              </View>
              <View style={styles.statusIndicator}>
                <View style={styles.statusDot} />
                <View style={[styles.statusDot, { opacity: 0.5 }]} />
                <View style={[styles.statusDot, { opacity: 0.3 }]} />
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
    backgroundColor: currentColors.primary,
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
  questionTypesList: {
    gap: 12,
  },
  questionTypeItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: currentColors.card,
    padding: 12,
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
  questionTypeIcon: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  questionTypeText: {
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
  optionsList: {
    gap: 8,
    marginBottom: 16,
  },
  optionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    backgroundColor: 'white',
  },
  correctOption: {
    borderColor: '#10B981',
    backgroundColor: '#F0FDF4',
  },
  radioButton: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: '#D1D5DB',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  radioButtonSelected: {
    borderColor: '#10B981',
    backgroundColor: '#10B981',
  },
  optionText: {
    fontSize: 14,
    color: currentColors.text,
    flex: 1,
  },
  correctOptionText: {
    color: '#065F46',
    fontWeight: '500',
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
    backgroundColor: `${currentColors.primary}20`,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
  },
  levelBadgeText: {
    fontSize: 12,
    fontWeight: '600',
    color: currentColors.primary,
  },
  statusIndicator: {
    flexDirection: 'row',
    gap: 4,
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: currentColors.primary,
  },
});
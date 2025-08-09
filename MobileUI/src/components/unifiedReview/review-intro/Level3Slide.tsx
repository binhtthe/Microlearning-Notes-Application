import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Dimensions
} from 'react-native';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { currentColors } from '@/src/constants';

const { width } = Dimensions.get('window');

export default function Level3Slide() {
  const masterSteps = [
    { icon: 'code-slash', text: 'Solve real-world problems', color: '#EF4444' },
    { icon: 'radio-button-on', text: 'Apply knowledge practically', color: '#F59E0B' },
    { icon: 'construct', text: 'Think like a developer', color: '#8B5CF6' },
    { icon: 'trophy', text: 'Achieve true mastery', color: '#10B981' }
  ];

  return (
    <ScrollView style={styles.container} showsVerticalScrollIndicator={false}>
      <View style={styles.content}>
        {/* Header Card */}
        <View style={styles.headerCard}>
          <View style={styles.headerIconContainer}>
            <Ionicons name="code-slash" size={24} color="white" />
          </View>
          <View style={styles.headerContent}>
            <Text style={styles.headerTitle}>Application Challenge</Text>
            <Text style={styles.headerSubtitle}>
              "Build a counter component using useState. Show the increment and decrement functionality."
            </Text>
          </View>
        </View>

        {/* Master Level Section */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Ionicons name="trophy" size={20} color="#F59E0B" />
            <Text style={styles.sectionTitle}>Master Level:</Text>
          </View>

          <View style={styles.stepsList}>
            {masterSteps.map((step, index) => (
              <View key={index} style={styles.stepItem}>
                <View style={[styles.stepIcon, { backgroundColor: `${step.color}20` }]}>
                  <Ionicons name={step.icon as any} size={16} color={step.color} />
                </View>
                <Text style={styles.stepText}>{step.text}</Text>
              </View>
            ))}
          </View>
        </View>

        {/* Code Demo Section */}
        <View style={styles.demoSection}>
          <View style={styles.demoHeader}>
            <View style={styles.demoIconContainer}>
              <Ionicons name="trophy" size={32} color="#EF4444" />
            </View>
            <Text style={styles.demoTitle}>Code Challenge</Text>
          </View>

          <View style={styles.demoCard}>
            {/* Code Editor Mockup */}
            <View style={styles.codeEditor}>
              <View style={styles.codeHeader}>
                <View style={styles.trafficLights}>
                  <View style={[styles.trafficLight, { backgroundColor: '#EF4444' }]} />
                  <View style={[styles.trafficLight, { backgroundColor: '#F59E0B' }]} />
                  <View style={[styles.trafficLight, { backgroundColor: '#10B981' }]} />
                </View>
                <Text style={styles.fileName}>Counter.jsx</Text>
              </View>

              <View style={styles.codeContent}>
                <Text style={styles.codeLine}>
                  <Text style={styles.codeKeyword}>const</Text>
                  <Text style={styles.codeVariable}> [count, setCount]</Text>
                  <Text style={styles.codeOperator}> = </Text>
                  <Text style={styles.codeFunction}>useState</Text>
                  <Text style={styles.codeParens}>(</Text>
                  <Text style={styles.codeNumber}>0</Text>
                  <Text style={styles.codeParens}>)</Text>
                </Text>

                <Text style={styles.codeLine}>
                  <Text style={styles.codeComment}>// Interactive counter buttons</Text>
                </Text>

                <Text style={styles.codeLine}>
                  <Text style={styles.codeTag}>&lt;button</Text>
                  <Text style={styles.codeAttribute}> onClick</Text>
                  <Text style={styles.codeOperator}>=</Text>
                  <Text style={styles.codeString}>{"() => setCount(count + 1)"}</Text>
                  <Text style={styles.codeTag}>&gt;</Text>
                </Text>
              </View>
            </View>

            {/* Success Message */}
            <View style={styles.successMessage}>
              <Ionicons name="trophy" size={16} color="#10B981" />
              <Text style={styles.successText}>
                Perfect! You've mastered useState implementation.
              </Text>
            </View>

            <View style={styles.demoFooter}>
              <View style={styles.levelBadge}>
                <Text style={styles.levelBadgeText}>Level 3: Application</Text>
              </View>
              <View style={styles.statusIndicator}>
                <View style={[styles.statusDot, { opacity: 0.3 }]} />
                <View style={[styles.statusDot, { opacity: 0.5 }]} />
                <View style={styles.statusDot} />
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
    backgroundColor: '#EF4444',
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
  codeEditor: {
    backgroundColor: '#1F2937',
    borderRadius: 12,
    overflow: 'hidden',
    marginBottom: 16,
  },
  codeHeader: {
    backgroundColor: '#374151',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  trafficLights: {
    flexDirection: 'row',
    gap: 4,
    marginRight: 12,
  },
  trafficLight: {
    width: 12,
    height: 12,
    borderRadius: 6,
  },
  fileName: {
    fontSize: 12,
    color: '#9CA3AF',
  },
  codeContent: {
    padding: 16,
  },
  codeLine: {
    fontSize: 12,
    lineHeight: 18,
    marginBottom: 4,
  },
  codeKeyword: {
    color: '#3B82F6',
    fontWeight: 'bold',
  },
  codeVariable: {
    color: '#FBBF24',
  },
  codeOperator: {
    color: '#10B981',
  },
  codeFunction: {
    color: '#8B5CF6',
  },
  codeParens: {
    color: '#F3F4F6',
  },
  codeNumber: {
    color: '#F59E0B',
  },
  codeComment: {
    color: '#6B7280',
    fontStyle: 'italic',
  },
  codeTag: {
    color: '#EF4444',
  },
  codeAttribute: {
    color: '#10B981',
  },
  codeString: {
    color: '#FBBF24',
  },
  successMessage: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F0FDF4',
    borderColor: '#10B981',
    borderWidth: 1,
    borderRadius: 8,
    padding: 12,
    marginBottom: 16,
  },
  successText: {
    fontSize: 12,
    color: '#065F46',
    fontWeight: '500',
    marginLeft: 8,
    flex: 1,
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
    backgroundColor: '#EF444420',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
  },
  levelBadgeText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#EF4444',
  },
  statusIndicator: {
    flexDirection: 'row',
    gap: 4,
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#EF4444',
  },
});
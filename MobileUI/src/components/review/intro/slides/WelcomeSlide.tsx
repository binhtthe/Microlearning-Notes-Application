import React from 'react';
import { View, Text, StyleSheet, Animated } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { MaterialCommunityIcons } from '@expo/vector-icons';

import { currentColors, Typography } from '@/src/constants';

interface WelcomeSlideProps {
  atomsCount: number;
  bounceAnim: Animated.Value;
}

export const WelcomeSlide = ({ atomsCount, bounceAnim }: WelcomeSlideProps) => {
  return (
    <View style={styles.container}>
      {/* Animated Brain Icon */}
      <View style={styles.iconContainer}>
        <LinearGradient
          colors={[currentColors.primary, currentColors.secondary]}
          style={styles.gradientBackground}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
        />
        <Animated.View style={[styles.brainContainer, {
          transform: [{ scale: bounceAnim }]
        }]}>
          <MaterialCommunityIcons name="brain" size={48} color="#fff" />
          <View style={styles.sparkle}>
            <MaterialCommunityIcons name="star-four-points" size={16} color="#fff" />
          </View>
        </Animated.View>
      </View>

      <View style={styles.content}>
        <LinearGradient
          colors={[currentColors.primary, currentColors.secondary]}
          style={styles.titleGradient}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
        >
          <Text style={styles.title}>Transform Learning Into Mastery</Text>
        </LinearGradient>
        
        <Text style={styles.subtitle}>
          Experience scientifically-designed spaced repetition that adapts to your learning pace and transforms passive reading into active knowledge mastery
        </Text>

        {/* Statistics Cards */}
        <View style={styles.statsContainer}>
          <View style={styles.statCard}>
            <MaterialCommunityIcons name="target" size={24} color={currentColors.primary} />
            <View>
              <Text style={styles.statNumber}>{atomsCount}</Text>
              <Text style={styles.statLabel}>Atoms Ready</Text>
            </View>
          </View>

          <View style={styles.statCard}>
            <MaterialCommunityIcons name="lightning-bolt" size={24} color={currentColors.secondary} />
            <View>
              <Text style={styles.statNumber}>3</Text>
              <Text style={styles.statLabel}>Learning Levels</Text>
            </View>
          </View>

          <View style={styles.statCard}>
            <MaterialCommunityIcons name="clock" size={24} color={currentColors.primary} />
            <View>
              <Text style={styles.statNumber}>~15</Text>
              <Text style={styles.statLabel}>Min Session</Text>
            </View>
          </View>
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 30,
  },
  iconContainer: {
    width: 160,
    height: 160,
    marginBottom: 32,
    position: 'relative',
  },
  gradientBackground: {
    position: 'absolute',
    width: '100%',
    height: '100%',
    borderRadius: 80,
    opacity: 0.2,
  },
  brainContainer: {
    width: '100%',
    height: '100%',
    backgroundColor: 'white',
    borderRadius: 80,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: currentColors.primary,
    shadowOffset: {
      width: 0,
      height: 4,
    },
    shadowOpacity: 0.3,
    shadowRadius: 4.65,
    elevation: 8,
  },
  sparkle: {
    position: 'absolute',
    top: -8,
    right: -8,
    backgroundColor: '#FFB800',
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: {
    alignItems: 'center',
  },
  titleGradient: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 8,
    marginBottom: 16,
  },
  title: {
    fontSize: Typography.fontSize['2xl'],
    fontWeight: Typography.fontWeight.bold,
    color: '#fff',
    textAlign: 'center',
  },
  subtitle: {
    fontSize: Typography.fontSize.base,
    color: currentColors.secondary,
    textAlign: 'center',
    marginBottom: 32,
    lineHeight: 24,
  },
  statsContainer: {
    width: '100%',
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 16,
  },
  statCard: {
    flex: 1,
    backgroundColor: 'rgba(255, 255, 255, 0.5)',
    borderRadius: 12,
    padding: 12,
    marginHorizontal: 4,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderColor: currentColors.border,
  },
  statNumber: {
    fontSize: Typography.fontSize.lg,
    fontWeight: Typography.fontWeight.bold,
    color: currentColors.text,
  },
  statLabel: {
    fontSize: Typography.fontSize.xs,
    color: currentColors.secondary,
  },
});

export default WelcomeSlide; 
import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Alert,
  StatusBar,
  ActivityIndicator
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { ThemedText, ThemedView } from '@/src/components/shared/common';
import { currentColors } from '@/src/constants';
import { useAuth } from '@/src/context/AuthContext';
import { unifiedReviewService } from '@/src/services/api/unifiedReviewService';

// Import slide components
import WelcomeSlide from '@/src/components/unifiedReview/review-intro/WelcomeSlide';
import Level1Slide from '@/src/components/unifiedReview/review-intro/Level1Slide';
import Level2Slide from '@/src/components/unifiedReview/review-intro/Level2Slide';
import Level3Slide from '@/src/components/unifiedReview/review-intro/Level3Slide';
import ReadySlide from '@/src/components/unifiedReview/review-intro/ReadySlide';

export default function ReviewIntroPage() {
  const insets = useSafeAreaInsets();
  const { user } = useAuth();

  const [loading, setLoading] = useState(false);
  const [atomsCount, setAtomsCount] = useState(0);
  const [currentSlide, setCurrentSlide] = useState(0);
  const [showTypingDemo, setShowTypingDemo] = useState(false);
  const [typedText, setTypedText] = useState('');
  const [showInteractionHints, setShowInteractionHints] = useState(true);

  // Typing animation for demonstrations
  const typeText = (text: string, speed = 50) => {
    setTypedText('');
    let i = 0;
    const timer = setInterval(() => {
      if (i < text.length) {
        setTypedText(text.substring(0, i + 1));
        i++;
      } else {
        clearInterval(timer);
      }
    }, speed);
    return timer;
  };

  useEffect(() => {
    const fetchAtomsCount = async () => {
      try {
        if (!user?.userid) return;
        const metadata = await unifiedReviewService.getTodayReviewAtoms(user.userid, 20);
        setAtomsCount(metadata?.totalCount || 0);
      } catch (error) {
        console.error('Error fetching atoms count:', error);
      }
    };

    fetchAtomsCount();
  }, [user]);

  // Auto-advance demo for certain slides
  useEffect(() => {
    if (currentSlide === 2 && showTypingDemo) {
      const timer = setTimeout(() => {
        typeText("useState helps me manage state in functional components. It returns an array with the current value and a setter function, making it easy to track changes in my component's data.");
      }, 1000);
      return () => clearTimeout(timer);
    }
  }, [currentSlide, showTypingDemo]);

  // Auto-hide interaction hints after 5 seconds
  useEffect(() => {
    if (showInteractionHints) {
      const timer = setTimeout(() => {
        setShowInteractionHints(false);
      }, 5000);
      return () => clearTimeout(timer);
    }
  }, [showInteractionHints]);

  // Handle start review
  const handleStartReview = async () => {
    try {
      setLoading(true);

      if (!user?.userid) {
        Alert.alert('Error', 'Please log in to start reviewing');
        return;
      }

      console.log('🚀 Starting unified review session from intro page...');

      // Check if we have an existing session to resume
      console.log('🔍 Checking for existing session to resume...');
      const existingSessionCheck = await unifiedReviewService.checkForExistingSession(user.userid);

      if (existingSessionCheck.hasSession && existingSessionCheck.sessionData) {
        console.log('✅ Found existing session to resume:', existingSessionCheck.sessionData.sessionId);

        // Resume the existing session directly
        router.push(`/unifiedReview/session?sessionId=${existingSessionCheck.sessionData.sessionId}`);
        console.log('✅ Existing session resumed successfully');
        return;
      }

      // No existing session, create a new one
      console.log('🆕 No existing session found, creating new session...');
      const sessionData = await unifiedReviewService.startUnifiedSession(user.userid, 15);

      console.log('✅ New session created:', sessionData.sessionId);

      // Navigate to the session
      router.push(`/unifiedReview/session?sessionId=${sessionData.sessionId}`);

      console.log('✅ Review session started successfully');
    } catch (error) {
      console.error('❌ Error starting review:', error);
      Alert.alert('Error', 'Failed to start review session. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const slides = [
    {
      id: 0,
      title: "Welcome to Recall Studio! 🧠",
      subtitle: "Master your knowledge through our 3-level learning system",
      showProgress: false,
      content: <WelcomeSlide atomsCount={atomsCount} />
    },
    {
      id: 1,
      title: "Level 1: Recognition 💡",
      subtitle: "Can you remember the key concepts?",
      showProgress: true,
      progress: 33,
      content: <Level1Slide />
    },
    {
      id: 2,
      title: "Level 2: Expression ⭐",
      subtitle: "Can you explain it in your own words?",
      showProgress: true,
      progress: 66,
      content: (
        <Level2Slide
          showTypingDemo={showTypingDemo}
          typedText={typedText}
          onStartTypingDemo={() => setShowTypingDemo(true)}
        />
      )
    },
    {
      id: 3,
      title: "Level 3: Application 🏆",
      subtitle: "Can you use it in real situations?",
      showProgress: true,
      progress: 100,
      content: <Level3Slide />
    },
    {
      id: 4,
      title: "Ready to Begin? 🚀",
      subtitle: "Your personalized learning journey awaits",
      showProgress: false,
      content: (
        <ReadySlide
          atomsCount={atomsCount}
          estimatedTime={15}
          onStartReview={handleStartReview}
          isStarting={loading}
        />
      )
    }
  ];

  const nextSlide = useCallback(() => {
    if (currentSlide < slides.length - 1) {
      setCurrentSlide(currentSlide + 1);
      setShowInteractionHints(true);
      setShowTypingDemo(false);
      setTypedText('');
    }
  }, [currentSlide, slides.length]);

  const prevSlide = useCallback(() => {
    if (currentSlide > 0) {
      setCurrentSlide(currentSlide - 1);
      setShowInteractionHints(true);
      setShowTypingDemo(false);
      setTypedText('');
    }
  }, [currentSlide]);

  const currentSlideData = slides[currentSlide];

  return (
    <ThemedView style={[styles.container, { paddingTop: insets.top }]}>
      <StatusBar barStyle="dark-content" backgroundColor={currentColors.background} />

      {/* Header - Same style as atom detail page */}
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => router.back()}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
        >
          <Ionicons name="chevron-back" size={24} color={currentColors.text} />
        </TouchableOpacity>
        <ThemedText style={styles.headerTitle}>Review Intro</ThemedText>
        <View style={styles.headerRight}>
          {atomsCount > 0 && currentSlide === slides.length - 1 && (
            <TouchableOpacity
              style={styles.startReviewButton}
              onPress={handleStartReview}
              disabled={loading}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            >
              {loading ? (
                <ActivityIndicator size="small" color={currentColors.primary} />
              ) : (
                <Ionicons name="play-circle" size={24} color={currentColors.primary} />
              )}
            </TouchableOpacity>
          )}
        </View>
      </View>

      {/* Slide Info Header */}
      <View style={styles.slideInfoHeader}>
        <Text style={styles.slideTitle}>{currentSlideData.title}</Text>
        <Text style={styles.slideSubtitle}>{currentSlideData.subtitle}</Text>

        {/* Progress Bar (for learning slides) */}
        {currentSlideData.showProgress && (
          <View style={styles.progressContainer}>
            <View style={styles.progressBar}>
              <View
                style={[
                  styles.progressFill,
                  { width: `${currentSlideData.progress || 0}%` as any }
                ]}
              />
            </View>
            <Text style={styles.progressText}>
              {currentSlideData.progress}%
            </Text>
          </View>
        )}
      </View>

      {/* Main Content */}
      <View style={styles.content}>
        {/* Error Message for No Atoms */}
        {atomsCount === 0 && currentSlide === slides.length - 1 && (
          <View style={styles.errorMessage}>
            <Ionicons name="bulb" size={20} color="#F59E0B" />
            <Text style={styles.errorText}>
              No atoms available for review. Create some notes first to start your learning journey!
            </Text>
          </View>
        )}

        {/* Current Slide Content */}
        <View style={styles.slideContainer}>
          {currentSlideData.content}
        </View>
      </View>

      {/* Navigation Controls */}
      <View style={styles.navigationContainer}>
        {/* Previous Button */}
        <TouchableOpacity
          style={[styles.navButton, currentSlide === 0 && styles.navButtonDisabled]}
          onPress={prevSlide}
          disabled={currentSlide === 0}
        >
          <Ionicons
            name="chevron-back"
            size={24}
            color={currentSlide === 0 ? currentColors.muted : currentColors.primary}
          />
        </TouchableOpacity>

        {/* Slide Indicators */}
        <View style={styles.indicators}>
          {slides.map((_, index) => (
            <TouchableOpacity
              key={index}
              style={[
                styles.indicator,
                index === currentSlide && styles.indicatorActive
              ]}
              onPress={() => {
                setCurrentSlide(index);
                setShowInteractionHints(true);
                setShowTypingDemo(false);
                setTypedText('');
              }}
            />
          ))}
        </View>

        {/* Next Button */}
        <TouchableOpacity
          style={[styles.navButton, currentSlide === slides.length - 1 && styles.navButtonDisabled]}
          onPress={nextSlide}
          disabled={currentSlide === slides.length - 1}
        >
          <Ionicons
            name="chevron-forward"
            size={24}
            color={currentSlide === slides.length - 1 ? currentColors.muted : currentColors.primary}
          />
        </TouchableOpacity>
      </View>

      {/* Interaction Hint */}
      {showInteractionHints && currentSlide < slides.length - 1 && (
        <View style={styles.interactionHint}>
          <View style={styles.hintBubble}>
            <Text style={styles.hintText}>Swipe or tap arrows to navigate</Text>
            <Ionicons name="arrow-forward" size={16} color={currentColors.text} />
          </View>
        </View>
      )}
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: currentColors.background,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
    paddingHorizontal: 20,
  },
  backButton: {
    padding: 8,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    flex: 1,
    textAlign: 'center',
  },
  headerRight: {
    width: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  startReviewButton: {
    padding: 8,
  },
  slideInfoHeader: {
    alignItems: 'center',
    paddingHorizontal: 20,
    marginBottom: 16,
  },
  slideTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: currentColors.text,
    textAlign: 'center',
    marginBottom: 4,
  },
  slideSubtitle: {
    fontSize: 14,
    color: currentColors.text,
    opacity: 0.7,
    textAlign: 'center',
    marginBottom: 16,
  },
  progressContainer: {
    alignItems: 'center',
    marginTop: 8,
  },
  progressBar: {
    width: 80,
    height: 6,
    backgroundColor: '#E5E7EB',
    borderRadius: 3,
    overflow: 'hidden',
    marginBottom: 8,
  },
  progressFill: {
    height: '100%',
    backgroundColor: currentColors.primary,
    borderRadius: 3,
  },
  progressText: {
    fontSize: 12,
    fontWeight: '600',
    color: currentColors.text,
  },
  content: {
    flex: 1,
    position: 'relative',
  },
  errorMessage: {
    position: 'absolute',
    top: 20,
    left: 20,
    right: 20,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FEF3C7',
    borderColor: '#F59E0B',
    borderWidth: 1,
    borderRadius: 12,
    padding: 16,
    zIndex: 10,
  },
  errorText: {
    fontSize: 14,
    color: '#92400E',
    fontWeight: '500',
    marginLeft: 12,
    flex: 1,
  },
  slideContainer: {
    flex: 1,
  },
  navigationContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderTopWidth: 1,
    borderTopColor: `${currentColors.border}20`,
  },
  navButton: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: currentColors.card,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 2,
  },
  navButtonDisabled: {
    opacity: 0.5,
  },
  indicators: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  indicator: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: currentColors.muted,
    opacity: 0.3,
  },
  indicatorActive: {
    backgroundColor: currentColors.primary,
    opacity: 1,
    width: 24,
  },
  interactionHint: {
    position: 'absolute',
    bottom: 100,
    left: 0,
    right: 0,
    alignItems: 'center',
  },
  hintBubble: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.95)',
    borderColor: '#E5E7EB',
    borderWidth: 1,
    borderRadius: 20,
    paddingHorizontal: 16,
    paddingVertical: 8,
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 4,
  },
  hintText: {
    fontSize: 14,
    color: currentColors.text,
    marginRight: 8,
  },
});
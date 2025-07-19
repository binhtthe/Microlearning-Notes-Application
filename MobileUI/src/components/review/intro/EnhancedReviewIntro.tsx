import React, { useState, useEffect, useRef } from 'react';
import {
  StyleSheet,
  View,
  Text,
  TouchableOpacity,
  SafeAreaView,
  ActivityIndicator,
  ScrollView,
  Dimensions,
  Animated,
} from 'react-native';
import { router } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';

import { currentColors, Typography, Shadows } from '@/src/constants';
import { reviewService } from '@/src/services/api/unifiedReviewService';
import { useAuth } from '@/src/context/AuthContext';

// Import existing slide components
import WelcomeSlide from './slides/WelcomeSlide';
import Level1Slide from './slides/Level1Slide';
import Level2Slide from './slides/Level2Slide';
import Level3Slide from './slides/Level3Slide';
import ReadySlide from './slides/ReadySlide';

const { width } = Dimensions.get('window');

interface SlideData {
  id: number;
  title: string;
  subtitle: string;
  progress: number;
  gradient: string[];
  content: () => JSX.Element;
}

export const EnhancedReviewIntro = () => {
  const { getToken, user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [startingSession, setStartingSession] = useState(false);
  const [reviewMetadata, setReviewMetadata] = useState<any>(null);
  const [hasExistingSession, setHasExistingSession] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [currentSlide, setCurrentSlide] = useState(0);
  const [showTypingDemo, setShowTypingDemo] = useState(false);
  const [typedText, setTypedText] = useState('');
  
  const scrollViewRef = useRef<ScrollView>(null);
  const bounceAnim = useRef(new Animated.Value(1)).current;
  const fadeAnim = useRef(new Animated.Value(1)).current;

  const totalAtoms = reviewMetadata?.totalCount || 0;
  const learnedToday = Math.max(0, totalAtoms - (reviewMetadata?.dueAtoms?.length || 0));
  const estimatedTime = reviewMetadata?.estimatedReviewTimeMinutes || 15;

  // Fetch review data
  useEffect(() => {
    const fetchReviewData = async () => {
      try {
        setLoading(true);
        const token = await getToken();
        if (!token || !user?.userid) return;

        const metadata = await reviewService.getTodayReviewAtoms(user.userid, 15);
        setReviewMetadata(metadata);

        const sessionCheck = await reviewService.checkForExistingSession(user.userid);
        setHasExistingSession(sessionCheck.hasSession);
      } catch (error) {
        console.error('Error fetching review data:', error);
        setError('Failed to load review data');
      } finally {
        setLoading(false);
      }
    };

    fetchReviewData();
  }, [getToken, user]);

  // Bounce animation
  useEffect(() => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(bounceAnim, {
          toValue: 1.05,
          duration: 1000,
          useNativeDriver: true,
        }),
        Animated.timing(bounceAnim, {
          toValue: 1,
          duration: 1000,
          useNativeDriver: true,
        }),
      ])
    ).start();
  }, []);

  // Typing animation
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

  // Auto-advance demo for level 2
  useEffect(() => {
    if (currentSlide === 2 && showTypingDemo) {
      const timer = setTimeout(() => {
        typeText("React hooks help me manage state in functional components. useState returns an array with the current value and a setter function, making it easy to track changes in my component's data and create interactive UIs. This hook revolutionizes how we handle state in React applications.");
      }, 1000);
      return () => clearTimeout(timer);
    }
  }, [currentSlide, showTypingDemo]);

  const handleStartReview = async () => {
    setStartingSession(true);
    try {
      const token = await getToken();
      if (!token || !user?.userid) {
        throw new Error('User not authenticated');
      }

      const existingSessionCheck = await reviewService.checkForExistingSession(user.userid);
      
      if (existingSessionCheck.hasSession && existingSessionCheck.sessionData) {
        router.push(`/unifiedReview/session?sessionId=${existingSessionCheck.sessionData.sessionId}`);
        return;
      }

      const sessionResponse = await reviewService.getTodaysSession(user.userid, 15);
      router.push(`/unifiedReview/session?sessionId=${sessionResponse.sessionId}`);
    } catch (error) {
      console.error('Error starting review session:', error);
      setError('Failed to start review session');
    } finally {
      setStartingSession(false);
    }
  };

  const getButtonContent = () => {
    if (startingSession) {
      return {
        text: hasExistingSession ? 'Resuming...' : 'Starting...',
        color: currentColors.primary,
        disabled: true
      };
    }

    if (hasExistingSession) {
      return {
        text: 'Continue Unified Session',
        color: '#3b82f6',
        disabled: false
      };
    }

    return {
      text: 'Start Unified Session',
      color: '#10b981',
      disabled: false
    };
  };

  const buttonContent = getButtonContent();

  // Slide navigation
  const goToSlide = (index: number) => {
    setCurrentSlide(index);
    scrollViewRef.current?.scrollTo({ x: index * width, animated: true });
    
    // Animate transition
    Animated.timing(fadeAnim, {
      toValue: 0,
      duration: 150,
      useNativeDriver: true,
    }).start(() => {
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 300,
        useNativeDriver: true,
      }).start();
    });
  };

  const nextSlide = () => {
    if (currentSlide < slides.length - 1) {
      goToSlide(currentSlide + 1);
    }
  };

  const prevSlide = () => {
    if (currentSlide > 0) {
      goToSlide(currentSlide - 1);
    }
  };

  // Slide definitions using existing components
  const slides: SlideData[] = [
    {
      id: 0,
      title: "Welcome to Recall Studio! 🧠",
      subtitle: "Master your knowledge through our 3-level learning system",
      progress: 0,
      gradient: ['#667eea', '#764ba2'],
      content: () => (
        <WelcomeSlide atomsCount={totalAtoms} bounceAnim={bounceAnim} />
      )
    },
    {
      id: 1,
      title: "Level 1: Recognition 💡",
      subtitle: "Can you remember the key concepts?",
      progress: 25,
      gradient: ['#3b82f6', '#1d4ed8'],
      content: () => (
        <Level1Slide />
      )
    },
    {
      id: 2,
      title: "Level 2: Expression ⭐",
      subtitle: "Can you explain it in your own words?",
      progress: 50,
      gradient: ['#8b5cf6', '#7c3aed'],
      content: () => (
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
      progress: 75,
      gradient: ['#ec4899', '#db2777'],
      content: () => (
        <Level3Slide />
      )
    },
    {
      id: 4,
      title: "Ready to Begin? 🚀",
      subtitle: "Your personalized learning journey awaits",
      progress: 100,
      gradient: ['#10b981', '#059669'],
      content: () => (
        <ReadySlide
          atomsCount={totalAtoms}
          estimatedTime={estimatedTime}
          onStartReview={handleStartReview}
          isStarting={startingSession}
        />
      )
    }
  ];

  if (loading) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={currentColors.primary} />
          <Text style={styles.loadingText}>Loading your review session...</Text>
        </View>
      </SafeAreaView>
    );
  }

  if (error) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.errorContainer}>
          <Ionicons name="warning" size={48} color={currentColors.error} />
          <Text style={styles.errorTitle}>Failed to Load Review</Text>
          <Text style={styles.errorText}>{error}</Text>
          <TouchableOpacity 
            style={styles.retryButton}
            onPress={() => {
              setError(null);
              setLoading(true);
              setTimeout(() => setLoading(false), 1000);
            }}
          >
            <Text style={styles.retryButtonText}>Try Again</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      {/* Header with Progress */}
      <View style={styles.header}>
        <View style={styles.headerContent}>
          <Text style={styles.headerTitle}>{slides[currentSlide].title}</Text>
          <Text style={styles.headerSubtitle}>{slides[currentSlide].subtitle}</Text>
        </View>
        
        {slides[currentSlide].progress > 0 && (
          <View style={styles.progressContainer}>
            <View style={styles.progressBar}>
              <LinearGradient
                colors={slides[currentSlide].gradient}
                style={[
                  styles.progressFill,
                  { width: `${slides[currentSlide].progress}%` }
                ]}
              />
            </View>
            <Text style={styles.progressText}>
              {slides[currentSlide].progress}%
            </Text>
          </View>
        )}
      </View>

      {/* Slides */}
      <ScrollView
        ref={scrollViewRef}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onMomentumScrollEnd={(e) => {
          const offset = e.nativeEvent.contentOffset.x;
          const newSlide = Math.round(offset / width);
          setCurrentSlide(newSlide);
        }}
        scrollEventThrottle={16}
        style={styles.slidesContainer}
      >
        {slides.map((slide) => (
          <Animated.View
            key={slide.id}
            style={[
              styles.slide,
              {
                opacity: fadeAnim,
              }
            ]}
          >
            {slide.content()}
          </Animated.View>
        ))}
      </ScrollView>

      {/* Navigation */}
      <View style={styles.navigation}>
        <TouchableOpacity
          style={[styles.navButton, currentSlide === 0 && styles.navButtonDisabled]}
          onPress={prevSlide}
          disabled={currentSlide === 0}
        >
          <Ionicons name="chevron-back" size={24} color={currentSlide === 0 ? '#ccc' : currentColors.text} />
        </TouchableOpacity>

        <View style={styles.dots}>
          {slides.map((_, index) => (
            <TouchableOpacity
              key={index}
              style={[
                styles.dot,
                currentSlide === index && styles.activeDot,
              ]}
              onPress={() => goToSlide(index)}
            />
          ))}
        </View>

        <TouchableOpacity
          style={[styles.navButton, currentSlide === slides.length - 1 && styles.navButtonDisabled]}
          onPress={nextSlide}
          disabled={currentSlide === slides.length - 1}
        >
          <Ionicons name="chevron-forward" size={24} color={currentSlide === slides.length - 1 ? '#ccc' : currentColors.text} />
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: currentColors.background,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 20,
  },
  loadingText: {
    fontSize: Typography.fontSize.md,
    color: currentColors.secondary,
    marginTop: 16,
  },
  errorContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 20,
  },
  errorTitle: {
    fontSize: Typography.fontSize.lg,
    fontWeight: Typography.fontWeight.bold,
    color: currentColors.text,
    marginTop: 16,
    marginBottom: 8,
  },
  errorText: {
    fontSize: Typography.fontSize.md,
    color: currentColors.secondary,
    textAlign: 'center',
    marginBottom: 20,
  },
  retryButton: {
    backgroundColor: currentColors.primary,
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 8,
  },
  retryButtonText: {
    color: 'white',
    fontSize: Typography.fontSize.md,
    fontWeight: Typography.fontWeight.medium,
  },
  
  // Header
  header: {
    paddingHorizontal: 20,
    paddingVertical: 16,
    backgroundColor: currentColors.card,
    borderBottomWidth: 1,
    borderBottomColor: currentColors.border,
    ...Shadows.small,
  },
  headerContent: {
    marginBottom: 12,
  },
  headerTitle: {
    fontSize: Typography.fontSize.lg,
    fontWeight: Typography.fontWeight.bold,
    color: currentColors.text,
    marginBottom: 4,
  },
  headerSubtitle: {
    fontSize: Typography.fontSize.sm,
    color: currentColors.secondary,
  },
  progressContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  progressBar: {
    flex: 1,
    height: 4,
    backgroundColor: currentColors.border,
    borderRadius: 2,
    overflow: 'hidden',
    marginRight: 12,
  },
  progressFill: {
    height: '100%',
    borderRadius: 2,
  },
  progressText: {
    fontSize: Typography.fontSize.xs,
    color: currentColors.secondary,
    fontWeight: Typography.fontWeight.medium,
  },
  
  // Slides
  slidesContainer: {
    flex: 1,
  },
  slide: {
    width: width,
    flex: 1,
  },
  
  // Navigation
  navigation: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 16,
    backgroundColor: currentColors.card,
    borderTopWidth: 1,
    borderTopColor: currentColors.border,
  },
  navButton: {
    padding: 8,
    borderRadius: 8,
    backgroundColor: currentColors.background,
  },
  navButtonDisabled: {
    opacity: 0.3,
  },
  dots: {
    flexDirection: 'row',
    gap: 8,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: currentColors.border,
  },
  activeDot: {
    width: 24,
    backgroundColor: currentColors.primary,
  },
});

export default EnhancedReviewIntro;
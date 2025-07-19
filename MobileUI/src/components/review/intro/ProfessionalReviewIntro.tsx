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

const { width, height } = Dimensions.get('window');

interface SlideData {
  id: number;
  title: string;
  subtitle: string;
  content: () => JSX.Element;
  backgroundColor?: string;
  gradient?: string[];
}

export const ProfessionalReviewIntro = () => {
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
  const slideAnim = useRef(new Animated.Value(0)).current;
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
        typeText("React hooks help me manage state in functional components. useState returns an array with the current value and a setter function, making it easy to track changes in my component's data and create interactive UIs.");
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
    
    // Animate slide transition
    Animated.parallel([
      Animated.timing(fadeAnim, {
        toValue: 0,
        duration: 200,
        useNativeDriver: true,
      }),
      Animated.timing(slideAnim, {
        toValue: 10,
        duration: 200,
        useNativeDriver: true,
      }),
    ]).start(() => {
      Animated.parallel([
        Animated.timing(fadeAnim, {
          toValue: 1,
          duration: 300,
          useNativeDriver: true,
        }),
        Animated.timing(slideAnim, {
          toValue: 0,
          duration: 300,
          useNativeDriver: true,
        }),
      ]).start();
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

  // Slide definitions
  const slides: SlideData[] = [
    {
      id: 0,
      title: "Welcome to Your Learning Journey! 🧠",
      subtitle: "Master knowledge through our 3-level learning system",
      gradient: ['#667eea', '#764ba2'],
      content: () => (
        <View style={styles.slideContent}>
          <View style={styles.welcomeContainer}>
            <Animated.View style={[
              styles.welcomeIconContainer,
              {
                transform: [
                  {
                    scale: slideAnim.interpolate({
                      inputRange: [0, 10],
                      outputRange: [1, 1.1],
                    }),
                  },
                ],
              }
            ]}>
              <LinearGradient
                colors={['#667eea', '#764ba2']}
                style={styles.welcomeIcon}
              >
                <Ionicons name="school" size={48} color="white" />
              </LinearGradient>
            </Animated.View>
            
            <Text style={styles.welcomeTitle}>Today's Learning Session</Text>
            <Text style={styles.welcomeSubtitle}>
              You have {totalAtoms} atoms ready for review
            </Text>
            
            <View style={styles.statsGrid}>
              <View style={styles.statBox}>
                <Text style={styles.statNumber}>{totalAtoms}</Text>
                <Text style={styles.statLabel}>Total Atoms</Text>
              </View>
              <View style={styles.statBox}>
                <Text style={styles.statNumber}>{learnedToday}</Text>
                <Text style={styles.statLabel}>Learned Today</Text>
              </View>
              <View style={styles.statBox}>
                <Text style={styles.statNumber}>{estimatedTime}</Text>
                <Text style={styles.statLabel}>Minutes</Text>
              </View>
            </View>
          </View>
        </View>
      )
    },
    {
      id: 1,
      title: "Level 1: Recognition 💡",
      subtitle: "Can you remember the key concepts?",
      gradient: ['#3b82f6', '#1d4ed8'],
      content: () => (
        <View style={styles.slideContent}>
          <View style={styles.levelContainer}>
            <LinearGradient
              colors={['#3b82f6', '#1d4ed8']}
              style={styles.levelIconLarge}
            >
              <Text style={styles.levelIconText}>1</Text>
            </LinearGradient>
            
            <Text style={styles.levelTitle}>Recognition Level</Text>
            <Text style={styles.levelDescription}>
              Test your ability to identify and recall key concepts through:
            </Text>
            
            <View style={styles.featuresList}>
              <View style={styles.featureItem}>
                <Ionicons name="checkmark-circle" size={24} color="#3b82f6" />
                <Text style={styles.featureText}>Multiple Choice Questions</Text>
              </View>
              <View style={styles.featureItem}>
                <Ionicons name="checkmark-circle" size={24} color="#3b82f6" />
                <Text style={styles.featureText}>True/False Statements</Text>
              </View>
              <View style={styles.featureItem}>
                <Ionicons name="checkmark-circle" size={24} color="#3b82f6" />
                <Text style={styles.featureText}>Matching Exercises</Text>
              </View>
              <View style={styles.featureItem}>
                <Ionicons name="checkmark-circle" size={24} color="#3b82f6" />
                <Text style={styles.featureText}>Fill in the Blanks</Text>
              </View>
            </View>
            
            <View style={styles.difficultyBadge}>
              <Text style={styles.difficultyText}>Difficulty: Beginner</Text>
            </View>
          </View>
        </View>
      )
    },
    {
      id: 2,
      title: "Level 2: Expression ⭐",
      subtitle: "Can you explain it in your own words?",
      gradient: ['#8b5cf6', '#7c3aed'],
      content: () => (
        <View style={styles.slideContent}>
          <View style={styles.levelContainer}>
            <LinearGradient
              colors={['#8b5cf6', '#7c3aed']}
              style={styles.levelIconLarge}
            >
              <Text style={styles.levelIconText}>2</Text>
            </LinearGradient>
            
            <Text style={styles.levelTitle}>Expression Level</Text>
            <Text style={styles.levelDescription}>
              Demonstrate your understanding by explaining concepts in your own words
            </Text>
            
            <View style={styles.typingDemoContainer}>
              <TouchableOpacity
                style={styles.startDemoButton}
                onPress={() => setShowTypingDemo(true)}
              >
                <Text style={styles.startDemoText}>
                  {showTypingDemo ? 'Demo Active' : 'Start Typing Demo'}
                </Text>
              </TouchableOpacity>
              
              <View style={styles.typingArea}>
                <Text style={styles.typingPrompt}>
                  Explain: "What are React hooks and how do they work?"
                </Text>
                <View style={styles.typingResponse}>
                  <Text style={styles.typedText}>
                    {typedText}
                    <Text style={styles.cursor}>|</Text>
                  </Text>
                </View>
              </View>
            </View>
            
            <View style={styles.difficultyBadge}>
              <Text style={styles.difficultyText}>Difficulty: Intermediate</Text>
            </View>
          </View>
        </View>
      )
    },
    {
      id: 3,
      title: "Level 3: Application 🏆",
      subtitle: "Can you use it in real situations?",
      gradient: ['#ec4899', '#db2777'],
      content: () => (
        <View style={styles.slideContent}>
          <View style={styles.levelContainer}>
            <LinearGradient
              colors={['#ec4899', '#db2777']}
              style={styles.levelIconLarge}
            >
              <Text style={styles.levelIconText}>3</Text>
            </LinearGradient>
            
            <Text style={styles.levelTitle}>Application Level</Text>
            <Text style={styles.levelDescription}>
              Apply your knowledge to solve real-world problems and scenarios
            </Text>
            
            <View style={styles.applicationExamples}>
              <View style={styles.exampleCard}>
                <Ionicons name="code-slash" size={32} color="#ec4899" />
                <Text style={styles.exampleTitle}>Code Challenges</Text>
                <Text style={styles.exampleDescription}>
                  Solve programming problems using the concepts you've learned
                </Text>
              </View>
              
              <View style={styles.exampleCard}>
                <Ionicons name="bulb" size={32} color="#ec4899" />
                <Text style={styles.exampleTitle}>Problem Solving</Text>
                <Text style={styles.exampleDescription}>
                  Apply theoretical knowledge to practical situations
                </Text>
              </View>
            </View>
            
            <View style={styles.difficultyBadge}>
              <Text style={styles.difficultyText}>Difficulty: Advanced</Text>
            </View>
          </View>
        </View>
      )
    },
    {
      id: 4,
      title: "Ready to Begin? 🚀",
      subtitle: "Your personalized learning journey awaits",
      gradient: ['#10b981', '#059669'],
      content: () => (
        <View style={styles.slideContent}>
          <View style={styles.readyContainer}>
            <LinearGradient
              colors={['#10b981', '#059669']}
              style={styles.readyIcon}
            >
              <Ionicons name="rocket" size={48} color="white" />
            </LinearGradient>
            
            <Text style={styles.readyTitle}>All Set!</Text>
            <Text style={styles.readyDescription}>
              You're ready to start your personalized learning journey. 
              Let's begin with your review session!
            </Text>
            
            <View style={styles.sessionSummary}>
              <View style={styles.summaryItem}>
                <Ionicons name="library" size={20} color="#10b981" />
                <Text style={styles.summaryText}>{Math.min(15, totalAtoms)} atoms in session</Text>
              </View>
              <View style={styles.summaryItem}>
                <Ionicons name="time" size={20} color="#10b981" />
                <Text style={styles.summaryText}>~{estimatedTime} minutes</Text>
              </View>
              <View style={styles.summaryItem}>
                <Ionicons name="trophy" size={20} color="#10b981" />
                <Text style={styles.summaryText}>3 difficulty levels</Text>
              </View>
            </View>
            
            <TouchableOpacity
              style={[
                styles.startSessionButton,
                { backgroundColor: buttonContent.color },
                buttonContent.disabled && styles.startSessionButtonDisabled
              ]}
              onPress={handleStartReview}
              disabled={buttonContent.disabled}
            >
              {startingSession ? (
                <ActivityIndicator size="small" color="white" style={styles.buttonIcon} />
              ) : (
                <Ionicons name="play" size={24} color="white" style={styles.buttonIcon} />
              )}
              <Text style={styles.startSessionText}>{buttonContent.text}</Text>
            </TouchableOpacity>
          </View>
        </View>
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
        
        <View style={styles.progressContainer}>
          <View style={styles.progressBar}>
            <LinearGradient
              colors={slides[currentSlide].gradient || ['#667eea', '#764ba2']}
              style={[
                styles.progressFill,
                { width: `${((currentSlide + 1) / slides.length) * 100}%` }
              ]}
            />
          </View>
          <Text style={styles.progressText}>
            {currentSlide + 1} / {slides.length}
          </Text>
        </View>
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
        {slides.map((slide, index) => (
          <Animated.View
            key={slide.id}
            style={[
              styles.slide,
              {
                opacity: fadeAnim,
                transform: [{ translateY: slideAnim }],
              }
            ]}
          >
            <LinearGradient
              colors={slide.gradient || ['#667eea', '#764ba2']}
              style={styles.slideBackground}
            >
              {slide.content()}
            </LinearGradient>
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
  slideBackground: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  slideContent: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 20,
  },
  
  // Welcome Slide
  welcomeContainer: {
    alignItems: 'center',
    width: '100%',
  },
  welcomeIconContainer: {
    marginBottom: 24,
  },
  welcomeIcon: {
    width: 96,
    height: 96,
    borderRadius: 48,
    justifyContent: 'center',
    alignItems: 'center',
    ...Shadows.large,
  },
  welcomeTitle: {
    fontSize: Typography.fontSize.xxl,
    fontWeight: Typography.fontWeight.bold,
    color: 'white',
    textAlign: 'center',
    marginBottom: 8,
  },
  welcomeSubtitle: {
    fontSize: Typography.fontSize.md,
    color: 'rgba(255,255,255,0.9)',
    textAlign: 'center',
    marginBottom: 32,
  },
  statsGrid: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    width: '100%',
    gap: 16,
  },
  statBox: {
    backgroundColor: 'rgba(255,255,255,0.2)',
    borderRadius: 12,
    padding: 16,
    alignItems: 'center',
    flex: 1,
  },
  statNumber: {
    fontSize: Typography.fontSize.xl,
    fontWeight: Typography.fontWeight.bold,
    color: 'white',
    marginBottom: 4,
  },
  statLabel: {
    fontSize: Typography.fontSize.xs,
    color: 'rgba(255,255,255,0.8)',
    textAlign: 'center',
  },
  
  // Level Slides
  levelContainer: {
    alignItems: 'center',
    width: '100%',
  },
  levelIconLarge: {
    width: 80,
    height: 80,
    borderRadius: 40,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 24,
    ...Shadows.large,
  },
  levelIconText: {
    fontSize: Typography.fontSize.xxl,
    fontWeight: Typography.fontWeight.bold,
    color: 'white',
  },
  levelTitle: {
    fontSize: Typography.fontSize.xxl,
    fontWeight: Typography.fontWeight.bold,
    color: 'white',
    textAlign: 'center',
    marginBottom: 12,
  },
  levelDescription: {
    fontSize: Typography.fontSize.md,
    color: 'rgba(255,255,255,0.9)',
    textAlign: 'center',
    marginBottom: 32,
    lineHeight: 24,
  },
  featuresList: {
    alignSelf: 'stretch',
    marginBottom: 24,
  },
  featureItem: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
    backgroundColor: 'rgba(255,255,255,0.1)',
    padding: 12,
    borderRadius: 8,
  },
  featureText: {
    fontSize: Typography.fontSize.md,
    color: 'white',
    marginLeft: 12,
  },
  difficultyBadge: {
    backgroundColor: 'rgba(255,255,255,0.2)',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
  },
  difficultyText: {
    fontSize: Typography.fontSize.sm,
    color: 'white',
    fontWeight: Typography.fontWeight.medium,
  },
  
  // Expression Slide
  typingDemoContainer: {
    alignSelf: 'stretch',
    marginBottom: 24,
  },
  startDemoButton: {
    backgroundColor: 'rgba(255,255,255,0.2)',
    padding: 12,
    borderRadius: 8,
    alignItems: 'center',
    marginBottom: 16,
  },
  startDemoText: {
    color: 'white',
    fontSize: Typography.fontSize.md,
    fontWeight: Typography.fontWeight.medium,
  },
  typingArea: {
    backgroundColor: 'rgba(255,255,255,0.1)',
    borderRadius: 12,
    padding: 16,
  },
  typingPrompt: {
    fontSize: Typography.fontSize.sm,
    color: 'rgba(255,255,255,0.8)',
    marginBottom: 12,
  },
  typingResponse: {
    minHeight: 60,
    backgroundColor: 'rgba(255,255,255,0.1)',
    borderRadius: 8,
    padding: 12,
  },
  typedText: {
    fontSize: Typography.fontSize.sm,
    color: 'white',
    lineHeight: 20,
  },
  cursor: {
    opacity: 0.7,
  },
  
  // Application Slide
  applicationExamples: {
    alignSelf: 'stretch',
    marginBottom: 24,
    gap: 16,
  },
  exampleCard: {
    backgroundColor: 'rgba(255,255,255,0.1)',
    borderRadius: 12,
    padding: 20,
    alignItems: 'center',
  },
  exampleTitle: {
    fontSize: Typography.fontSize.md,
    fontWeight: Typography.fontWeight.bold,
    color: 'white',
    marginTop: 8,
    marginBottom: 8,
  },
  exampleDescription: {
    fontSize: Typography.fontSize.sm,
    color: 'rgba(255,255,255,0.9)',
    textAlign: 'center',
    lineHeight: 20,
  },
  
  // Ready Slide
  readyContainer: {
    alignItems: 'center',
    width: '100%',
  },
  readyIcon: {
    width: 96,
    height: 96,
    borderRadius: 48,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 24,
    ...Shadows.large,
  },
  readyTitle: {
    fontSize: Typography.fontSize.xxl,
    fontWeight: Typography.fontWeight.bold,
    color: 'white',
    textAlign: 'center',
    marginBottom: 12,
  },
  readyDescription: {
    fontSize: Typography.fontSize.md,
    color: 'rgba(255,255,255,0.9)',
    textAlign: 'center',
    marginBottom: 32,
    lineHeight: 24,
  },
  sessionSummary: {
    alignSelf: 'stretch',
    marginBottom: 32,
    gap: 12,
  },
  summaryItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.1)',
    padding: 12,
    borderRadius: 8,
  },
  summaryText: {
    fontSize: Typography.fontSize.md,
    color: 'white',
    marginLeft: 12,
  },
  startSessionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 16,
    paddingHorizontal: 32,
    borderRadius: 12,
    minWidth: width * 0.8,
    ...Shadows.large,
  },
  startSessionButtonDisabled: {
    opacity: 0.6,
  },
  buttonIcon: {
    marginRight: 8,
  },
  startSessionText: {
    color: 'white',
    fontSize: Typography.fontSize.lg,
    fontWeight: Typography.fontWeight.bold,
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

export default ProfessionalReviewIntro;
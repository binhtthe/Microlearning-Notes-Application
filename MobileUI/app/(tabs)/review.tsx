import React, { useState, useEffect, useRef } from 'react';
import {
  StyleSheet,
  ScrollView,
  View,
  TouchableOpacity,
  Animated,
  ActivityIndicator,
  Text
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';

import { currentColors, Shadows, Typography } from '@/src/constants';
import { reviewService } from '@/src/services/api/unifiedReviewService';
import { useAuth } from '@/src/context/AuthContext';



export default function ReviewScreen() {
  const insets = useSafeAreaInsets();
  const { getToken, user } = useAuth();
  const [loading, setLoading] = useState(false);
  const [atomsCount, setAtomsCount] = useState(0);
  const [currentSlide, setCurrentSlide] = useState(0);
  const [showTypingDemo, setShowTypingDemo] = useState(false);
  const [typedText, setTypedText] = useState('');
  const [showInteractionHints, setShowInteractionHints] = useState(true);

  // Animation values
  const slideAnim = useRef(new Animated.Value(0)).current;
  const fadeAnim = useRef(new Animated.Value(1)).current;
  const brainSpinAnim = useRef(new Animated.Value(0)).current;
  const brainPulseAnim = useRef(new Animated.Value(1)).current;
  const sparkleAnim = useRef(new Animated.Value(0)).current;
  const floatAnim = useRef(new Animated.Value(0)).current;
  const progressAnim = useRef(new Animated.Value(0)).current;
  const glowAnim = useRef(new Animated.Value(0)).current;
  const shimmerAnim = useRef(new Animated.Value(0)).current;
  const bounceAnim = useRef(new Animated.Value(1)).current;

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
        const token = await getToken();
        if (!token || !user?.userid) return;

        const response = await reviewService.getDueReviews(user.userid, 15);
        if (response.success && response.data) {
          setAtomsCount(response.data.totalCount || 0);
        }
      } catch (error) {
        console.error('Error fetching atoms count:', error);
      }
    };

    fetchAtomsCount();
  }, [getToken, user]);

  // Auto-advance demo for certain slides
  useEffect(() => {
    if (currentSlide === 2 && showTypingDemo) {
      const timer = setTimeout(() => {
        typeText("useState helps me manage state in functional components. It returns an array with the current value and a setter function, making it easy to track changes in my component's data.");
      }, 1000);
      return () => clearTimeout(timer);
    }
  }, [currentSlide, showTypingDemo]);

  useEffect(() => {
    // Hide interaction hints after some time
    const timer = setTimeout(() => setShowInteractionHints(false), 5000);
    return () => clearTimeout(timer);
  }, [currentSlide]);

  // Initialize animations
  useEffect(() => {
    // Brain spin animation
    Animated.loop(
      Animated.timing(brainSpinAnim, {
        toValue: 1,
        duration: 8000,
        useNativeDriver: true,
      })
    ).start();

    // Brain pulse animation
    Animated.loop(
      Animated.sequence([
        Animated.timing(brainPulseAnim, {
          toValue: 1.1,
          duration: 1000,
          useNativeDriver: true,
        }),
        Animated.timing(brainPulseAnim, {
          toValue: 1,
          duration: 1000,
          useNativeDriver: true,
        }),
      ])
    ).start();

    // Sparkle animation
    Animated.loop(
      Animated.timing(sparkleAnim, {
        toValue: 1,
        duration: 2000,
        useNativeDriver: true,
      })
    ).start();

    // Float animation
    Animated.loop(
      Animated.sequence([
        Animated.timing(floatAnim, {
          toValue: 1,
          duration: 3000,
          useNativeDriver: true,
        }),
        Animated.timing(floatAnim, {
          toValue: 0,
          duration: 3000,
          useNativeDriver: true,
        }),
      ])
    ).start();

    // Glow animation
    Animated.loop(
      Animated.sequence([
        Animated.timing(glowAnim, {
          toValue: 1,
          duration: 1500,
          useNativeDriver: true,
        }),
        Animated.timing(glowAnim, {
          toValue: 0,
          duration: 1500,
          useNativeDriver: true,
        }),
      ])
    ).start();

    // Shimmer animation
    Animated.loop(
      Animated.timing(shimmerAnim, {
        toValue: 1,
        duration: 2500,
        useNativeDriver: true,
      })
    ).start();

    // Bounce animation
    Animated.loop(
      Animated.sequence([
        Animated.timing(bounceAnim, {
          toValue: 1.05,
          duration: 800,
          useNativeDriver: true,
        }),
        Animated.timing(bounceAnim, {
          toValue: 1,
          duration: 800,
          useNativeDriver: true,
        }),
      ])
    ).start();
  }, []);

  const handleStartReview = async () => {
    setLoading(true);
    try {
      router.push('/unifiedReview/session');
    } catch (error) {
      console.error('Error navigating to review:', error);
      router.push('/unifiedReview/session');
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
      content: () => (
        <View style={styles.slideContent}>
          <View style={styles.mobileContainer}>
            {/* Enhanced Brain Icon with Gradient Background */}
            <Animated.View style={[styles.enhancedBrainContainer, {
              transform: [{
                scale: brainPulseAnim.interpolate({
                  inputRange: [1, 1.1],
                  outputRange: [1, 1.05]
                })
              }]
            }]}>
              {/* Gradient Background Circles */}
              <Animated.View style={[styles.gradientCircle1, {
                transform: [{
                  scale: brainPulseAnim.interpolate({
                    inputRange: [1, 1.1],
                    outputRange: [1, 1.2]
                  })
                }, {
                  rotate: brainSpinAnim.interpolate({
                    inputRange: [0, 1],
                    outputRange: ['0deg', '360deg']
                  })
                }]
              }]} />
              <Animated.View style={[styles.gradientCircle2, {
                transform: [{
                  scale: brainPulseAnim.interpolate({
                    inputRange: [1, 1.1],
                    outputRange: [1.1, 1]
                  })
                }, {
                  rotate: brainSpinAnim.interpolate({
                    inputRange: [0, 1],
                    outputRange: ['360deg', '0deg']
                  })
                }]
              }]} />

              {/* Main Icon Container */}
              <Animated.View style={[styles.enhancedBrainIcon, {
                transform: [{
                  rotate: sparkleAnim.interpolate({
                    inputRange: [0, 1],
                    outputRange: ['0deg', '5deg']
                  })
                }]
              }]}>
                <Ionicons name="bulb" size={48} color="white" />
              </Animated.View>

              {/* Floating Sparkles */}
              <Animated.View style={[styles.floatingSparkle1, {
                transform: [{
                  rotate: sparkleAnim.interpolate({
                    inputRange: [0, 1],
                    outputRange: ['0deg', '360deg']
                  })
                }, {
                  translateY: floatAnim.interpolate({
                    inputRange: [0, 1],
                    outputRange: [0, -10]
                  })
                }]
              }]}>
                <Text style={styles.sparkleText}>✨</Text>
              </Animated.View>

              <Animated.View style={[styles.floatingSparkle2, {
                transform: [{
                  rotate: sparkleAnim.interpolate({
                    inputRange: [0, 1],
                    outputRange: ['360deg', '0deg']
                  })
                }, {
                  translateY: floatAnim.interpolate({
                    inputRange: [0, 1],
                    outputRange: [0, 8]
                  })
                }]
              }]}>
                <Text style={styles.sparkleText}>💫</Text>
              </Animated.View>

              <Animated.View style={[styles.floatingSparkle3, {
                transform: [{
                  rotate: sparkleAnim.interpolate({
                    inputRange: [0, 1],
                    outputRange: ['180deg', '540deg']
                  })
                }, {
                  translateX: floatAnim.interpolate({
                    inputRange: [0, 1],
                    outputRange: [0, 12]
                  })
                }]
              }]}>
                <Text style={styles.sparkleText}>⭐</Text>
              </Animated.View>
            </Animated.View>

            <Animated.View style={{
              transform: [{
                scale: bounceAnim.interpolate({
                  inputRange: [1, 1.05],
                  outputRange: [1, 1.01]
                })
              }]
            }}>
              <Text style={styles.enhancedWelcomeTitle}>Transform Learning Into Mastery</Text>
            </Animated.View>

            <Animated.View style={{
              opacity: fadeAnim,
              transform: [{
                translateY: sparkleAnim.interpolate({
                  inputRange: [0, 0.5, 1],
                  outputRange: [0, -2, 0]
                })
              }]
            }}>
              <Text style={styles.enhancedWelcomeSubtitle}>
                Experience scientifically-designed spaced repetition that adapts to your learning pace
              </Text>
            </Animated.View>

            {/* Enhanced Stats Grid with Gradients */}
            <View style={styles.enhancedStatsGrid}>
              <Animated.View style={[styles.enhancedStatCard, styles.statCard1, {
                transform: [{
                  scale: floatAnim.interpolate({
                    inputRange: [0, 1],
                    outputRange: [1, 1.02]
                  })
                }]
              }]}>
                <View style={styles.enhancedStatIcon}>
                  <Ionicons name="library" size={24} color="white" />
                </View>
                <Text style={styles.enhancedStatValue}>{atomsCount}</Text>
                <Text style={styles.enhancedStatLabel}>Atoms Ready</Text>
              </Animated.View>

              <Animated.View style={[styles.enhancedStatCard, styles.statCard2, {
                transform: [{
                  scale: floatAnim.interpolate({
                    inputRange: [0, 1],
                    outputRange: [1.02, 1]
                  })
                }]
              }]}>
                <View style={styles.enhancedStatIcon}>
                  <Ionicons name="flash" size={24} color="white" />
                </View>
                <Text style={styles.enhancedStatValue}>3</Text>
                <Text style={styles.enhancedStatLabel}>Levels</Text>
              </Animated.View>

              <Animated.View style={[styles.enhancedStatCard, styles.statCard3, {
                transform: [{
                  scale: floatAnim.interpolate({
                    inputRange: [0, 1],
                    outputRange: [1, 1.03]
                  })
                }]
              }]}>
                <View style={styles.enhancedStatIcon}>
                  <Ionicons name="time" size={24} color="white" />
                </View>
                <Text style={styles.enhancedStatValue}>~15</Text>
                <Text style={styles.enhancedStatLabel}>Min Session</Text>
              </Animated.View>
            </View>

            {/* Enhanced Interaction Hint */}
            {showInteractionHints && (
              <Animated.View style={[styles.enhancedInteractionHint, {
                opacity: fadeAnim,
                transform: [{
                  translateY: sparkleAnim.interpolate({
                    inputRange: [0, 0.5, 1],
                    outputRange: [0, -8, 0]
                  })
                }]
              }]}>
                <View style={styles.enhancedHintContainer}>
                  <Animated.Text style={[styles.hintSparkle, {
                    transform: [{
                      rotate: sparkleAnim.interpolate({
                        inputRange: [0, 1],
                        outputRange: ['0deg', '360deg']
                      })
                    }]
                  }]}>✨</Animated.Text>
                  <Text style={styles.enhancedHintText}>Swipe or tap arrows to navigate →</Text>
                </View>
              </Animated.View>
            )}
          </View>
        </View>
      )
    },

    {
      id: 1,
      title: "Level 1: Recognition 💡",
      subtitle: "Can you remember the key concepts?",
      showProgress: true,
      progress: 33,
      content: () => (
        <View style={styles.slideContent}>
          <View style={[styles.mobileContainer, currentSlide === 1 || currentSlide === 2 || currentSlide === 3 ? styles.mobileContainerNoPadding : null]}>
            {/* Challenge Card */}
            <View style={[styles.challengeCard, { backgroundColor: '#9333EA' }]}>
              <View style={styles.challengeHeader}>
                <Ionicons name="eye" size={24} color="white" />
                <Text style={styles.challengeTitle}>Recognition Challenge</Text>
              </View>
              <Text style={styles.challengeText}>
                "Test your understanding with interactive questions: multiple choice, true/false, flashcards, and more!"
              </Text>
            </View>

            {/* Interactive Demo */}
            <View style={styles.demoCard}>
              <View style={styles.demoHeader}>
                <View style={[styles.demoIconContainer, { backgroundColor: '#9333EA15' }]}>
                  <Ionicons name="eye" size={24} color="#9333EA" />
                </View>
                <Text style={styles.demoTitle}>Interactive Question Demo</Text>
              </View>

              <View style={styles.questionDemo}>
                <View style={styles.questionHeader}>
                  <Text style={styles.questionText}>What does the useState Hook do in React?</Text>
                  <Text style={styles.questionNumber}>1/5</Text>
                </View>
                <View style={styles.questionBadge}>
                  <Text style={styles.questionBadgeText}>Multiple Choice</Text>
                </View>

                <View style={styles.optionsContainer}>
                  {[
                    { text: "Adds state to functional components", correct: true },
                    { text: "Handles HTTP requests", correct: false },
                    { text: "Manages CSS styling", correct: false },
                    { text: "Controls page routing", correct: false }
                  ].map((option, index) => (
                    <TouchableOpacity
                      key={index}
                      style={[styles.optionButton, option.correct && styles.correctOption]}
                    >
                      <View style={[styles.optionRadio, option.correct && styles.correctRadio]}>
                        {option.correct && <Ionicons name="checkmark" size={12} color="white" />}
                      </View>
                      <Text style={[styles.optionText, option.correct && styles.correctOptionText]}>
                        {option.text}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>

                <View style={styles.feedbackContainer}>
                  <Ionicons name="checkmark-circle" size={16} color="#10B981" />
                  <Text style={styles.feedbackText}>✨ Correct! useState adds state management.</Text>
                </View>
              </View>

              <View style={styles.demoStats}>
                <View style={[styles.statItem, { backgroundColor: '#3B82F615' }]}>
                  <Text style={[styles.statNumber, { color: '#3B82F6' }]}>5</Text>
                  <Text style={[styles.statText, { color: '#3B82F6' }]}>Questions</Text>
                </View>
                <View style={[styles.statItem, { backgroundColor: '#10B98115' }]}>
                  <Text style={[styles.statNumber, { color: '#10B981' }]}>2min</Text>
                  <Text style={[styles.statText, { color: '#10B981' }]}>Average</Text>
                </View>
                <View style={[styles.statItem, { backgroundColor: '#8B5CF615' }]}>
                  <Text style={[styles.statNumber, { color: '#8B5CF6' }]}>85%</Text>
                  <Text style={[styles.statText, { color: '#8B5CF6' }]}>Pass Rate</Text>
                </View>
              </View>
            </View>

            {/* Question Types */}
            <View style={styles.featuresContainer}>
              <Text style={styles.featuresTitle}>
                <Ionicons name="bulb" size={16} color="#EAB308" /> 5 Question Types:
              </Text>
              {[
                { icon: "checkmark-circle", text: "Multiple Choice", color: '#9333EA' },
                { icon: "radio-button-on", text: "True/False", color: '#9333EA' },
                { icon: "create", text: "Fill in Blanks", color: '#9333EA' },
                { icon: "card", text: "Flashcards", color: '#9333EA' },
                { icon: "link", text: "Matching", color: '#9333EA' }
              ].map((item, index) => (
                <View key={index} style={styles.featureItem}>
                  <View style={[styles.featureIcon, { backgroundColor: `${item.color}15` }]}>
                    <Ionicons name={item.icon as any} size={16} color={item.color} />
                  </View>
                  <Text style={styles.featureText}>{item.text}</Text>
                </View>
              ))}
            </View>

            {/* Pro Tip */}
            <View style={styles.tipContainer}>
              <View style={styles.tipIcon}>
                <Text style={styles.tipEmoji}>💡</Text>
              </View>
              <View>
                <Text style={styles.tipTitle}>Pro Tip</Text>
                <Text style={styles.tipText}>Read each option carefully for best results.</Text>
              </View>
            </View>
          </View>
        </View>
      )
    },

    {
      id: 2,
      title: "Level 2: Expression ⭐",
      subtitle: "Can you explain it in your own words?",
      showProgress: true,
      progress: 66,
      content: () => (
        <View style={styles.slideContent}>
          <View style={[styles.mobileContainer, currentSlide === 1 || currentSlide === 2 || currentSlide === 3 ? styles.mobileContainerNoPadding : null]}>
            {/* Challenge Card */}
            <View style={[styles.challengeCard, { backgroundColor: '#EC4899' }]}>
              <View style={styles.challengeHeader}>
                <Ionicons name="chatbubble" size={24} color="white" />
                <Text style={styles.challengeTitle}>Expression Challenge</Text>
              </View>
              <Text style={styles.challengeText}>
                "Explain how useState works and why it's useful in your own words."
              </Text>
            </View>

            {/* Interactive Demo */}
            <View style={styles.demoCard}>
              <View style={styles.demoHeader}>
                <View style={[styles.demoIconContainer, { backgroundColor: '#EC489915' }]}>
                  <Ionicons name="person" size={24} color="#EC4899" />
                </View>
                <Text style={styles.demoTitle}>Your Explanation</Text>
              </View>

              <View style={styles.typingDemo}>
                <View style={styles.typingIndicator}>
                  <View style={styles.typingDot} />
                  <Text style={styles.typingText}>Typing...</Text>
                </View>

                <View style={styles.textInputDemo}>
                  {!showTypingDemo ? (
                    <TouchableOpacity
                      style={styles.demoTrigger}
                      onPress={() => setShowTypingDemo(true)}
                    >
                      <Ionicons name="chatbubble" size={32} color={currentColors.muted} />
                      <Text style={styles.demoTriggerText}>Tap to see typing demo</Text>
                    </TouchableOpacity>
                  ) : (
                    <Text style={styles.typedTextDemo}>
                      {typedText}
                      <Animated.Text style={[styles.cursor, {
                        opacity: sparkleAnim.interpolate({
                          inputRange: [0, 0.5, 1],
                          outputRange: [0, 1, 0]
                        })
                      }]}>|</Animated.Text>
                    </Text>
                  )}
                </View>
              </View>
            </View>

            {/* Features */}
            <View style={styles.featuresContainer}>
              <Text style={styles.featuresTitle}>
                <Ionicons name="star" size={16} color="#EAB308" /> Your Turn:
              </Text>
              {[
                { icon: "chatbubble", text: "Explain in your own words" },
                { icon: "bulb", text: "AI evaluates your understanding" },
                { icon: "checkmark-circle", text: "Receive personalized feedback" },
                { icon: "sparkles", text: "Deepen your comprehension" }
              ].map((item, index) => (
                <View key={index} style={styles.featureItem}>
                  <View style={[styles.featureIcon, { backgroundColor: '#EC489915' }]}>
                    <Ionicons name={item.icon as any} size={16} color="#EC4899" />
                  </View>
                  <Text style={styles.featureText}>{item.text}</Text>
                </View>
              ))}
            </View>

            {/* Pro Tip */}
            <View style={styles.tipContainer}>
              <View style={styles.tipIcon}>
                <Text style={styles.tipEmoji}>⭐</Text>
              </View>
              <View>
                <Text style={styles.tipTitle}>AI Evaluation</Text>
                <Text style={styles.tipText}>Our AI analyzes your explanation for understanding depth.</Text>
              </View>
            </View>
          </View>
        </View>
      )
    },

    {
      id: 3,
      title: "Level 3: Application 🏆",
      subtitle: "Can you use it in real situations?",
      showProgress: true,
      progress: 100,
      content: () => (
        <View style={styles.slideContent}>
          <View style={[styles.mobileContainer, currentSlide === 1 || currentSlide === 2 || currentSlide === 3 ? styles.mobileContainerNoPadding : null]}>
            {/* Challenge Card */}
            <View style={[styles.challengeCard, { backgroundColor: '#EF4444' }]}>
              <View style={styles.challengeHeader}>
                <Ionicons name="code" size={24} color="white" />
                <Text style={styles.challengeTitle}>Application Challenge</Text>
              </View>
              <Text style={styles.challengeText}>
                "Build a counter component using useState. Show the increment and decrement functionality."
              </Text>
            </View>

            {/* Code Demo */}
            <View style={styles.demoCard}>
              <View style={styles.demoHeader}>
                <View style={[styles.demoIconContainer, { backgroundColor: '#EF444415' }]}>
                  <Ionicons name="trophy" size={24} color="#EF4444" />
                </View>
                <Text style={styles.demoTitle}>Code Challenge</Text>
              </View>

              <View style={styles.codeDemo}>
                <View style={styles.codeHeader}>
                  <View style={styles.codeControls}>
                    <View style={[styles.codeButton, { backgroundColor: '#FF5F56' }]} />
                    <View style={[styles.codeButton, { backgroundColor: '#FFBD2E' }]} />
                    <View style={[styles.codeButton, { backgroundColor: '#27CA3F' }]} />
                  </View>
                  <Text style={styles.codeFileName}>Counter.jsx</Text>
                </View>
                <View style={styles.codeContent}>
                  <Text style={styles.codeText}>
                    <Text style={styles.codeKeyword}>const</Text>
                    <Text style={styles.codeVariable}> [count, setCount]</Text>
                    <Text style={styles.codeOperator}> = </Text>
                    <Text style={styles.codeFunction}>useState</Text>
                    <Text style={styles.codeParens}>(</Text>
                    <Text style={styles.codeNumber}>0</Text>
                    <Text style={styles.codeParens}>)</Text>
                  </Text>
                  <Text style={styles.codeComment}>
                    {/* Your solution here... */}
                  </Text>
                </View>
              </View>

              <View style={styles.previewContainer}>
                <View style={styles.previewHeader}>
                  <Ionicons name="sparkles" size={16} color={currentColors.primary} />
                  <Text style={styles.previewTitle}>Live Preview</Text>
                </View>
                <View style={styles.previewContent}>
                  <Text style={styles.counterText}>Counter: 5</Text>
                  <View style={styles.counterButtons}>
                    <TouchableOpacity style={[styles.counterButton, { backgroundColor: '#EF4444' }]}>
                      <Text style={styles.counterButtonText}>-</Text>
                    </TouchableOpacity>
                    <TouchableOpacity style={[styles.counterButton, { backgroundColor: '#10B981' }]}>
                      <Text style={styles.counterButtonText}>+</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              </View>
            </View>

            {/* Features */}
            <View style={styles.featuresContainer}>
              <Text style={styles.featuresTitle}>
                <Ionicons name="trophy" size={16} color="#EAB308" /> Master Level:
              </Text>
              {[
                { icon: "code", text: "Solve real-world problems" },
                { icon: "construct", text: "Apply knowledge practically" },
                { icon: "bulb", text: "Think like a developer" },
                { icon: "trophy", text: "Achieve true mastery" }
              ].map((item, index) => (
                <View key={index} style={styles.featureItem}>
                  <View style={[styles.featureIcon, { backgroundColor: '#EF444415' }]}>
                    <Ionicons name={item.icon as any} size={16} color="#EF4444" />
                  </View>
                  <Text style={styles.featureText}>{item.text}</Text>
                </View>
              ))}
            </View>

            {/* Pro Tip */}
            <View style={styles.tipContainer}>
              <View style={styles.tipIcon}>
                <Text style={styles.tipEmoji}>🏆</Text>
              </View>
              <View>
                <Text style={styles.tipTitle}>Master Level</Text>
                <Text style={styles.tipText}>Apply your knowledge to solve real coding challenges.</Text>
              </View>
            </View>
          </View>
        </View>
      )
    },
    {
      id: 4,
      title: "Ready to Begin? 🚀",
      subtitle: "Your personalized learning journey awaits",
      showProgress: false,
      content: () => (
        <View style={styles.slideContent}>
          <View style={styles.mobileContainer}>
            <Text style={styles.finalTitle}>Your Learning Journey</Text>

            {/* Journey Steps */}
            <View style={styles.mobileJourneyContainer}>
              {[
                { icon: "eye", title: "Recognition", desc: "Remember key concepts", color: '#9333EA' },
                { icon: "star", title: "Expression", desc: "Explain in your words", color: '#EC4899' },
                { icon: "trophy", title: "Application", desc: "Apply practically", color: '#EF4444' }
              ].map((level, index) => (
                <Animated.View key={index} style={[styles.mobileJourneyStep, {
                  transform: [{
                    scale: sparkleAnim.interpolate({
                      inputRange: [0, 0.25, 0.5, 0.75, 1],
                      outputRange: [1, index === 0 ? 1.05 : 1, index === 1 ? 1.05 : 1, index === 2 ? 1.05 : 1, 1]
                    })
                  }]
                }]}>
                  <Animated.View style={[styles.mobileJourneyIcon, {
                    backgroundColor: level.color,
                    transform: [{
                      rotate: floatAnim.interpolate({
                        inputRange: [0, 1],
                        outputRange: ['0deg', `${(index + 1) * 2}deg`]
                      })
                    }]
                  }]}>
                    <Ionicons name={level.icon as any} size={24} color="white" />
                  </Animated.View>
                  <View style={styles.mobileJourneyContent}>
                    <Text style={styles.mobileJourneyTitle}>{level.title}</Text>
                    <Text style={styles.mobileJourneyDesc}>{level.desc}</Text>
                  </View>
                </Animated.View>
              ))}
            </View>

            {/* Features */}
            <View style={styles.mobileFeaturesContainer}>
              <Animated.View style={[styles.mobileFeatureCard, {
                transform: [{
                  scale: floatAnim.interpolate({
                    inputRange: [0, 1],
                    outputRange: [1, 1.02]
                  })
                }]
              }]}>
                <View style={[styles.featureIconContainer, { backgroundColor: `${currentColors.primary}15` }]}>
                  <Ionicons name="bulb" size={24} color={currentColors.primary} />
                </View>
                <View style={styles.mobileFeatureContent}>
                  <Text style={styles.mobileFeatureTitle}>Adaptive Learning</Text>
                  <Text style={styles.mobileFeatureText}>
                    AI-powered system adapts to your learning pace.
                  </Text>
                </View>
              </Animated.View>

              <Animated.View style={[styles.mobileFeatureCard, {
                transform: [{
                  scale: floatAnim.interpolate({
                    inputRange: [0, 1],
                    outputRange: [1.02, 1]
                  })
                }]
              }]}>
                <View style={[styles.featureIconContainer, { backgroundColor: '#3B82F615' }]}>
                  <Ionicons name="refresh" size={24} color="#3B82F6" />
                </View>
                <View style={styles.mobileFeatureContent}>
                  <Text style={styles.mobileFeatureTitle}>Spaced Repetition</Text>
                  <Text style={styles.mobileFeatureText}>
                    Scientifically proven technique for better retention.
                  </Text>
                </View>
              </Animated.View>
            </View>

            {/* Pro Tip */}
            <Animated.View style={[styles.proTipContainer, {
              transform: [{
                scale: brainPulseAnim.interpolate({
                  inputRange: [1, 1.1],
                  outputRange: [1, 1.01]
                })
              }]
            }]}>
              <Animated.View style={[styles.proTipIcon, {
                transform: [{
                  rotate: sparkleAnim.interpolate({
                    inputRange: [0, 1],
                    outputRange: ['0deg', '360deg']
                  })
                }]
              }]}>
                <Ionicons name="star" size={20} color="#FFD700" />
              </Animated.View>
              <View>
                <Text style={styles.proTipTitle}>Pro Learning Tip</Text>
                <Text style={styles.proTipText}>
                  Don't worry if you don't master everything on the first try! Our intelligent system learns from your performance.
                </Text>
              </View>
            </Animated.View>
          </View>
        </View>
      )
    }
  ];

  const nextSlide = () => {
    if (currentSlide < slides.length - 1) {
      setCurrentSlide(currentSlide + 1);
      setShowInteractionHints(true);
      setShowTypingDemo(false);
      setTypedText('');
    }
  };

  const prevSlide = () => {
    if (currentSlide > 0) {
      setCurrentSlide(currentSlide - 1);
      setShowInteractionHints(true);
      setShowTypingDemo(false);
      setTypedText('');
    }
  };

  const currentSlideData = slides[currentSlide];

  return (
    <View style={[styles.container, { backgroundColor: currentColors.backgroundSecondary }]}>
      {/* Header */}
      <View style={[styles.header, { paddingTop: insets.top + 8, backgroundColor: 'rgba(255, 255, 255, 0.5)' }]}>
        <View style={styles.headerContent}>
          <TouchableOpacity
            onPress={() => router.back()}
            style={styles.backButton}
          >
            <Ionicons name="arrow-back" size={16} color={currentColors.foreground} />
          </TouchableOpacity>
          <View style={styles.headerTitleContainer}>
            <Text style={[styles.headerTitle, { color: currentColors.foreground }]}>
              {currentSlideData.title}
            </Text>
            <Text style={[styles.headerSubtitle, { color: currentColors.muted }]}>
              {currentSlideData.subtitle}
            </Text>
          </View>

          {/* Progress Bar (for learning slides) */}
          {currentSlideData.showProgress && (
            <View style={styles.progressContainer}>
              <Text style={[styles.progressText, { color: currentColors.muted }]}>Progress</Text>
              <View style={styles.progressBar}>
                <View
                  style={[
                    styles.progressFill,
                    {
                      width: `${currentSlideData.progress || 0}%`,
                      backgroundColor: currentSlide === 1 ? '#9333EA' : currentSlide === 2 ? '#EC4899' : '#EF4444'
                    }
                  ]}
                />
              </View>
              <Text style={[styles.progressPercentage, { color: currentColors.foreground }]}>
                {currentSlideData.progress}%
              </Text>
            </View>
          )}
        </View>

        {/* Slide Navigation */}
        <View style={styles.navigationHeader}>
          {/* Slide Indicators */}
          <View style={styles.slideIndicators}>
            {slides.map((_, index) => (
              <TouchableOpacity
                key={index}
                onPress={() => setCurrentSlide(index)}
                style={[
                  styles.slideIndicator,
                  {
                    backgroundColor: index === currentSlide
                      ? currentColors.primary
                      : currentColors.border,
                    width: index === currentSlide ? 24 : 6
                  }
                ]}
              />
            ))}
          </View>

          {/* Navigation Buttons */}
          <View style={styles.navigationButtons}>
            <TouchableOpacity
              onPress={prevSlide}
              disabled={currentSlide === 0}
              style={[
                styles.navButton,
                { opacity: currentSlide === 0 ? 0.5 : 1 }
              ]}
            >
              <Ionicons name="chevron-back" size={14} color={currentColors.foreground} />
            </TouchableOpacity>

            {currentSlide === slides.length - 1 ? (
              <TouchableOpacity
                onPress={handleStartReview}
                disabled={loading || atomsCount === 0}
                style={[
                  styles.startButton,
                  {
                    backgroundColor: '#9333EA',
                    opacity: (loading || atomsCount === 0) ? 0.5 : 1
                  }
                ]}
              >
                {loading ? (
                  <ActivityIndicator size="small" color="white" />
                ) : (
                  <>
                    <Ionicons name="play" size={16} color="white" />
                    <Text style={styles.startButtonText}>Begin Journey</Text>
                  </>
                )}
              </TouchableOpacity>
            ) : (
              <TouchableOpacity
                onPress={nextSlide}
                style={styles.navButton}
              >
                <Ionicons name="chevron-forward" size={14} color={currentColors.foreground} />
              </TouchableOpacity>
            )}
          </View>
        </View>
      </View>

      {/* Main Content - Slide Display */}
      <View style={styles.mainContent}>
        {/* Background Decorations */}
        <View style={styles.backgroundDecorations}>
          <Animated.View style={[styles.floatingCircle1, {
            opacity: glowAnim.interpolate({
              inputRange: [0, 1],
              outputRange: [0.1, 0.3]
            }),
            transform: [{
              translateY: floatAnim.interpolate({
                inputRange: [0, 1],
                outputRange: [0, -25]
              })
            }]
          }]} />
          <Animated.View style={[styles.floatingCircle2, {
            opacity: glowAnim.interpolate({
              inputRange: [0, 1],
              outputRange: [0.15, 0.35]
            }),
            transform: [{
              translateY: floatAnim.interpolate({
                inputRange: [0, 1],
                outputRange: [0, 20]
              })
            }]
          }]} />
        </View>

        {/* Error Message for No Atoms */}
        {atomsCount === 0 && currentSlide === slides.length - 1 && (
          <View style={styles.errorContainer}>
            <View style={[styles.errorCard, { backgroundColor: '#FEF3C7' }]}>
              <Ionicons name="bulb" size={32} color="#D97706" />
              <Text style={[styles.errorTitle, { color: '#92400E' }]}>
                No atoms available for review. Create some notes first to start your learning journey!
              </Text>
            </View>
          </View>
        )}

        {/* Current Slide Content */}
        <ScrollView
          style={styles.slideContainer}
          contentContainerStyle={styles.slideScrollContent}
          showsVerticalScrollIndicator={false}
        >
          {currentSlideData.content()}
        </ScrollView>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    paddingHorizontal: 24,
    paddingBottom: 8,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(0, 0, 0, 0.1)',
  },
  headerContent: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  backButton: {
    padding: 6,
    marginRight: 12,
    borderRadius: 8,
  },
  headerTitleContainer: {
    flex: 1,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: currentColors.foreground,
  },
  headerSubtitle: {
    fontSize: 12,
    marginTop: 2,
    color: currentColors.muted,
  },
  progressContainer: {
    alignItems: 'center',
    minWidth: 80,
  },
  progressText: {
    fontSize: 12,
    marginBottom: 4,
  },
  progressBar: {
    width: 80,
    height: 6,
    backgroundColor: '#E5E7EB',
    borderRadius: 3,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 3,
  },
  progressPercentage: {
    fontSize: 12,
    fontWeight: '600',
    marginTop: 2,
  },
  navigationHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  slideIndicators: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  slideIndicator: {
    height: 6,
    borderRadius: 3,
  },
  navigationButtons: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  navButton: {
    padding: 6,
    borderRadius: 8,
  },
  startButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 8,
    gap: 8,
  },
  startButtonText: {
    color: 'white',
    fontSize: 14,
    fontWeight: '600',
  },
  mainContent: {
    flex: 1,
    paddingHorizontal: 24,
    paddingVertical: 16,
    justifyContent: 'center',
    alignItems: 'center',
    position: 'relative',
  },
  backgroundDecorations: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    overflow: 'hidden',
  },
  floatingCircle1: {
    position: 'absolute',
    top: -160,
    right: -160,
    width: 320,
    height: 320,
    backgroundColor: '#DDD6FE',
    borderRadius: 160,
  },
  floatingCircle2: {
    position: 'absolute',
    bottom: -160,
    left: -160,
    width: 320,
    height: 320,
    backgroundColor: '#FBCFE8',
    borderRadius: 160,
  },
  errorContainer: {
    position: 'absolute',
    top: 32,
    left: 24,
    right: 24,
    zIndex: 20,
  },
  errorCard: {
    padding: 16,
    borderRadius: 12,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#F59E0B',
    ...Shadows.default,
  },
  errorTitle: {
    fontSize: 14,
    fontWeight: '500',
    marginTop: 8,
    textAlign: 'center',
  },
  slideContainer: {
    flex: 1,
    width: '100%',
    zIndex: 10,
  },
  slideScrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 20,
    minHeight: '100%',
  },
  slideContent: {
    width: '100%',
    justifyContent: 'center',
    alignItems: 'center',
  },

  // Welcome slide styles
  brainContainer: {
    position: 'relative',
    width: 120,
    height: 120,
    marginBottom: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brainBackground: {
    position: 'absolute',
    width: '100%',
    height: '100%',
    borderRadius: 60,
    backgroundColor: `${currentColors.primary}15`,
    borderWidth: 2,
    borderColor: `${currentColors.primary}30`,
  },
  brainIconContainer: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: 'white',
    alignItems: 'center',
    justifyContent: 'center',
    ...Shadows.lg,
    elevation: 8,
  },
  sparkleIcon: {
    position: 'absolute',
    top: -8,
    right: -8,
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#FFD700',
    alignItems: 'center',
    justifyContent: 'center',
    ...Shadows.default,
    elevation: 4,
  },

  // Enhanced welcome slide styles
  enhancedBrainContainer: {
    position: 'relative',
    width: 120,
    height: 120,
    marginBottom: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  gradientCircle1: {
    position: 'absolute',
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: '#9333EA',
    opacity: 0.8,
  },
  gradientCircle2: {
    position: 'absolute',
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: '#EC4899',
    opacity: 0.6,
  },
  enhancedBrainIcon: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: 'rgba(147, 51, 234, 0.9)',
    alignItems: 'center',
    justifyContent: 'center',
    ...Shadows.lg,
    elevation: 8,
    zIndex: 10,
  },
  floatingSparkle1: {
    position: 'absolute',
    top: -10,
    right: 10,
    zIndex: 15,
  },
  floatingSparkle2: {
    position: 'absolute',
    bottom: -5,
    left: 15,
    zIndex: 15,
  },
  floatingSparkle3: {
    position: 'absolute',
    top: 20,
    left: -10,
    zIndex: 15,
  },
  sparkleText: {
    fontSize: 16,
  },
  welcomeContent: {
    alignItems: 'center',
    paddingHorizontal: 20,
    gap: 24,
  },
  welcomeTitle: {
    fontSize: 30,
    fontWeight: 'bold',
    textAlign: 'center',
    marginBottom: 16,
    color: '#7C3AED',
  },
  welcomeSubtitle: {
    fontSize: 20,
    color: currentColors.muted,
    textAlign: 'center',
    lineHeight: 28,
    marginBottom: 32,
    maxWidth: 600,
  },

  // Enhanced welcome text styles
  enhancedWelcomeTitle: {
    fontSize: 26,
    fontWeight: 'bold',
    textAlign: 'center',
    marginBottom: 12,
    color: '#7C3AED',
    textShadowColor: 'rgba(124, 58, 237, 0.3)',
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 4,
  },
  enhancedWelcomeSubtitle: {
    fontSize: 16,
    color: '#6B7280',
    textAlign: 'center',
    lineHeight: 24,
    marginBottom: 24,
    paddingHorizontal: 8,
  },
  statsGrid: {
    flexDirection: 'row',
    gap: 16,
    marginTop: 32,
    maxWidth: 500,
  },
  statCard: {
    flex: 1,
    padding: 16,
    borderRadius: 12,
    alignItems: 'center',
    gap: 8,
    backgroundColor: 'rgba(255, 255, 255, 0.5)',
    borderWidth: 1,
    borderColor: 'rgba(147, 51, 234, 0.2)',
    ...Shadows.default,
  },
  statIconContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  statValue: {
    fontSize: 24,
    fontWeight: 'bold',
  },
  statLabel: {
    fontSize: 14,
  },

  // Enhanced stats styles
  enhancedStatsGrid: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 24,
    paddingHorizontal: 4,
  },
  enhancedStatCard: {
    flex: 1,
    padding: 16,
    borderRadius: 16,
    alignItems: 'center',
    gap: 8,
    ...Shadows.lg,
    elevation: 8,
  },
  statCard1: {
    backgroundColor: '#9333EA',
  },
  statCard2: {
    backgroundColor: '#EC4899',
  },
  statCard3: {
    backgroundColor: '#EF4444',
  },
  enhancedStatIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  enhancedStatValue: {
    fontSize: 20,
    fontWeight: 'bold',
    color: 'white',
    textShadowColor: 'rgba(0, 0, 0, 0.3)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 2,
  },
  enhancedStatLabel: {
    fontSize: 12,
    color: 'rgba(255, 255, 255, 0.9)',
    textAlign: 'center',
    fontWeight: '500',
  },
  interactionHint: {
    position: 'absolute',
    bottom: 20,
    alignSelf: 'center',
  },
  hintContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.95)',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 25,
    gap: 8,
    ...Shadows.lg,
    elevation: 8,
    borderWidth: 2,
    borderColor: 'rgba(139, 92, 246, 0.2)',
  },
  hintText: {
    fontSize: Typography.fontSize.sm,
    color: currentColors.muted,
    fontWeight: Typography.fontWeight.medium,
  },
  hintSparkle: {
    marginRight: 6,
  },

  // Enhanced hint styles
  enhancedInteractionHint: {
    marginTop: 24,
    alignSelf: 'center',
  },
  enhancedHintContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(147, 51, 234, 0.25)',
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 25,
    gap: 8,
    borderWidth: 2,
    borderColor: 'rgba(147, 51, 234, 0.6)',
    ...Shadows.default,
  },
  enhancedHintText: {
    fontSize: 14,
    color: '#7C3AED',
    fontWeight: '600',
  },

  // Level slides styles
  levelContainer: {
    flexDirection: 'row',
    width: '100%',
    maxWidth: 1200,
    gap: 32,
    alignItems: 'center',
  },
  mobileContainer: {
    width: '100%',
    gap: 16,
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  mobileContainerNoPadding: {
    paddingHorizontal: 0,
    paddingVertical: 0,
  },

  // Mobile-specific styles
  mobileJourneyContainer: {
    gap: 16,
    marginBottom: 24,
  },
  mobileJourneyStep: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    padding: 16,
    backgroundColor: 'rgba(255, 255, 255, 0.5)',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(147, 51, 234, 0.2)',
  },
  mobileJourneyIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    ...Shadows.default,
  },
  mobileJourneyContent: {
    flex: 1,
  },
  mobileJourneyTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: currentColors.foreground,
    marginBottom: 4,
  },
  mobileJourneyDesc: {
    fontSize: 14,
    color: currentColors.muted,
  },
  mobileFeaturesContainer: {
    gap: 16,
    marginBottom: 24,
  },
  mobileFeatureCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    padding: 16,
    backgroundColor: 'rgba(255, 255, 255, 0.5)',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(147, 51, 234, 0.2)',
    ...Shadows.default,
  },
  mobileFeatureContent: {
    flex: 1,
  },
  mobileFeatureTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: currentColors.foreground,
    marginBottom: 4,
  },
  mobileFeatureText: {
    fontSize: 14,
    color: currentColors.muted,
    lineHeight: 20,
  },
  instructionsContainer: {
    flex: 1,
    gap: 16,
  },
  challengeCard: {
    padding: 16,
    borderRadius: 12,
    marginBottom: 8,
    ...Shadows.md,
    elevation: 6,
  },
  challengeHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 8,
  },
  challengeTitle: {
    color: 'white',
    fontSize: Typography.fontSize.base,
    fontWeight: Typography.fontWeight.semibold,
  },
  challengeText: {
    color: 'rgba(255, 255, 255, 0.9)',
    fontSize: Typography.fontSize.sm,
    lineHeight: Typography.lineHeight.relaxed * Typography.fontSize.sm,
  },

  featuresContainer: {
    gap: 8,
  },
  featuresTitle: {
    fontSize: Typography.fontSize.base,
    fontWeight: Typography.fontWeight.semibold,
    color: currentColors.foreground,
    marginBottom: 4,
  },
  featureItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 6,
  },
  featureIcon: {
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  featureText: {
    flex: 1,
    fontSize: Typography.fontSize.sm,
    color: currentColors.muted,
  },

  // Demo container styles
  demoContainer: {
    flex: 1,
    marginTop: 16,
  },
  demoCard: {
    backgroundColor: 'white',
    borderRadius: 12,
    padding: 16,
    ...Shadows.lg,
    elevation: 8,
    borderWidth: 1,
    borderColor: currentColors.borderLight,
  },
  demoHeader: {
    alignItems: 'center',
    marginBottom: 16,
  },
  demoIconContainer: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: `${currentColors.primary}15`,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  demoTitle: {
    fontSize: Typography.fontSize.base,
    fontWeight: Typography.fontWeight.bold,
    color: currentColors.foreground,
  },

  // Question demo styles
  questionDemo: {
    backgroundColor: currentColors.accent,
    borderRadius: 8,
    padding: 12,
    marginBottom: 16,
  },
  questionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 8,
  },
  questionText: {
    flex: 1,
    fontSize: Typography.fontSize.sm,
    fontWeight: Typography.fontWeight.semibold,
    color: currentColors.foreground,
    marginRight: 8,
  },
  questionNumber: {
    fontSize: Typography.fontSize.xs,
    color: currentColors.muted,
  },
  questionBadge: {
    backgroundColor: `${currentColors.primary}15`,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
    alignSelf: 'flex-start',
    marginBottom: 12,
  },
  questionBadgeText: {
    fontSize: Typography.fontSize.xs,
    color: currentColors.primary,
    fontWeight: Typography.fontWeight.medium,
  },
  optionsContainer: {
    gap: 8,
    marginBottom: 12,
  },
  optionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 8,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: currentColors.border,
    backgroundColor: 'white',
  },
  correctOption: {
    borderColor: currentColors.success,
    backgroundColor: `${currentColors.success}10`,
  },
  optionRadio: {
    width: 16,
    height: 16,
    borderRadius: 8,
    borderWidth: 2,
    borderColor: currentColors.border,
    marginRight: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  correctRadio: {
    borderColor: currentColors.success,
    backgroundColor: currentColors.success,
  },
  optionText: {
    flex: 1,
    fontSize: Typography.fontSize.xs,
    color: currentColors.foreground,
  },
  correctOptionText: {
    color: currentColors.success,
    fontWeight: Typography.fontWeight.medium,
  },
  feedbackContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: `${currentColors.success}15`,
    padding: 8,
    borderRadius: 6,
    gap: 6,
  },
  feedbackText: {
    fontSize: Typography.fontSize.xs,
    color: currentColors.success,
    fontWeight: Typography.fontWeight.medium,
  },

  // Demo stats styles
  demoStats: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 12,
  },
  statItem: {
    flex: 1,
    padding: 8,
    borderRadius: 6,
    alignItems: 'center',
  },
  statNumber: {
    fontSize: Typography.fontSize.sm,
    fontWeight: Typography.fontWeight.bold,
  },
  statText: {
    fontSize: Typography.fontSize.xs,
  },

  // Tip container styles
  tipContainer: {
    flexDirection: 'row',
    backgroundColor: '#FFF9E6',
    borderColor: '#FFE066',
    borderWidth: 1,
    borderRadius: 6,
    padding: 8,
    gap: 6,
    marginBottom: 12,
  },
  tipIcon: {
    width: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: '#FFD700',
    alignItems: 'center',
    justifyContent: 'center',
  },
  tipEmoji: {
    fontSize: 10,
  },
  tipTitle: {
    fontSize: Typography.fontSize.xs,
    fontWeight: Typography.fontWeight.semibold,
    color: '#B45309',
  },
  tipText: {
    fontSize: Typography.fontSize.xs,
    color: '#92400E',
  },

  // Level badge styles
  levelBadge: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: currentColors.border,
  },
  levelBadgeText: {
    fontSize: Typography.fontSize.xs,
    fontWeight: Typography.fontWeight.semibold,
    backgroundColor: `${currentColors.primary}15`,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
    color: currentColors.primary,
  },
  loadingDots: {
    flexDirection: 'row',
    gap: 4,
  },
  dot: {
    width: 4,
    height: 4,
    borderRadius: 2,
  },
  dotActive: {
    backgroundColor: currentColors.primary,
  },
  dotInactive: {
    backgroundColor: currentColors.border,
  },

  // Typing demo styles
  typingDemo: {
    backgroundColor: currentColors.accent,
    borderRadius: 8,
    padding: 12,
    marginBottom: 16,
  },
  typingIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 8,
  },
  typingDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: currentColors.success,
  },
  typingText: {
    fontSize: Typography.fontSize.xs,
    color: currentColors.muted,
    fontWeight: Typography.fontWeight.medium,
  },
  textInputDemo: {
    minHeight: 80,
    backgroundColor: 'white',
    borderRadius: 6,
    borderWidth: 2,
    borderStyle: 'dashed',
    borderColor: currentColors.border,
    padding: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  demoTrigger: {
    alignItems: 'center',
    gap: 8,
  },
  demoTriggerText: {
    fontSize: Typography.fontSize.sm,
    color: currentColors.muted,
  },
  typedTextDemo: {
    fontSize: Typography.fontSize.sm,
    color: currentColors.foreground,
    lineHeight: Typography.lineHeight.relaxed * Typography.fontSize.sm,
  },
  cursor: {
    color: currentColors.primary,
  },
  analysisIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  analysisText: {
    fontSize: Typography.fontSize.xs,
    color: currentColors.muted,
  },

  // Code demo styles
  codeDemo: {
    backgroundColor: '#1a1a1a',
    borderRadius: 8,
    overflow: 'hidden',
    marginBottom: 16,
  },
  codeHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#2d2d2d',
    paddingHorizontal: 12,
    paddingVertical: 8,
    gap: 8,
  },
  codeControls: {
    flexDirection: 'row',
    gap: 4,
  },
  codeButton: {
    width: 12,
    height: 12,
    borderRadius: 6,
  },
  codeFileName: {
    fontSize: Typography.fontSize.xs,
    color: '#888',
  },
  codeContent: {
    padding: 16,
  },
  codeText: {
    fontSize: Typography.fontSize.sm,
    fontFamily: 'monospace',
  },
  codeKeyword: {
    color: '#569CD6',
  },
  codeVariable: {
    color: '#9CDCFE',
  },
  codeOperator: {
    color: '#D4D4D4',
  },
  codeFunction: {
    color: '#DCDCAA',
  },
  codeParens: {
    color: '#D4D4D4',
  },
  codeNumber: {
    color: '#B5CEA8',
  },
  codeComment: {
    fontSize: Typography.fontSize.sm,
    color: '#6A9955',
    fontFamily: 'monospace',
    marginTop: 8,
  },

  // Preview styles
  previewContainer: {
    backgroundColor: `${currentColors.primary}15`,
    borderRadius: 8,
    padding: 12,
    marginBottom: 16,
  },
  previewHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 8,
  },
  previewTitle: {
    fontSize: Typography.fontSize.sm,
    fontWeight: Typography.fontWeight.semibold,
    color: currentColors.primary,
  },
  previewContent: {
    backgroundColor: 'white',
    borderRadius: 6,
    padding: 16,
    alignItems: 'center',
  },
  counterText: {
    fontSize: Typography.fontSize.xl,
    fontWeight: Typography.fontWeight.bold,
    color: currentColors.foreground,
    marginBottom: 12,
  },
  counterButtons: {
    flexDirection: 'row',
    gap: 8,
  },
  counterButton: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 6,
  },
  counterButtonText: {
    color: 'white',
    fontSize: Typography.fontSize.base,
    fontWeight: Typography.fontWeight.semibold,
  },
  verificationIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  verificationText: {
    fontSize: Typography.fontSize.xs,
    color: currentColors.success,
  },

  // Final slide styles
  finalSlideContainer: {
    alignItems: 'center',
    paddingHorizontal: 20,
    gap: 24,
  },
  finalTitle: {
    fontSize: Typography.fontSize['2xl'],
    fontWeight: Typography.fontWeight.bold,
    color: currentColors.foreground,
    textAlign: 'center',
  },
  journeyContainer: {
    flexDirection: 'row',
    gap: 16,
    marginBottom: 8,
  },
  journeyStep: {
    flex: 1,
    alignItems: 'center',
    gap: 8,
  },
  journeyIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    ...Shadows.default,
  },
  journeyTitle: {
    fontSize: Typography.fontSize.base,
    fontWeight: Typography.fontWeight.bold,
    color: currentColors.foreground,
    textAlign: 'center',
  },
  journeyDesc: {
    fontSize: Typography.fontSize.sm,
    color: currentColors.muted,
    textAlign: 'center',
  },
  featuresGrid: {
    gap: 16,
    width: '100%',
  },
  featureCard: {
    backgroundColor: 'white',
    padding: 16,
    borderRadius: 12,
    alignItems: 'center',
    gap: 8,
    ...Shadows.md,
    elevation: 6,
    borderWidth: 1,
    borderColor: currentColors.borderLight,
  },
  featureIconContainer: {
    width: 60,
    height: 60,
    borderRadius: 30,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  featureCardTitle: {
    fontSize: Typography.fontSize.base,
    fontWeight: Typography.fontWeight.semibold,
    color: currentColors.foreground,
  },
  featureCardText: {
    fontSize: Typography.fontSize.sm,
    color: currentColors.muted,
    textAlign: 'center',
    lineHeight: Typography.lineHeight.relaxed * Typography.fontSize.sm,
  },
  proTipContainer: {
    backgroundColor: '#FFF9E6',
    borderColor: '#FFE066',
    borderWidth: 1,
    borderRadius: 12,
    padding: 16,
    alignItems: 'center',
    gap: 12,
    width: '100%',
    ...Shadows.md,
    elevation: 6,
  },
  proTipIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#FFD700',
    alignItems: 'center',
    justifyContent: 'center',
    ...Shadows.default,
    elevation: 4,
  },
  proTipTitle: {
    fontSize: Typography.fontSize.lg,
    fontWeight: Typography.fontWeight.bold,
    color: '#B45309',
    textAlign: 'center',
  },
  proTipText: {
    fontSize: Typography.fontSize.sm,
    color: '#92400E',
    textAlign: 'center',
    lineHeight: Typography.lineHeight.relaxed * Typography.fontSize.sm,
  },




});
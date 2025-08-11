import React, { useState, useEffect } from 'react';
import { StyleSheet, ScrollView, Pressable, View, Text, ActivityIndicator, TouchableOpacity } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { reviewService, GetDueReviewsResponse, ReviewAtom } from '@/src/services/api/unifiedReviewService';
import { notesService, Note, UserLearningStatistics } from '@/src/services/api/notesService';
import { atomService, UIAtom } from '@/src/services/api/atomService';
import { useAuth } from '@/src/context/AuthContext';
import { SizedAvatar } from '@/src/components/shared/ui';
import { SimpleEnhancedAIFloatingButton, EnhancedChatModalWrapper } from '@/src/components/ai-chat';
import { currentColors, Shadows } from '@/src/constants';
import { getReviewLevelColor } from '@/src/utils/unifiedReviewUtils';
import { userService, UserProfile } from '@/src/services/api/userService';
import { useTranslation } from '@/src/hooks/useTranslation';

interface BackendAtom {
  atomId: string;
  id: string;
  title: string;
  content: string;
}

const ViewAllButton = ({ onPress }: { onPress: () => void }) => {
  const [isPressed, setIsPressed] = useState(false);
  const { t } = useTranslation();

  return (
    <Pressable
      onPress={onPress}
      onPressIn={() => setIsPressed(true)}
      onPressOut={() => setIsPressed(false)}
      style={[
        styles.viewAllButton,
        isPressed && { backgroundColor: `${currentColors.primary}15` }
      ]}
    >
      <Text style={[
        styles.viewAllText,
        isPressed && { color: currentColors.primary }
      ]}>
        {t('mobile.viewAll')}
      </Text>
    </Pressable>
  );
};

// Score indicator component that fills a single icon in parts
const ScoreIndicator = ({ 
  score, 
  icon, 
  filledColor, 
  emptyColor = currentColors.muted + '40'
}: { 
  score: number, 
  icon: 'bug' | 'star',
  filledColor: string,
  emptyColor?: string
}) => {
  const iconSize = 16;
  const fillPercentage = (score / 5) * 100;

  return (
    <View style={{ flexDirection: 'row', alignItems: 'center' }}>
      {/* Icon with fill effect */}
      <View style={{ position: 'relative', width: iconSize, height: iconSize }}>
        {/* Empty icon background */}
        {icon === 'bug' ? (
          <MaterialCommunityIcons
            name="bug-outline"
            size={iconSize}
            color={emptyColor}
            style={{ position: 'absolute' }}
          />
        ) : (
          <Ionicons
            name={`${icon}-outline`}
            size={iconSize}
            color={emptyColor}
            style={{ position: 'absolute' }}
          />
        )}
        {/* Filled icon overlay */}
        <View style={{
          position: 'absolute',
          width: `${fillPercentage}%`,
          height: '100%',
          overflow: 'hidden'
        }}>
          {icon === 'bug' ? (
            <MaterialCommunityIcons
              name="bug"
              size={iconSize}
              color={filledColor}
              style={{ position: 'absolute' }}
            />
          ) : (
            <Ionicons
              name={icon}
              size={iconSize}
              color={filledColor}
              style={{ position: 'absolute' }}
            />
          )}
        </View>
      </View>
      
      {/* Simple score text */}
      <Text style={[styles.scoreText, { color: currentColors.muted + '99' }]}>
        {score}/5
      </Text>
    </View>
  );
};

export default function HomeScreen() {
  const insets = useSafeAreaInsets();
  const { getToken, user } = useAuth();
  const { t } = useTranslation();
  const [userName, setUserName] = useState('');
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [todayReviewAtoms, setTodayReviewAtoms] = useState<ReviewAtom[]>([]);
  const [isLoadingReviews, setIsLoadingReviews] = useState(true);
  const [reviewError, setReviewError] = useState<string | null>(null);
  const [reviewMetadata, setReviewMetadata] = useState<GetDueReviewsResponse | null>(null);
  const [recentNotes, setRecentNotes] = useState<Note[]>([]);
  const [isLoadingNotes, setIsLoadingNotes] = useState(true);
  const [userStatistics, setUserStatistics] = useState<UserLearningStatistics | null>(null);
  const [isLoadingStatistics, setIsLoadingStatistics] = useState(true);
  const [userAtoms, setUserAtoms] = useState<UIAtom[]>([]);
  const [isLoadingAtoms, setIsLoadingAtoms] = useState(true);

  // AI Chat state
  const [isChatVisible, setIsChatVisible] = useState(false);

  // Chat visibility state management
  useEffect(() => {
    // Chat visibility changed - no logging needed in production
  }, [isChatVisible]);

  // Get appropriate greeting based on time of day
  const getGreeting = (): string => {
    const hour = new Date().getHours();
    if (hour >= 5 && hour < 12) return t('mobile.goodMorning');
    if (hour >= 12 && hour < 17) return t('mobile.goodAfternoon');
    if (hour >= 17 && hour < 22) return t('mobile.goodEvening');
    return t('mobile.goodEvening'); // Use evening for night as well
  };

  // Function to get the most recent activity and its type
  const getMostRecentActivity = (note: Note): { time: Date; type: 'created' | 'updated' } => {
    const createdAt = new Date(note.createdAt);
    const updatedAt = note.updatedAt ? new Date(note.updatedAt) : null;
    
    if (!updatedAt || createdAt > updatedAt) {
      return { time: createdAt, type: 'created' };
    }
    return { time: updatedAt, type: 'updated' };
  };

  // Function to format relative time with action
  const formatRelativeTimeWithAction = (date: Date, action: 'created' | 'updated'): string => {
    const now = new Date()
    const diffMs = now.getTime() - date.getTime()
    const diffMinutes = Math.floor(diffMs / (1000 * 60))
    const diffHours = Math.floor(diffMs / (1000 * 60 * 60))
    const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24))

    const actionText = action === 'created' ? t('notes.created') : t('notes.updated');

    if (diffMinutes < 1) return `${actionText} ${t('home.justNow')}`
    if (diffMinutes < 60) return `${actionText} ${diffMinutes}m ${t('time.ago')}`
    if (diffHours < 24) return `${actionText} ${diffHours}h ${t('time.ago')}`
    if (diffDays === 0) return `${actionText} ${t('time.today')}`
    if (diffDays === 1) return `${actionText} 1 ${t('time.day')} ${t('time.ago')}`
    if (diffDays < 7) return `${actionText} ${diffDays} ${t('time.days')} ${t('time.ago')}`
    if (diffDays < 14) return `${actionText} 1 ${t('time.week')} ${t('time.ago')}`
    if (diffDays < 30) return `${actionText} ${Math.floor(diffDays / 7)} ${t('time.weeks')} ${t('time.ago')}`
    return `${actionText} ${Math.floor(diffDays / 30)} ${t('time.months')} ${t('time.ago')}`
  };

  // Function to sort notes by most recent activity
  const sortNotesByRecentActivity = (notes: Note[]): Note[] => {
    return notes
      .filter(note => !note.isArchived) // Exclude archived notes
      .sort((a, b) => {
        const timeA = getMostRecentActivity(a).time.getTime();
        const timeB = getMostRecentActivity(b).time.getTime();
        return timeB - timeA; // Most recent first
      });
  };

  // Fetch recent notes
  const fetchRecentNotes = async () => {
    try {
      setIsLoadingNotes(true);
      console.log('🔄 Starting to fetch notes...');
      
      // Get user ID from AuthContext
      if (!user || !user.userid) {
        console.error('❌ No user ID available for fetching notes');
        setRecentNotes([]);
        return;
      }
      
      const userId = user.userid;
      console.log('📡 Fetching notes for user:', userId);
      
      // Use getNotesByUserWithAtoms to get only current user's notes
      const response = await notesService.getNotesByUserWithAtoms(true, userId, false); // Get non-archived notes
      
      console.log('📡 Raw notes API response:', {
        status: response.status,
        error: response.error,
        dataExists: !!response.data,
        success: response.data?.success,
        dataStructure: response.data ? Object.keys(response.data) : 'no data'
      });
      
      if (response.error) {
        console.error('❌ API Error:', response.error);
        return;
      }
      
      if (!response.data) {
        console.error('❌ No response data received');
        return;
      }
      
      if (!response.data.success) {
        console.error('❌ API returned unsuccessful response:', response.data.message);
        return;
      }
      
      if (!response.data.data) {
        console.error('❌ No data object in successful response');
        return;
      }
      
      // response.data.data is directly an array of notes, not a paginated object
      const notes = response.data.data || [];
      
      console.log('📊 Notes data structure:', {
        notesCount: notes.length,
        isArray: Array.isArray(notes)
      });
      
      if (notes.length > 0) {
        console.log('📝 First note sample:', {
          noteId: notes[0].noteId,
          title: notes[0].title,
          createdAt: notes[0].createdAt,
          updatedAt: notes[0].updatedAt,
          isArchived: notes[0].isArchived
        });
        
        const sortedNotes = sortNotesByRecentActivity(notes);
        console.log('🔄 After sorting - notes count:', sortedNotes.length);
        
        setRecentNotes(sortedNotes.slice(0, 3)); // Take only the 3 most recent
        console.log('✅ Loaded recent notes:', sortedNotes.slice(0, 3).map(note => ({
          title: note.title,
          mostRecentTime: getMostRecentActivity(note).time.toISOString(),
          activityType: getMostRecentActivity(note).type
        })));
      } else {
        console.log('ℹ️ No notes found for user');
        setRecentNotes([]);
      }
    } catch (error) {
      console.error('❌ Error fetching recent notes:', error);
      if (error instanceof Error) {
        console.error('❌ Error details:', {
          message: error.message,
          stack: error.stack
        });
      }
    } finally {
      setIsLoadingNotes(false);
    }
  };

  // Fetch user statistics
  const fetchUserStatistics = async () => {
    try {
      setIsLoadingStatistics(true);
      console.log('📊 Fetching user statistics...');
      
      const response = await notesService.getUserStatistics();
      
      if (response.error) {
        console.error('❌ Error fetching statistics:', response.error);
        return;
      }
      
      if (response.data && response.data.data) {
        setUserStatistics(response.data.data);
        console.log('✅ User statistics loaded successfully');
      } else {
        console.warn('⚠️ No statistics data available');
      }
    } catch (error) {
      console.error('❌ Failed to fetch user statistics:', error);
    } finally {
      setIsLoadingStatistics(false);
    }
  };

  // Fetch user's atoms
  const fetchUserAtoms = async () => {
    try {
      setIsLoadingAtoms(true);
      if (!user?.userid) {
        console.error('❌ No user ID available for fetching atoms');
        return;
      }
      const atoms = await atomService.getAtomsByUser(user.userid);
      setUserAtoms(atoms);
    } catch (error) {
      console.error('Error fetching user atoms:', error);
    } finally {
      setIsLoadingAtoms(false);
    }
  };

  useEffect(() => {
    if (user?.userid) {
      fetchUserAtoms();
    }
  }, [user?.userid]);

  useEffect(() => {
    const fetchUserProfile = async () => {
      if (user?.userid) {
        console.log('🏠 [HOME] Fetching user profile for:', user.userid);
        const profileResponse = await userService.getUserProfile(user.userid);
        if (profileResponse && profileResponse.success && profileResponse.data) {
          const profile = userService.convertToUserProfile(profileResponse.data);
          setUserProfile(profile);
          setUserName(profile.fullName || profile.firstName + ' ' + profile.lastName || user.email || 'User');

          console.log('🏠 [HOME] User profile loaded:', {
            userId: profile.userId,
            fullName: profile.fullName,
            hasAvatar: !!profile.avatar,
            avatar: profile.avatar,
            avatarLength: profile.avatar?.length || 0
          });
        } else {
          console.error('❌ [HOME] Failed to fetch user profile:', profileResponse?.message);
        }
      }
    };
    fetchUserProfile();
  }, [user?.userid]);

  // Fetch review data and recent notes from backend
  useEffect(() => {
    const fetchData = async () => {
      try {
        setIsLoadingReviews(true);
        setReviewError(null);

        if (!user?.userid) {
          console.error('❌ No user ID available');
          setReviewError('Authentication required');
          return;
        }

        // Get today's review atoms
        const metadata = await reviewService.getTodayReviewAtoms(user.userid, 15);
        
        if (metadata) {
          setReviewMetadata(metadata);
          setTodayReviewAtoms(metadata.dueAtoms);
          console.log(`✅ Loaded ${metadata.dueAtoms.length} due atoms from backend`);
        } else {
          console.log('ℹ️ No review atoms available');
          setTodayReviewAtoms([]);
        }

        // Fetch recent notes
        await fetchRecentNotes();
        
        // Fetch user statistics
        await fetchUserStatistics();
      } catch (error) {
        console.error('❌ Error fetching data:', error);
        setReviewError('Network error occurred');
      } finally {
        setIsLoadingReviews(false);
      }
    };

    fetchData();
  }, [user, getToken]);

  // Handle atom press
  const handleAtomPress = (atomId: string): void => {
    router.push('/atoms/[id]/index' as any);
  };

  // Handle start review session
  const handleStartReview = () => {
    console.log('Start review session');
    router.push('/unifiedReview/session' as any);
  };

  // Handle view all reviews
  const handleViewAllReviews = () => {
    router.push('/unifiedReview/session' as any);
  };

  // Handle note press
  const handleNotePress = (noteId: string): void => {
    router.push('/notes/[noteId]/index' as any);
  };

  // Hardcoded stats values
  const getKnowledgeHealthPercentage = () => 78;
  const getTotalAtoms = () => userAtoms.length;
  const getDayStreak = () => 12;
  const getWeeklyProgressPercentage = () => 85;

  // Get level badge background color (light background like Overdue)
  const getLevelBadgeBackgroundColor = (level: number) => {
    switch (level) {
      case 1:
        return `${currentColors.success}15`; // Light green background - Level 1
      case 2:
        return `${currentColors.warning}15`; // Light amber background - Level 2  
      case 3:
        return `${currentColors.secondary}15`; // Light purple background - Level 3
      default:
        return `${currentColors.muted}15`; // Light gray background
    }
  };

  // Get level badge text color (colored text like Overdue)
  const getLevelBadgeTextColor = (level: number) => {
    switch (level) {
      case 1:
        return currentColors.success; // Green text - Level 1
      case 2:
        return currentColors.warning; // Amber text - Level 2  
      case 3:
        return currentColors.secondary; // Purple text - Level 3
      default:
        return currentColors.muted; // Gray text
    }
  };

  // Get review level color
  const getReviewLevelBgColor = (level: number | undefined): string => {
    if (!level) return `${currentColors.muted}15`;
    return `${getReviewLevelColor(level)}15`;
  };

  const getReviewLevelTextColor = (level: number | undefined): string => {
    if (!level) return currentColors.muted;
    return getReviewLevelColor(level);
  };

  // Get mastery color based on percentage
  const getMasteryColor = (percentage: number): string => {
    if (percentage >= 80) return currentColors.success;
    if (percentage >= 60) return currentColors.warning;
    if (percentage >= 40) return currentColors.primary;
    return currentColors.error;
  };

  // Calculate mastery percentage based on review level
  const getMasteryPercentage = (level: number | undefined): number => {
    if (!level) return 0;
    switch (level) {
      case 1: return 33;
      case 2: return 66;
      case 3: return 100;
      default: return 0;
    }
  };

  // Get score color based on value
  const getScoreColor = (score: number): string => {
    if (score >= 0.8) return currentColors.error;    // red
    if (score >= 0.6) return currentColors.warning;  // amber
    return currentColors.success;                    // green
  };

  return (
    <View style={[styles.container, { backgroundColor: currentColors.background }]}>
      {/* Header with Avatar and Notification */}
      <View style={[styles.header, { paddingTop: insets.top + 8, backgroundColor: currentColors.card }]}>
        <View style={styles.headerContent}>
          <View style={styles.userSection}>
            <SizedAvatar
              size="medium"
              uri={userProfile?.avatar}
              fallbackText={userService.getUserInitials(userProfile)}
              showVerifiedBadge={false}
              onPress={() => router.push('/(tabs)/profile')}
            />
            <View style={styles.greetingSection}>
              <Text style={[styles.greetingText, { color: currentColors.muted }]}>{getGreeting()}</Text>
              <Text style={[styles.userName, { color: currentColors.foreground }]}>{userProfile?.fullName || userName}</Text>
            </View>
          </View>
          <TouchableOpacity style={styles.notificationButton}>
            <Ionicons name="notifications-outline" size={24} color={currentColors.foreground} />
            {isLoadingReviews ? (
              <View style={[styles.notificationBadge, { backgroundColor: currentColors.muted }]}>
                <ActivityIndicator size={8} color="white" />
              </View>
            ) : todayReviewAtoms.length > 0 && (
              <View style={[styles.notificationBadge, { backgroundColor: currentColors.error }]}>
                <Text style={styles.notificationText}>{todayReviewAtoms.length}</Text>
              </View>
            )}
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView 
        style={styles.scrollContainer}
        contentContainerStyle={styles.contentContainer}
        showsVerticalScrollIndicator={false}
      >
        {/* Knowledge Health Hero Card */}
        <View style={[styles.heroCard, { backgroundColor: currentColors.success }]}>
          <View style={styles.heroContent}>
            <View style={styles.heroLeft}>
              <Text style={styles.heroLabel}>{t('home.knowledgeHealth')}</Text>
              <Text style={styles.heroValue}>{getKnowledgeHealthPercentage()}%</Text>
              <Text style={styles.heroSubtext}>
                {getKnowledgeHealthPercentage() >= 80 ? t('home.excellentProgress') :
                 getKnowledgeHealthPercentage() >= 60 ? t('home.goodProgress') :
                 getKnowledgeHealthPercentage() >= 40 ? t('home.keepGoing') : t('home.gettingStarted')}
              </Text>
            </View>
            <View style={styles.heroRight}>
              <View style={styles.circularProgress}>
                <View style={[styles.progressRing, { borderColor: 'rgba(255,255,255,0.3)' }]}>
                  <View style={[styles.progressRingActive, { 
                    borderColor: 'white',
                    transform: [{ rotate: `${(getKnowledgeHealthPercentage() / 100) * 360}deg` }]
                  }]} />
                </View>
                <Ionicons name="school" size={32} color="white" style={styles.progressIcon} />
              </View>
            </View>
          </View>
        </View>

        {/* Stats Dashboard */}
        <View style={styles.statsContainer}>
          <View style={[styles.statItem, { backgroundColor: currentColors.card }]}>
            <View style={[styles.statIconContainer, { backgroundColor: '#E3F2FD' }]}>
              <Ionicons name="book-outline" size={24} color="#2196F3" />
            </View>
            <Text style={[styles.statValue, { color: currentColors.foreground }]}>{getTotalAtoms()}</Text>
            <Text style={[styles.statLabel, { color: currentColors.foreground }]}>{t('home.totalAtoms')}</Text>
          </View>

          <View style={[styles.statItem, { backgroundColor: currentColors.card }]}>
            <View style={[styles.statIconContainer, { backgroundColor: `${currentColors.warning}15` }]}>
              <Ionicons name="flame" size={20} color={currentColors.warning} />
            </View>
            <Text style={[styles.statValue, { color: currentColors.foreground }]}>{getDayStreak()}</Text>
            <Text style={[styles.statLabel, { color: currentColors.muted }]}>{t('home.dayStreak')}</Text>
          </View>

          <View style={[styles.statItem, { backgroundColor: currentColors.card }]}>
            <View style={[styles.statIconContainer, { backgroundColor: `${currentColors.secondary}15` }]}>
              <Ionicons name="trending-up" size={20} color={currentColors.secondary} />
            </View>
            <Text style={[styles.statValue, { color: currentColors.foreground }]}>{getWeeklyProgressPercentage()}%</Text>
            <Text style={[styles.statLabel, { color: currentColors.muted }]}>{t('home.weeklyGoal')}</Text>
          </View>
        </View>

        {/* Today's Review Section */}
        <View style={styles.sectionContainer}>
          <View style={styles.sectionHeader}>
            <Text style={[styles.sectionTitle, { color: currentColors.foreground }]}>Today&apos;s Review</Text>
            <ViewAllButton onPress={handleViewAllReviews} />
          </View>

          {isLoadingReviews ? (
            <View style={[styles.emptyCard, { backgroundColor: currentColors.card }]}>
              <ActivityIndicator size="large" color={currentColors.primary} style={styles.emptyIcon} />
              <Text style={[styles.emptyTitle, { color: currentColors.foreground }]}>{t('home.loadingReviews')}</Text>
              <Text style={[styles.emptyText, { color: currentColors.muted }]}>
                {t('home.fetchingAtoms')}
                {reviewMetadata?.estimatedReviewTimeMinutes && reviewMetadata.estimatedReviewTimeMinutes > 0 && (
                  ` • ~${reviewMetadata.estimatedReviewTimeMinutes} min`
                )}
              </Text>
            </View>
          ) : reviewError ? (
            <View style={[styles.emptyCard, { backgroundColor: currentColors.card }]}>
              <Ionicons name="alert-circle" size={48} color={currentColors.error} style={styles.emptyIcon} />
              <Text style={[styles.emptyTitle, { color: currentColors.foreground }]}>{t('home.unableToLoadReviews')}</Text>
              <Text style={[styles.emptyText, { color: currentColors.muted }]}>
                {reviewError}
              </Text>
              <TouchableOpacity 
                style={[styles.retryButton, { backgroundColor: currentColors.primary }]}
                onPress={() => {
                  if (user?.userid) {
                    const fetchData = async () => {
                      try {
                        setIsLoadingReviews(true);
                        setReviewError(null);
                        const metadata = await reviewService.getTodayReviewAtoms(user.userid, 15);
                        if (metadata) {
                          setReviewMetadata(metadata);
                          setTodayReviewAtoms(metadata.dueAtoms);
                        } else {
                          setTodayReviewAtoms([]);
                        }
                      } catch (error) {
                        setReviewError('Network error occurred');
                      } finally {
                        setIsLoadingReviews(false);
                      }
                    };
                    fetchData();
                  }
                }}
              >
                <Text style={styles.retryButtonText}>{t('home.tryAgain')}</Text>
              </TouchableOpacity>
            </View>
          ) : todayReviewAtoms.length === 0 ? (
            <View style={[styles.emptyCard, { backgroundColor: currentColors.card }]}>
              <Ionicons name="checkmark-circle" size={48} color={currentColors.success} style={styles.emptyIcon} />
              <Text style={[styles.emptyTitle, { color: currentColors.foreground }]}>{t('home.allCaughtUp')}</Text>
              <Text style={[styles.emptyText, { color: currentColors.muted }]}>
                {t('home.completedAllReviews')}
              </Text>
            </View>
          ) : (
            <>
              {todayReviewAtoms.slice(0, 3).map((atom: ReviewAtom, index: number) => (
                <TouchableOpacity 
                  key={atom.atomId || `atom-${index}-${Date.now()}`}
                  style={[styles.focusCard, { backgroundColor: currentColors.card }]}
                  onPress={() => handleAtomPress(atom.atomId)}
                >
                  <View style={styles.focusCardContent}>
                    {/* Circular Progress Mastery Indicator */}
                    <View style={styles.masteryIndicatorContainer}>
                      <View style={styles.circularProgressContainer}>
                        {/* Background circle */}
                        <View style={[styles.circularProgressBackground, {
                          borderColor: (atom.reviewLevel ?? 0) >= 3 ? `${currentColors.success}20` :
                                      (atom.reviewLevel ?? 0) >= 2 ? `${currentColors.warning}20` : `${currentColors.error}20`
                        }]} />
                        
                        {/* Progress overlay based on percentage */}
                        {(atom.reviewLevel ?? 0) > 0 && (
                          <View style={[styles.circularProgressOverlay, {
                            borderColor: (atom.reviewLevel ?? 0) >= 3 ? currentColors.success :
                                        (atom.reviewLevel ?? 0) >= 2 ? currentColors.warning : currentColors.error,
                            // Simple progress indication
                            borderTopWidth: 3,
                            borderRightWidth: (atom.reviewLevel ?? 0) >= 1 ? 3 : 0,
                            borderBottomWidth: (atom.reviewLevel ?? 0) >= 2 ? 3 : 0,
                            borderLeftWidth: (atom.reviewLevel ?? 0) >= 3 ? 3 : 0,
                          }]} />
                        )}
                        
                        {/* Center text */}
                        <View style={styles.masteryTextContainer}>
                          <Text style={[styles.masteryPercent, { color: currentColors.foreground }]}>
                            {getMasteryPercentage(atom.reviewLevel)}%
                          </Text>
                        </View>
                      </View>
                    </View>
                    
                    <View style={styles.focusContent}>
                      {/* Title */}
                      <View style={styles.titleRow}>
                        <Text style={[styles.focusTitle, { color: currentColors.foreground }]} numberOfLines={1}>
                          {atom.title}
                        </Text>
                      </View>
                      
                      {/* Tags */}
                      {atom.tags && atom.tags.length > 0 && (
                        <View style={styles.tagsContainer}>
                          {atom.tags.slice(0, 2).map((tag: string, tagIndex: number) => (
                            <View 
                              key={`${atom.atomId}-tag-${tagIndex}`}
                              style={[styles.tag, { backgroundColor: `${currentColors.muted}15` }]}
                            >
                              <Text style={[styles.tagText, { color: currentColors.muted }]}>{tag.toUpperCase()}</Text>
                            </View>
                          ))}
                          {atom.tags.length > 2 && (
                            <Text style={[styles.moreTagsText, { color: currentColors.muted }]}>
                              +{atom.tags.length - 2}
                            </Text>
                          )}
                        </View>
                      )}
                      
                      {/* Meta information */}
                      <View style={styles.focusMeta}>
                        <View style={styles.metaLeft}>
                          {/* Difficulty Score */}
                          {atom.difficultyScore && (
                            <View style={styles.scoreItem}>
                              <ScoreIndicator
                                score={atom.difficultyScore}
                                icon="bug"
                                filledColor={currentColors.primary}
                              />
                            </View>
                          )}
                          
                          {/* Importance Score */}
                          {atom.importanceScore && (
                            <View style={styles.scoreItem}>
                              <ScoreIndicator
                                score={atom.importanceScore}
                                icon="star"
                                filledColor={currentColors.warning}
                              />
                            </View>
                          )}
                        </View>
                        
                        {/* Note Title */}
                        {atom.noteTitle && (
                          <View style={styles.noteContainer}>
                            <Text style={[styles.noteText, { color: currentColors.muted }]} numberOfLines={1}>
                              From: {atom.noteTitle}
                            </Text>
                          </View>
                        )}
                      </View>
                    </View>
                  </View>
                </TouchableOpacity>
              ))}

              {/* Start Review Session Button */}
              <TouchableOpacity 
                style={[styles.startReviewButton, { backgroundColor: currentColors.primary }]}
                onPress={handleStartReview}
              >
                <Ionicons name="play-circle" size={20} color="white" />
                <Text style={styles.startReviewButtonText}>{t('home.startReviewSession')}</Text>
              </TouchableOpacity>
            </>
          )}
        </View>

        {/* Quick Actions Grid */}
        <View style={styles.sectionContainer}>
          <Text style={[styles.sectionTitle, { color: currentColors.foreground }]}>Quick Actions</Text>
          <View style={styles.actionsGrid}>
            <TouchableOpacity 
              style={[styles.actionCard, { backgroundColor: currentColors.card }]}
              onPress={() => router.push('/notes/create')}
            >
              <View style={[styles.actionIcon, { backgroundColor: `${currentColors.primary}15` }]}>
                <Ionicons name="add" size={24} color={currentColors.primary} />
              </View>
              <Text style={[styles.actionText, { color: currentColors.foreground }]}>{t('home.createNote')}</Text>
            </TouchableOpacity>

            <TouchableOpacity 
              style={[styles.actionCard, { backgroundColor: currentColors.card }]}
              onPress={() => router.push('/(tabs)/knowledge')}
            >
              <View style={[styles.actionIcon, { backgroundColor: '#1E88E515' }]}>
                <Ionicons name="git-network" size={24} color="#1E88E5" />
              </View>
              <Text style={[styles.actionText, { color: currentColors.foreground }]}>{t('home.knowledgeGraph')}</Text>
            </TouchableOpacity>

            <TouchableOpacity 
              style={[styles.actionCard, { backgroundColor: currentColors.card }]}
              onPress={() => router.push('/(tabs)/profile')}
            >
              <View style={[styles.actionIcon, { backgroundColor: `${currentColors.warning}15` }]}>
                <Ionicons name="analytics" size={24} color={currentColors.warning} />
              </View>
              <Text style={[styles.actionText, { color: currentColors.foreground }]}>{t('home.analytics')}</Text>
            </TouchableOpacity>

            <TouchableOpacity 
              style={[styles.actionCard, { backgroundColor: currentColors.card }]}
              onPress={() => router.push('/(tabs)/review')}
            >
              <View style={[styles.actionIcon, { backgroundColor: `${currentColors.success}15` }]}>
                <Ionicons name="school" size={24} color={currentColors.success} />
              </View>
              <Text style={[styles.actionText, { color: currentColors.foreground }]}>{t('home.studyMode')}</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Recent Activity */}
        <View style={styles.sectionContainer}>
          <View style={styles.sectionHeader}>
            <Text style={[styles.sectionTitle, { color: currentColors.foreground }]}>Recent Notes</Text>
            <ViewAllButton onPress={() => router.push('/notes')} />
          </View>
          
          {isLoadingNotes ? (
            <View style={[styles.recentCard, { backgroundColor: currentColors.card }]}>
              <View style={styles.loadingContainer}>
                <ActivityIndicator size="small" color={currentColors.primary} />
                <Text style={[styles.loadingText, { color: currentColors.muted }]}>{t('home.loadingRecentNotes')}</Text>
              </View>
            </View>
          ) : recentNotes.length === 0 ? (
            <View style={[styles.recentCard, { backgroundColor: currentColors.card }]}>
              <View style={styles.emptyRecentContainer}>
                <Ionicons name="document-outline" size={32} color={currentColors.muted} style={{ opacity: 0.5 }} />
                <Text style={[styles.emptyRecentText, { color: currentColors.muted }]}>{t('home.noNotesYet')}</Text>
                <TouchableOpacity 
                  style={[styles.createNoteButton, { backgroundColor: currentColors.primary }]}
                  onPress={() => router.push('/notes/create')}
                >
                  <Text style={styles.createNoteButtonText}>{t('home.createFirstNote')}</Text>
                </TouchableOpacity>
              </View>
            </View>
          ) : (
            <View style={[styles.recentCard, { backgroundColor: currentColors.card }]}>
              {recentNotes.slice(0, 3).map((note, index) => {
                const activity = getMostRecentActivity(note);
                return (
                  <TouchableOpacity
                    key={note.noteId}
                    style={[
                      styles.noteItem,
                      { backgroundColor: currentColors.card },
                      index < recentNotes.length - 1 && styles.noteItemBorder
                    ]}
                    onPress={() => handleNotePress(note.noteId)}
                  >
                    <View style={[styles.noteDot, { backgroundColor: currentColors.primary }]} />
                    <View style={styles.noteContent}>
                      <Text style={[styles.noteTitle, { color: currentColors.foreground }]} numberOfLines={1}>
                        {note.title}
                      </Text>
                      <Text style={[styles.noteTime, { color: currentColors.muted }]}>
                        {note.atomCount} {note.atomCount <= 1 ? t('home.atom') : t('home.atoms')}  •  {formatRelativeTimeWithAction(activity.time, activity.type)}
                      </Text>
                    </View>
                  </TouchableOpacity>
                );
              })}
            </View>
          )}
        </View>
      </ScrollView>

      {/* AI Chat Floating Button - giữ bên phải */}
      <SimpleEnhancedAIFloatingButton
        onPress={() => setIsChatVisible(true)}
        isActive={isChatVisible}
        hasUnreadMessages={false}
        size="medium"
      />

      {/* AI Chat Modal */}
      <EnhancedChatModalWrapper
        visible={isChatVisible}
        onClose={() => setIsChatVisible(false)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  progressIcon: {
    position: 'absolute',
  },
  
  // Header Section
  header: {
    paddingHorizontal: 20,
    paddingBottom: 16,
    ...Shadows.md,
  },
  headerContent: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  userSection: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10, // Add space between avatar and greeting section
  },

  greetingSection: {
    justifyContent: 'center',
  },
  greetingText: {
    fontSize: 14,
    fontWeight: '500',
  },
  userName: {
    fontSize: 18,
    fontWeight: '700',
    marginTop: 2,
  },
  notificationButton: {
    position: 'relative',
    padding: 8,
  },
  notificationBadge: {
    position: 'absolute',
    top: 4,
    right: 4,
    width: 18,
    height: 18,
    borderRadius: 9,
    justifyContent: 'center',
    alignItems: 'center',
  },
  notificationText: {
    color: 'white',
    fontSize: 10,
    fontWeight: '700',
  },

  // Scroll Container
  scrollContainer: {
    flex: 1,
  },
  contentContainer: {
    paddingBottom: 120, // Space for FAB and tab bar
  },

  // Hero Card - Knowledge Health
  heroCard: {
    marginHorizontal: 20,
    marginTop: 20,
    marginBottom: 20,
    borderRadius: 20,
    padding: 24,
    ...Shadows.lg,
  },
  heroContent: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  heroLeft: {
    flex: 1,
  },
  heroLabel: {
    color: 'rgba(255,255,255,0.8)',
    fontSize: 16,
    fontWeight: '500',
    marginBottom: 8,
  },
  heroValue: {
    color: 'white',
    fontSize: 36,
    fontWeight: '800',
    lineHeight: 40,
    marginBottom: 4,
  },
  heroSubtext: {
    color: 'rgba(255,255,255,0.9)',
    fontSize: 14,
    fontWeight: '500',
  },
  heroRight: {
    marginLeft: 20,
  },
  circularProgress: {
    width: 80,
    height: 80,
    justifyContent: 'center',
    alignItems: 'center',
  },
  progressRing: {
    width: 80,
    height: 80,
    borderRadius: 40,
    borderWidth: 4,
    position: 'absolute',
  },
  progressRingActive: {
    width: 80,
    height: 80,
    borderRadius: 40,
    borderWidth: 4,
    borderLeftColor: 'transparent',
    borderBottomColor: 'transparent',
    borderRightColor: 'transparent',
  },
  // Stats Container
  statsContainer: {
    flexDirection: 'row',
    paddingHorizontal: 20,
    gap: 12,
    marginBottom: 24,
  },
  statItem: {
    flex: 1,
    padding: 16,
    borderRadius: 16,
    alignItems: 'center',
    ...Shadows.md,
  },
  statIconContainer: {
    width: 40,
    height: 40,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 8,
  },
  statValue: {
    fontSize: 20,
    fontWeight: '700',
    marginBottom: 4,
  },
  statLabel: {
    fontSize: 12,
    textAlign: 'center',
    fontWeight: '500',
  },

  // Section Container
  sectionContainer: {
    marginBottom: 32,
    paddingHorizontal: 20,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  sectionTitle: {
    fontSize: 22,
    fontWeight: '700',
  },

  // Score Items
  scoreItem: {
    flexDirection: 'row',
    alignItems: 'center',
    marginRight: 16,
  },
  scoreText: {
    fontSize: 11,
    marginLeft: 4,
  },

  // Note Container
  noteContainer: {
    flex: 1,
    marginLeft: 12,
  },
  noteText: {
    fontSize: 12,
    fontStyle: 'italic',
  },

  // Empty Card
  emptyCard: {
    padding: 32,
    borderRadius: 16,
    alignItems: 'center',
    ...Shadows.md,
  },
  emptyIcon: {
    marginBottom: 16,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '700',
    marginBottom: 8,
  },
  emptyText: {
    fontSize: 15,
    textAlign: 'center',
    lineHeight: 22,
  },
  retryButton: {
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 12,
    marginTop: 16,
  },
  retryButtonText: {
    color: 'white',
    fontWeight: '600',
    fontSize: 15,
  },

  // Focus Cards
  focusCard: {
    padding: 16,
    borderRadius: 16,
    marginBottom: 12,
    ...Shadows.md,
  },
  focusCardContent: {
    flexDirection: 'row',
    alignItems: 'center',
  },

  // Circular Progress Mastery Indicator
  masteryIndicatorContainer: {
    marginRight: 16,
  },
  circularProgressContainer: {
    width: 50,
    height: 50,
    position: 'relative',
    justifyContent: 'center',
    alignItems: 'center',
  },
  circularProgressBackground: {
    width: 50,
    height: 50,
    borderRadius: 25,
    borderWidth: 3,
    position: 'absolute',
  },
  circularProgressOverlay: {
    width: 50,
    height: 50,
    borderRadius: 25,
    position: 'absolute',
    borderWidth: 0,
  },
  masteryTextContainer: {
    position: 'absolute',
    justifyContent: 'center',
    alignItems: 'center',
    width: '100%',
    height: '100%',
  },
  masteryPercent: {
    fontSize: 12,
    fontWeight: '700',
  },

  // Content and Meta
  focusContent: {
    flex: 1,
    marginRight: 12,
  },
  titleRow: {
    marginBottom: 6,
  },
  focusTitle: {
    fontSize: 16,
    fontWeight: '600',
    lineHeight: 22,
  },
  levelBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
  },
  levelBadgeText: {
    fontSize: 10,
    fontWeight: '700',
  },

  // Tags
  tagsContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
    flexWrap: 'wrap',
  },
  tag: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 12,
    marginRight: 6,
    marginBottom: 2,
  },
  tagText: {
    fontSize: 10,
    fontWeight: '600',
  },
  moreTagsText: {
    fontSize: 10,
    fontWeight: '500',
  },

  // Meta information
  focusMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  metaLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  metaRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  focusMetaText: {
    fontSize: 13,
    marginRight: 12,
  },

  // Single Star Difficulty Indicator
  difficultyContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginRight: 16,
    backgroundColor: `${currentColors.muted}10`,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  importanceContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: `${currentColors.muted}10`,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  metricText: {
    fontSize: 12,
    marginLeft: 6,
  },
  estimatedTimeText: {
    color: 'rgba(255,255,255,0.8)',
    fontSize: 12,
    marginLeft: 8,
  },

  // Overdue flag
  overdueFlag: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
  },
  overdueFlagText: {
    fontSize: 10,
    fontWeight: '700',
  },

  // Start Review Session Button
  startReviewButton: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 18,
    borderRadius: 16,
    marginTop: 16,
    gap: 12,
    ...Shadows.md,
  },
  startReviewButtonText: {
    color: 'white',
    fontSize: 16,
    fontWeight: '700',
  },

  // Actions Grid
  actionsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  actionCard: {
    width: '48%',
    padding: 20,
    borderRadius: 16,
    alignItems: 'center',
    ...Shadows.md,
  },
  actionIcon: {
    width: 48,
    height: 48,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 12,
  },
  actionText: {
    fontSize: 14,
    fontWeight: '600',
    textAlign: 'center',
  },

  // Recent Notes
  recentCard: {
    borderRadius: 16,
    padding: 4,
    ...Shadows.md,
  },
  loadingContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  loadingText: {
    marginLeft: 8,
    fontSize: 14,
  },
  emptyRecentContainer: {
    alignItems: 'center',
    padding: 32,
  },
  emptyRecentText: {
    fontSize: 16,
    marginTop: 12,
    marginBottom: 16,
  },
  createNoteButton: {
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 12,
  },
  createNoteButtonText: {
    color: 'white',
    fontSize: 14,
    fontWeight: '600',
  },
  noteItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
  },
  noteDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginRight: 16,
  },
  noteContent: {
    flex: 1,
  },
  noteTitle: {
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 4,
  },
  noteTime: {
    fontSize: 13,
    lineHeight: 18,
  },
  noteItemBorder: {
    borderBottomWidth: 1,
    borderBottomColor: currentColors.border,
  },

  // Floating Action Button
  fab: {
    position: 'absolute',
    bottom: 90, // Above tab bar
    right: 20,
    width: 48,
    height: 48,
    borderRadius: 24,
    justifyContent: 'center',
    alignItems: 'center',
  },
  fabEmoji: {
    fontSize: 32,
    textAlign: 'center',
  },

  viewAllButton: {
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  viewAllText: {
    fontSize: 14,
    fontWeight: '500',
    color: '#6B7280',
  },
});

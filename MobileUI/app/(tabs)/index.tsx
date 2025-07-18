import React, { useState, useEffect } from 'react';
import { StyleSheet, ScrollView, TouchableOpacity, View, Text, ActivityIndicator } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';

import { ThemedText, ThemedView } from '@/src/components/shared/common';
import { DraggableFAB } from '@/src/components/shared/ui';
import { AIFloatingButton, ChatModal } from '@/src/components/ai-chat';
import { currentColors, Shadows } from '@/src/constants';
import { useColorScheme } from '@/src/hooks';
import { reviewService, UIReviewAtom } from '@/src/services/api/unifiedReviewService';
import { notesService, Note, UserLearningStatistics } from '@/src/services/api/notesService';
import { useAuth } from '@/src/context/AuthContext';

export default function HomeScreen() {
  const insets = useSafeAreaInsets();
  const { getToken, user } = useAuth();
  const [userName, setUserName] = useState('');
  const [todaysReviewAtoms, setTodaysReviewAtoms] = useState<UIReviewAtom[]>([]);
  const [isLoadingReviews, setIsLoadingReviews] = useState(true);
  const [reviewError, setReviewError] = useState<string | null>(null);
  const [recentNotes, setRecentNotes] = useState<Note[]>([]);
  const [isLoadingNotes, setIsLoadingNotes] = useState(true);
  const [userStatistics, setUserStatistics] = useState<UserLearningStatistics | null>(null);
  const [isLoadingStatistics, setIsLoadingStatistics] = useState(true);

  // AI Chat state
  const [isChatVisible, setIsChatVisible] = useState(false);


  // Function to get the most recent activity time for a note
  const getMostRecentTime = (note: Note): Date => {
    const createdAt = new Date(note.createdAt);
    const updatedAt = note.updatedAt ? new Date(note.updatedAt) : null;
    
    // If there's no updatedAt, use createdAt
    // If there's updatedAt, use the later of the two dates
    if (!updatedAt) {
      return createdAt;
    }
    
    return updatedAt > createdAt ? updatedAt : createdAt;
  };

  // Function to sort notes by most recent activity
  const sortNotesByRecentActivity = (notes: Note[]): Note[] => {
    return notes
      .filter(note => !note.isArchived) // Exclude archived notes
      .sort((a, b) => {
        const timeA = getMostRecentTime(a);
        const timeB = getMostRecentTime(b);
        return timeB.getTime() - timeA.getTime(); // Most recent first
      });
  };

  // Function to format relative time
  const formatRelativeTime = (date: Date): string => {
    const now = new Date()
    const diffMs = now.getTime() - date.getTime()
    const diffMinutes = Math.floor(diffMs / (1000 * 60))
    const diffHours = Math.floor(diffMs / (1000 * 60 * 60))
    const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24))

    if (diffMinutes < 1) return 'Just now'
    if (diffMinutes < 60) return `${diffMinutes}m ago`
    if (diffHours < 24) return `${diffHours}h ago`
    if (diffDays === 0) return 'Today'
    if (diffDays === 1) return '1 day ago'
    if (diffDays < 7) return `${diffDays} days ago`
    if (diffDays < 14) return '1 week ago'
    if (diffDays < 30) return `${Math.floor(diffDays / 7)} weeks ago`
    return `${Math.floor(diffDays / 30)} months ago`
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
          mostRecentTime: getMostRecentTime(note).toISOString(),
          hasUpdate: !!note.updatedAt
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

  // Fetch review data and recent notes from backend
  useEffect(() => {
    const fetchData = async () => {
      try {
        setIsLoadingReviews(true);
        setReviewError(null);

        const token = await getToken();
        if (!token) {
          console.log('❌ No token available');
          setReviewError('Authentication required');
          return;
        }

        console.log('🔐 Token available, length:', token.length);

        // Set user name from AuthContext user data
        if (user) {
          const displayName = user.firstname && user.lastname 
            ? `${user.firstname} ${user.lastname}`
            : user.firstname || user.lastname || 'User';
          
          setUserName(displayName);
          console.log('👤 Display name from AuthContext:', displayName);

          // Use user ID from AuthContext with multiple fallbacks
          const userId = user.userid || user.email || '';
          console.log('🆔 User ID from AuthContext:', userId);
          console.log('🔍 Full user object from AuthContext:', user);
          
          if (userId) {
            console.log('📡 Fetching data for user:', userId);
            console.log('👤 User details from AuthContext:', {
              userId: userId,
              firstname: user.firstname,
              lastname: user.lastname,
              email: user.email,
              role: user.role
            });
            
            // Fetch due reviews from backend
            const response = await reviewService.getDueReviews(userId, 15);
            
            if (response.success && response.data) {
              console.log('📊 Raw backend response:', response.data);
              console.log('📊 DueAtoms array:', response.data.dueAtoms);
              
              const uiAtoms = response.data.dueAtoms.map((backendAtom, index) => {
                console.log(`🔍 Processing backend atom ${index}:`, {
                  atomId: backendAtom.atomId,
                  id: backendAtom.id,
                  title: backendAtom.title,
                  content: backendAtom.content?.substring(0, 50)
                });
                
                // 🔄 Convert backend format to internal format first
                const reviewAtom = reviewService.convertBackendAtom(backendAtom);
                console.log(`✅ Converted to camelCase:`, {
                  id: reviewAtom.id,
                  atomId: reviewAtom.atomId,
                  title: reviewAtom.title,
                  content: reviewAtom.content?.substring(0, 50)
                });
                
                // 🎯 Then convert to UI format
                return reviewService.convertToUIAtom(reviewAtom);
              });
              
              console.log('🎯 Final UI atoms:', uiAtoms.map(atom => ({ id: atom.id, title: atom.title })));
              setTodaysReviewAtoms(uiAtoms);
              console.log(`✅ Loaded ${uiAtoms.length} due atoms from backend`);
            } else {
              console.error('❌ Failed to fetch reviews:', response.message);
              setReviewError(response.message || 'Failed to load reviews');
            }


            // Fetch recent notes and user statistics
            await fetchRecentNotes();
            await fetchUserStatistics();
          } else {
            console.error('❌ No user ID found in token');
            setReviewError('User ID not found');
          }
        } else {
          console.error('❌ Failed to decode token');
          setReviewError('Invalid authentication');
        }
      } catch (error) {
        console.error('❌ Error fetching review data:', error);
        setReviewError('Network error occurred');
      } finally {
        setIsLoadingReviews(false);
      }
    };

    fetchData();
  }, [getToken]);


  // Get tag colors using the review service
  const getTagColor = (tag: string) => {
    return reviewService.getTagColor(tag);
  };

  // Handle atom press
  const handleAtomPress = (atomId: string) => {
    console.log(`Atom pressed: ${atomId}`);
    // Navigate to atom detail screen
    // router.push(`/atom/${atomId}`);
  };

  // Handle start review session
  const handleStartReview = () => {
    console.log('Start review session');
    router.push('/review/session');
  };

  // Hardcoded stats values
  const getKnowledgeHealthPercentage = () => 78;
  const getTotalAtoms = () => 124;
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

  return (
    <View style={[styles.container, { backgroundColor: currentColors.background }]}>
      {/* Header with Avatar and Notification */}
      <View style={[styles.header, { paddingTop: insets.top + 8, backgroundColor: currentColors.card }]}>
        <View style={styles.headerContent}>
          <View style={styles.userSection}>
            <TouchableOpacity style={[styles.avatar, { backgroundColor: currentColors.primary }]}>
              <Text style={styles.avatarText}>{userName.charAt(0) || 'U'}</Text>
            </TouchableOpacity>
            <View style={styles.greetingSection}>
              <Text style={[styles.greetingText, { color: currentColors.muted }]}>Good morning</Text>
              <Text style={[styles.userName, { color: currentColors.foreground }]}>{userName}</Text>
            </View>
          </View>
          <TouchableOpacity style={styles.notificationButton}>
            <Ionicons name="notifications-outline" size={24} color={currentColors.foreground} />
            {isLoadingReviews ? (
              <View style={[styles.notificationBadge, { backgroundColor: currentColors.muted }]}>
                <ActivityIndicator size={8} color="white" />
              </View>
            ) : todaysReviewAtoms.length > 0 && (
              <View style={[styles.notificationBadge, { backgroundColor: currentColors.error }]}>
                <Text style={styles.notificationText}>{todaysReviewAtoms.length}</Text>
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
              <Text style={styles.heroLabel}>Knowledge Health</Text>
              <Text style={styles.heroValue}>{getKnowledgeHealthPercentage()}%</Text>
              <Text style={styles.heroSubtext}>
                {getKnowledgeHealthPercentage() >= 80 ? 'Excellent progress!' : 
                 getKnowledgeHealthPercentage() >= 60 ? 'Good progress!' : 
                 getKnowledgeHealthPercentage() >= 40 ? 'Keep going!' : 'Getting started!'}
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
            <View style={[styles.statIconContainer, { backgroundColor: `${currentColors.primary}15` }]}>
              <Ionicons name="flash" size={20} color={currentColors.primary} />
            </View>
            <Text style={[styles.statValue, { color: currentColors.foreground }]}>{getTotalAtoms()}</Text>
            <Text style={[styles.statLabel, { color: currentColors.muted }]}>Total Atoms</Text>
          </View>

          <View style={[styles.statItem, { backgroundColor: currentColors.card }]}>
            <View style={[styles.statIconContainer, { backgroundColor: `${currentColors.warning}15` }]}>
              <Ionicons name="flame" size={20} color={currentColors.warning} />
            </View>
            <Text style={[styles.statValue, { color: currentColors.foreground }]}>{getDayStreak()}</Text>
            <Text style={[styles.statLabel, { color: currentColors.muted }]}>Day Streak</Text>
          </View>

          <View style={[styles.statItem, { backgroundColor: currentColors.card }]}>
            <View style={[styles.statIconContainer, { backgroundColor: `${currentColors.secondary}15` }]}>
              <Ionicons name="trending-up" size={20} color={currentColors.secondary} />
            </View>
            <Text style={[styles.statValue, { color: currentColors.foreground }]}>{getWeeklyProgressPercentage()}%</Text>
            <Text style={[styles.statLabel, { color: currentColors.muted }]}>Weekly Goal</Text>
          </View>
        </View>

        {/* Today's Review Section */}
        <View style={styles.sectionContainer}>
          <View style={styles.sectionHeader}>
            <Text style={[styles.sectionTitle, { color: currentColors.foreground }]}>Today's Review</Text>
            <TouchableOpacity onPress={() => router.push('/(tabs)/review')}>
              <Text style={[styles.seeAllText, { color: currentColors.primary }]}>View All</Text>
            </TouchableOpacity>
          </View>

          {isLoadingReviews ? (
            <View style={[styles.emptyCard, { backgroundColor: currentColors.card }]}>
              <ActivityIndicator size="large" color={currentColors.primary} style={styles.emptyIcon} />
              <Text style={[styles.emptyTitle, { color: currentColors.foreground }]}>Loading your reviews...</Text>
              <Text style={[styles.emptyText, { color: currentColors.muted }]}>
                Fetching your atoms for today's review session.
              </Text>
            </View>
          ) : reviewError ? (
            <View style={[styles.emptyCard, { backgroundColor: currentColors.card }]}>
              <Ionicons name="alert-circle" size={48} color={currentColors.error} style={styles.emptyIcon} />
              <Text style={[styles.emptyTitle, { color: currentColors.foreground }]}>Unable to load reviews</Text>
              <Text style={[styles.emptyText, { color: currentColors.muted }]}>
                {reviewError}
              </Text>
              <TouchableOpacity 
                style={[styles.retryButton, { backgroundColor: currentColors.primary }]}
                onPress={() => {
                  // Retry fetching data
                  const fetchData = async () => {
                    try {
                      setIsLoadingReviews(true);
                      setReviewError(null);
                      const token = await getToken();
                      if (token && user) {
                        const userId = user.userid || user.email;
                        if (userId) {
                          const response = await reviewService.getDueReviews(userId, 15);
                          if (response.success && response.data) {
                            const uiAtoms = response.data.dueAtoms.map(backendAtom => {
                              const reviewAtom = reviewService.convertBackendAtom(backendAtom);
                              return reviewService.convertToUIAtom(reviewAtom);
                            });
                            setTodaysReviewAtoms(uiAtoms);
                          } else {
                            setReviewError(response.message || 'Failed to load reviews');
                          }
                        }
                      }
                    } catch (error) {
                      setReviewError('Network error occurred');
                    } finally {
                      setIsLoadingReviews(false);
                    }
                  };
                  fetchData();
                }}
              >
                <Text style={styles.retryButtonText}>Try Again</Text>
              </TouchableOpacity>
            </View>
          ) : todaysReviewAtoms.length === 0 ? (
            <View style={[styles.emptyCard, { backgroundColor: currentColors.card }]}>
              <Ionicons name="checkmark-circle" size={48} color={currentColors.success} style={styles.emptyIcon} />
              <Text style={[styles.emptyTitle, { color: currentColors.foreground }]}>All caught up!</Text>
              <Text style={[styles.emptyText, { color: currentColors.muted }]}>
                You've completed all your reviews for today. Great work!
              </Text>
            </View>
          ) : (
            <>
              {todaysReviewAtoms.slice(0, 5).map((atom, index) => (
                <TouchableOpacity 
                  key={atom.id || `atom-${index}-${Date.now()}`}
                  style={[styles.focusCard, { backgroundColor: currentColors.card }]}
                  onPress={() => handleAtomPress(atom.id)}
                >
                  <View style={styles.focusCardContent}>
                    {/* Circular Progress Mastery Indicator */}
                    <View style={styles.masteryIndicatorContainer}>
                      <View style={styles.circularProgressContainer}>
                        {/* Background circle */}
                        <View style={[styles.circularProgressBackground, {
                          borderColor: atom.masteryLevel >= 70 ? `${currentColors.success}20` :
                                      atom.masteryLevel >= 50 ? `${currentColors.warning}20` : `${currentColors.error}20`
                        }]} />
                        
                        {/* Progress overlay based on percentage */}
                        {atom.masteryLevel > 0 && (
                          <View style={[styles.circularProgressOverlay, {
                            borderColor: atom.masteryLevel >= 70 ? currentColors.success :
                                        atom.masteryLevel >= 50 ? currentColors.warning : currentColors.error,
                            // Simple progress indication
                            borderTopWidth: 3,
                            borderRightWidth: atom.masteryLevel >= 25 ? 3 : 0,
                            borderBottomWidth: atom.masteryLevel >= 50 ? 3 : 0,
                            borderLeftWidth: atom.masteryLevel >= 75 ? 3 : 0,
                          }]} />
                        )}
                        
                        {/* Center text */}
                        <View style={styles.masteryTextContainer}>
                          <Text style={[styles.masteryPercent, { color: currentColors.foreground }]}>
                            {atom.masteryLevel}%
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
                          {atom.tags.slice(0, 2).map((tag, tagIndex) => (
                            <View 
                              key={`${atom.id}-tag-${tagIndex}`}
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
                          <Text style={[styles.focusMetaText, { color: currentColors.muted }]}>
                            {atom.lastReview}
                          </Text>
                          
                          {/* Single Star Difficulty Indicator */}
                          <View style={styles.difficultyContainer}>
                            <View style={styles.singleStarContainer}>
                              {/* Background star outline */}
                              <Ionicons
                                name="star-outline"
                                size={16}
                                color={`${currentColors.muted}40`}
                                style={styles.starBackground}
                              />
                              
                              {/* Fill overlay based on difficulty */}
                              <View style={[
                                styles.starFillContainer,
                                {
                                  width: `${(atom.difficulty / 5) * 100}%`,
                                  overflow: 'hidden'
                                }
                              ]}>
                                <Ionicons
                                  name="star"
                                  size={16}
                                  color={currentColors.warning}
                                  style={styles.starFill}
                                />
                              </View>
                            </View>
                          </View>
                        </View>
                        
                        {/* Level Badge and Overdue Flag */}
                        <View style={styles.metaRight}>
                          <View style={[styles.levelBadge, { backgroundColor: getLevelBadgeBackgroundColor(atom.reviewLevel) }]}>
                            <Text style={[styles.levelBadgeText, { color: getLevelBadgeTextColor(atom.reviewLevel) }]}>Level {atom.reviewLevel}</Text>
                          </View>
                          
                          {atom.nextReview === 'Overdue' && (
                            <View style={[styles.overdueFlag, { backgroundColor: `${currentColors.error}15` }]}>
                              <Text style={[styles.overdueFlagText, { color: currentColors.error }]}>Overdue</Text>
                            </View>
                          )}
                        </View>
                      </View>
                    </View>
                    
                    <Ionicons name="arrow-forward" size={20} color={currentColors.muted} />
                  </View>
                </TouchableOpacity>
              ))}

              {/* Start Review Session Button */}
              <TouchableOpacity 
                style={[styles.startReviewButton, { backgroundColor: currentColors.primary }]}
                onPress={handleStartReview}
              >
                <Ionicons name="flash" size={20} color="white" />
                <Text style={styles.startReviewButtonText}>Start Review Session</Text>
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
              <Text style={[styles.actionText, { color: currentColors.foreground }]}>Create Note</Text>
            </TouchableOpacity>

            <TouchableOpacity 
              style={[styles.actionCard, { backgroundColor: currentColors.card }]}
              onPress={() => router.push('/(tabs)/knowledge')}
            >
              <View style={[styles.actionIcon, { backgroundColor: `${currentColors.secondary}15` }]}>
                <Ionicons name="git-network" size={24} color={currentColors.secondary} />
              </View>
              <Text style={[styles.actionText, { color: currentColors.foreground }]}>Knowledge Graph</Text>
            </TouchableOpacity>

            <TouchableOpacity 
              style={[styles.actionCard, { backgroundColor: currentColors.card }]}
              onPress={() => router.push('/(tabs)/profile')}
            >
              <View style={[styles.actionIcon, { backgroundColor: `${currentColors.warning}15` }]}>
                <Ionicons name="analytics" size={24} color={currentColors.warning} />
              </View>
              <Text style={[styles.actionText, { color: currentColors.foreground }]}>Analytics</Text>
            </TouchableOpacity>

            <TouchableOpacity 
              style={[styles.actionCard, { backgroundColor: currentColors.card }]}
              onPress={() => router.push('/(tabs)/review')}
            >
              <View style={[styles.actionIcon, { backgroundColor: `${currentColors.success}15` }]}>
                <Ionicons name="school" size={24} color={currentColors.success} />
              </View>
              <Text style={[styles.actionText, { color: currentColors.foreground }]}>Study Mode</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Recent Activity */}
        <View style={styles.sectionContainer}>
          <View style={styles.sectionHeader}>
            <Text style={[styles.sectionTitle, { color: currentColors.foreground }]}>Recent Notes</Text>
            <TouchableOpacity onPress={() => router.push('/(tabs)/notes')}>
              <Text style={[styles.seeAllText, { color: currentColors.primary }]}>View All</Text>
            </TouchableOpacity>
          </View>
          
          {isLoadingNotes ? (
            <View style={[styles.recentCard, { backgroundColor: currentColors.card }]}>
              <View style={styles.loadingContainer}>
                <ActivityIndicator size="small" color={currentColors.primary} />
                <Text style={[styles.loadingText, { color: currentColors.muted }]}>Loading recent notes...</Text>
              </View>
            </View>
          ) : recentNotes.length === 0 ? (
            <View style={[styles.recentCard, { backgroundColor: currentColors.card }]}>
              <View style={styles.emptyRecentContainer}>
                <Ionicons name="document-outline" size={32} color={currentColors.muted} style={{ opacity: 0.5 }} />
                <Text style={[styles.emptyRecentText, { color: currentColors.muted }]}>No notes yet</Text>
                <TouchableOpacity 
                  style={[styles.createNoteButton, { backgroundColor: currentColors.primary }]}
                  onPress={() => router.push('/notes/create')}
                >
                  <Text style={styles.createNoteButtonText}>Create your first note</Text>
                </TouchableOpacity>
              </View>
            </View>
          ) : (
            <View style={[styles.recentCard, { backgroundColor: currentColors.card }]}>
              {recentNotes.slice(0, 3).map((note, index) => (
                <TouchableOpacity 
                  key={note.noteId} 
                  style={[
                    styles.recentItem,
                    index < recentNotes.length - 1 && { borderBottomWidth: 1, borderBottomColor: currentColors.border }
                  ]}
                  onPress={() => router.push(`/notes/${note.noteId}` as any)}
                >
                  <View style={[styles.recentDot, { backgroundColor: currentColors.primary }]} />
                  <View style={styles.recentContent}>
                    <Text style={[styles.recentTitle, { color: currentColors.foreground }]} numberOfLines={1}>
                      {note.title}
                    </Text>
                    <Text style={[styles.recentSubtitle, { color: currentColors.muted }]}>
                      {note.atomCount} atoms • {formatRelativeTime(getMostRecentTime(note))}
                      {note.updatedAt && note.updatedAt !== note.createdAt && (
                        <Text style={[styles.updatedIndicator, { color: currentColors.warning }]}>
                          {' '}• Updated {formatRelativeTime(new Date(note.updatedAt))}
                        </Text>
                      )}
                    </Text>
                  </View>
                  <View style={styles.recentMetaContainer}>
                    <Ionicons name="chevron-forward" size={16} color={currentColors.muted} />
                  </View>
                </TouchableOpacity>
              ))}
            </View>
          )}
        </View>
      </ScrollView>

      {/* AI Chat Floating Button */}
      <AIFloatingButton
        onPress={() => setIsChatVisible(true)}
        isActive={isChatVisible}
      />

      {/* Draggable Floating Action Button */}
      <DraggableFAB
        onPress={() => router.push('/notes/create')}
        icon="add"
        size={48}
        backgroundColor={currentColors.primary + '15'}
        iconColor={currentColors.primary}
      />

      {/* AI Chat Modal */}
      <ChatModal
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
  },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  avatarText: {
    color: 'white',
    fontSize: 18,
    fontWeight: '700',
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
  progressIcon: {
    position: 'absolute',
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
  seeAllText: {
    fontSize: 15,
    fontWeight: '600',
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
  },
  masteryPercent: {
    fontSize: 10,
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
    marginLeft: 8,
  },
  singleStarContainer: {
    position: 'relative',
    width: 16,
    height: 16,
  },
  starBackground: {
    position: 'absolute',
    top: 0,
    left: 0,
  },
  starFillContainer: {
    position: 'absolute',
    top: 0,
    left: 0,
    height: 16,
  },
  starFill: {
    position: 'absolute',
    top: 0,
    left: 0,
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
  recentItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
  },
  recentDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginRight: 16,
  },
  recentContent: {
    flex: 1,
  },
  recentTitle: {
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 4,
  },
  recentSubtitle: {
    fontSize: 13,
    lineHeight: 18,
  },
  updatedIndicator: {
    fontWeight: '600',
    fontSize: 12,
  },
  recentMetaContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  recentStats: {
    marginRight: 8,
  },
  recentStatText: {
    fontSize: 12,
    fontWeight: '600',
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
});

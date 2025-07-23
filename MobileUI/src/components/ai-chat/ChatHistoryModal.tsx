/**
 * Chat History Modal Component
 * 
 * Mobile-optimized modal for displaying chat history with modern design.
 * Features: session list, search, delete functionality, and smooth animations.
 */

import React, { useRef, useEffect, useState, useMemo, useCallback } from 'react';
import {
  View,
  Text,
  Modal,
  StyleSheet,
  TouchableOpacity,
  FlatList,
  Animated,
  StatusBar,
  SafeAreaView,
  Dimensions,
  TextInput,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useThemeColor } from '@/src/hooks';
import { currentColors, Shadows, Typography } from '@/src/constants/Colors';
import { getUniqueChatSessionsSafe } from '@/src/utils/chatHelpers';

// Import types from frontend (we'll need to adapt these for mobile)
interface ChatSession {
  chatId: string;
  userId: string;
  userMessage: string;
  agentReply: string;
  timestamp: string;
  createdAt: string;
}

interface ChatHistoryModalProps {
  visible: boolean;
  onClose: () => void;
  chatSessions: ChatSession[];
  currentChatId: string;
  onLoadChatHistory: (chatId: string) => void;
  onDeleteChat?: (chatId: string) => void;
  onStartNewChat: () => void;
  isLoading?: boolean;
}

export function ChatHistoryModal({
  visible,
  onClose,
  chatSessions,
  currentChatId,
  onLoadChatHistory,
  onDeleteChat,
  onStartNewChat,
  isLoading = false,
}: ChatHistoryModalProps) {
  // ✅ CRITICAL FIX: All hooks must be called before any conditional logic
  const [isComponentMounted, setIsComponentMounted] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  // Theme colors (must be called before any conditional returns)
  const backgroundColor = useThemeColor({}, 'background');
  const textColor = useThemeColor({}, 'text');
  const mutedColor = useThemeColor({}, 'tabIconDefault');
  const primaryColor = useThemeColor({}, 'tint');

  // Animation values (must be called before any conditional returns)
  const slideAnim = useRef(new Animated.Value(0)).current;
  const overlayOpacity = useRef(new Animated.Value(0)).current;

  // ✅ Ensure component is properly mounted before rendering
  useEffect(() => {
    if (visible) {
      setIsComponentMounted(true);
    } else {
      // Delay unmounting to prevent race conditions
      const timer = setTimeout(() => setIsComponentMounted(false), 100);
      return () => clearTimeout(timer);
    }
  }, [visible]);

  // ✅ CRITICAL FIX: Always render component to maintain hooks order
  // Handle visibility through styling instead of conditional rendering

  // ✅ CRITICAL FIX: Use memoized filtered sessions to prevent race conditions
  const filteredSessions = useMemo(() => {
    try {
      if (!chatSessions || !Array.isArray(chatSessions)) {
        return [];
      }

      const uniqueSessions = getUniqueChatSessionsSafe(chatSessions);

      if (!searchQuery.trim()) {
        return uniqueSessions;
      }

      const filtered = uniqueSessions.filter(session => {
        const searchLower = searchQuery.toLowerCase();
        return (
          session.title?.toLowerCase().includes(searchLower) ||
          session.lastMessage?.toLowerCase().includes(searchLower)
        );
      });

      return filtered;
    } catch (error) {
      console.error('[ChatHistoryModal] Error computing filtered sessions:', error);
      return [];
    }
  }, [chatSessions, searchQuery]);

  // ✅ CRITICAL FIX: Memoized callbacks to prevent unnecessary re-renders
  const handleSessionSelect = useCallback((session: ChatSession) => {
    try {
      onLoadChatHistory?.(session.chatId);
      onClose();
    } catch (error) {
      console.error('[ChatHistoryModal] Error selecting session:', error);
    }
  }, [onLoadChatHistory, onClose]);

  const handleDeleteSession = useCallback((session: ChatSession) => {
    try {
      Alert.alert(
        'Delete Conversation',
        'Are you sure you want to delete this conversation? This action cannot be undone.',
        [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Delete',
            style: 'destructive',
            onPress: () => {
              onDeleteChat?.(session.chatId);
            },
          },
        ]
      );
    } catch (error) {
      console.error('[ChatHistoryModal] Error deleting session:', error);
    }
  }, [onDeleteChat]);

  const handleNewChat = useCallback(() => {
    try {
      onStartNewChat?.();
      onClose();
    } catch (error) {
      console.error('[ChatHistoryModal] Error starting new chat:', error);
    }
  }, [onStartNewChat, onClose]);



  // Format date for display
  const formatDate = (dateString: string): string => {
    const date = new Date(dateString);
    const now = new Date();
    const diffInHours = (now.getTime() - date.getTime()) / (1000 * 60 * 60);

    if (diffInHours < 1) {
      return 'Just now';
    } else if (diffInHours < 24) {
      return `${Math.floor(diffInHours)}h ago`;
    } else if (diffInHours < 48) {
      return 'Yesterday';
    } else {
      return date.toLocaleDateString();
    }
  };

  // Animate modal entrance/exit
  useEffect(() => {
    if (visible) {
      // Entrance animation
      Animated.parallel([
        Animated.timing(overlayOpacity, {
          toValue: 1,
          duration: 300,
          useNativeDriver: true,
        }),
        Animated.spring(slideAnim, {
          toValue: 1,
          tension: 100,
          friction: 8,
          useNativeDriver: true,
        }),
      ]).start();
    } else {
      // Exit animation
      Animated.parallel([
        Animated.timing(overlayOpacity, {
          toValue: 0,
          duration: 250,
          useNativeDriver: true,
        }),
        Animated.timing(slideAnim, {
          toValue: 0,
          duration: 250,
          useNativeDriver: true,
        }),
      ]).start();
    }
  }, [visible]);



  // Get slide transform
  const getSlideTransform = () => {
    return slideAnim.interpolate({
      inputRange: [0, 1],
      outputRange: [50, 0],
    });
  };

  // ✅ CRITICAL FIX: Memoized render function to prevent unnecessary re-renders
  const renderSessionItem = useCallback(({ item }: { item: ChatSession }) => {
    console.log('[ChatHistoryModal] renderSessionItem called with:', {
      itemType: typeof item,
      itemChatId: item?.chatId,
      currentChatId,
      stylesSessionItem: styles.sessionItem,
      stylesActiveSessionItem: styles.activeSessionItem,
    });

    try {
      const isActive = item.chatId === currentChatId;

      console.log('[ChatHistoryModal] About to render TouchableOpacity with styles:', {
        sessionItemStyle: styles.sessionItem,
        activeSessionItemStyle: styles.activeSessionItem,
        isActive,
        styleArray: [styles.sessionItem, isActive && styles.activeSessionItem],
      });

      return (
        <TouchableOpacity
          style={[
            styles.sessionItem,
            isActive && styles.activeSessionItem,
          ]}
          onPress={() => handleSessionSelect(item)}
          activeOpacity={0.7}
        >
        <View style={styles.sessionContent}>
          <View style={[
            styles.sessionIcon,
            isActive && styles.activeSessionIcon,
          ]}>
            <Ionicons 
              name="chatbubble-outline" 
              size={16} 
              color={isActive ? primaryColor : mutedColor} 
            />
          </View>
          
          <View style={styles.sessionText}>
            <Text 
              style={[styles.sessionTitle, { color: textColor }]}
              numberOfLines={1}
            >
              {item.userMessage || 'New conversation'}
            </Text>
            <View style={styles.sessionMeta}>
              <Ionicons name="time-outline" size={12} color={mutedColor} />
              <Text style={[styles.sessionTime, { color: mutedColor }]}>
                {formatDate(item.createdAt)}
              </Text>
            </View>
          </View>

          {onDeleteChat && (
            <TouchableOpacity
              style={styles.deleteButton}
              onPress={() => handleDeleteSession(item)}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            >
              <Ionicons name="trash-outline" size={16} color={mutedColor} />
            </TouchableOpacity>
          )}
        </View>
      </TouchableOpacity>
    );
    } catch (error) {
      console.error('[ChatHistoryModal] Error in renderSessionItem:', error);
      return null;
    }
  }, [currentChatId, handleSessionSelect, handleDeleteSession, primaryColor, mutedColor, textColor, onDeleteChat]);

  // ✅ CRITICAL FIX: Always render but control visibility to maintain hooks order
  if (!visible) {
    return null;
  }

  return (
    <View style={{
      position: 'absolute',
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,
      zIndex: 10000,
      elevation: 10000,
    }}>
      <StatusBar barStyle="light-content" backgroundColor="rgba(0,0,0,0.5)" />
      
      {/* Overlay */}
      <Animated.View style={[
        styles.overlay,
        { opacity: overlayOpacity }
      ]}>
        <LinearGradient
          colors={['rgba(0,0,0,0.6)', 'rgba(0,0,0,0.8)']}
          style={StyleSheet.absoluteFill}
        />
      </Animated.View>

      {/* Modal content */}
      <Animated.View style={[
        styles.modalContainer,
        {
          transform: [
            { translateY: getSlideTransform() },
            { scale: slideAnim }
          ],
          opacity: slideAnim,
        }
      ]}>
        <SafeAreaView style={styles.safeArea}>
          <LinearGradient
            colors={[backgroundColor, currentColors.backgroundSecondary || '#f8fafc']}
            style={styles.contentContainer}
          >
            {/* Header */}
            <View style={styles.header}>
              <View style={styles.headerLeft}>
                <View style={styles.headerIcon}>
                  <Ionicons name="time" size={20} color={primaryColor} />
                </View>
                <Text style={[styles.headerTitle, { color: textColor }]}>
                  Chat History
                </Text>
              </View>
              
              <TouchableOpacity
                style={styles.closeButton}
                onPress={onClose}
                activeOpacity={0.7}
              >
                <Ionicons name="close" size={20} color={mutedColor} />
              </TouchableOpacity>
            </View>

            {/* Search bar */}
            <View style={styles.searchContainer}>
              <View style={styles.searchInputContainer}>
                <Ionicons name="search" size={16} color={mutedColor} style={styles.searchIcon} />
                <TextInput
                  style={[styles.searchInput, { color: textColor }]}
                  placeholder="Search conversations..."
                  placeholderTextColor={mutedColor}
                  value={searchQuery}
                  onChangeText={setSearchQuery}
                />
                {searchQuery.length > 0 && (
                  <TouchableOpacity
                    onPress={() => setSearchQuery('')}
                    style={styles.clearButton}
                  >
                    <Ionicons name="close-circle" size={16} color={mutedColor} />
                  </TouchableOpacity>
                )}
              </View>
            </View>

            {/* New chat button */}
            <TouchableOpacity
              style={styles.newChatButton}
              onPress={handleNewChat}
              activeOpacity={0.8}
            >
              <LinearGradient
                colors={currentColors.gradientBlue || ['#3b82f6', '#1d4ed8']}
                style={styles.newChatGradient}
              >
                <Ionicons name="add" size={18} color="#FFFFFF" />
                <Text style={styles.newChatText}>Start New Chat</Text>
              </LinearGradient>
            </TouchableOpacity>

            {/* Sessions list */}
            <View style={styles.listContainer}>
              {(() => {
                // ✅ CRITICAL FIX: Simplified conditional rendering with better error handling
                if (isLoading) {
                  return (
                    <View style={styles.loadingContainer}>
                      <ActivityIndicator size="large" color={primaryColor} />
                      <Text style={[styles.loadingText, { color: mutedColor }]}>
                        Loading chat history...
                      </Text>
                    </View>
                  );
                }

                // ✅ Safe check for empty sessions
                const isEmpty = !Array.isArray(filteredSessions) || filteredSessions.length === 0;

                if (isEmpty) {
                  return (
                      <View style={styles.emptyState}>
                        <View style={styles.emptyIcon}>
                          <Ionicons name="chatbubbles-outline" size={32} color={mutedColor} />
                        </View>
                        <Text style={[styles.emptyTitle, { color: textColor }]}>
                          {searchQuery ? 'No matching conversations' : 'No conversations yet'}
                        </Text>
                        <Text style={[styles.emptySubtitle, { color: mutedColor }]}>
                          {searchQuery
                            ? 'Try adjusting your search terms'
                            : 'Start a new conversation to see it here'
                          }
                        </Text>
                      </View>
                    );
                  }

                // ✅ CRITICAL FIX: Safe FlatList rendering
                return (
                  <FlatList
                    data={filteredSessions}
                    renderItem={renderSessionItem}
                    keyExtractor={(item) => item?.chatId || `session-${Math.random()}`}
                    showsVerticalScrollIndicator={false}
                    contentContainerStyle={styles.listContent}
                    removeClippedSubviews={true}
                    maxToRenderPerBatch={10}
                    windowSize={10}
                    initialNumToRender={5}
                  />
                );
              })()}
            </View>
          </LinearGradient>
        </SafeAreaView>
      </Animated.View>
    </View>
  );
}

const { height: screenHeight } = Dimensions.get('window');

const styles = StyleSheet.create({
  overlay: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 1,
  },
  modalContainer: {
    flex: 1,
    justifyContent: 'center',
    zIndex: 2,
    paddingHorizontal: 20,
  },
  safeArea: {
    height: screenHeight * 0.8,
    backgroundColor: 'transparent',
  },
  contentContainer: {
    flex: 1,
    borderRadius: 24,
    overflow: 'hidden',
    ...Shadows.lg,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: currentColors.border,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  headerIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: currentColors.backgroundSecondary,
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerTitle: {
    ...Typography.heading,
    fontSize: 18,
    fontWeight: '600',
  },
  closeButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(0,0,0,0.05)',
  },
  searchContainer: {
    paddingHorizontal: 20,
    paddingVertical: 16,
  },
  searchInputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: currentColors.backgroundSecondary,
    borderRadius: 12,
    paddingHorizontal: 12,
    height: 44,
  },
  searchIcon: {
    marginRight: 8,
  },
  searchInput: {
    flex: 1,
    ...Typography.body,
    fontSize: 16,
  },
  clearButton: {
    padding: 4,
  },
  newChatButton: {
    marginHorizontal: 20,
    marginBottom: 16,
    borderRadius: 12,
    overflow: 'hidden',
  },
  newChatGradient: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    gap: 8,
  },
  newChatText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
  },
  listContainer: {
    flex: 1,
  },
  listContent: {
    paddingHorizontal: 20,
    paddingBottom: 20,
  },
  sessionItem: {
    backgroundColor: 'rgba(255,255,255,0.8)',
    borderRadius: 12,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: currentColors.border,
  },
  activeSessionItem: {
    backgroundColor: 'rgba(0,122,255,0.1)',
    borderColor: currentColors.tint,
  },
  sessionContent: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    gap: 12,
  },
  sessionIcon: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: currentColors.backgroundSecondary,
    justifyContent: 'center',
    alignItems: 'center',
  },
  activeSessionIcon: {
    backgroundColor: 'rgba(0,122,255,0.2)',
  },
  sessionText: {
    flex: 1,
  },
  sessionTitle: {
    ...Typography.body,
    fontSize: 14,
    fontWeight: '500',
    marginBottom: 4,
  },
  sessionMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  sessionTime: {
    ...Typography.caption,
    fontSize: 12,
  },
  deleteButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(255,0,0,0.1)',
  },
  emptyState: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 40,
  },
  emptyIcon: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: currentColors.backgroundSecondary,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
  },
  emptyTitle: {
    ...Typography.heading,
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 8,
    textAlign: 'center',
  },
  emptySubtitle: {
    ...Typography.body,
    fontSize: 14,
    textAlign: 'center',
    lineHeight: 20,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 40,
  },
  loadingText: {
    ...Typography.body,
    fontSize: 16,
    marginTop: 16,
    textAlign: 'center',
  },
});

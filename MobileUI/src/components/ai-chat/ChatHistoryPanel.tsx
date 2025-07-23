/**
 * Chat History Panel Component
 * 
 * Slide-out panel for displaying chat history that slides in from the left.
 * Based on ChatHistoryModal but with slide-in animation instead of modal overlay.
 */

import React, { useState, useCallback, useRef, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  FlatList,
  ActivityIndicator,
  Alert,
  StyleSheet,
  Animated,
  SafeAreaView,
  StatusBar,
  Dimensions,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useThemeColor } from '@/src/hooks';
import { currentColors, Typography, Shadows } from '@/src/constants/Colors';

// Types

// Support both ChatSession and BackendChatMessage formats
interface ChatHistoryItem {
  chatId?: string;
  sessionId?: string;
  userId: string;
  title?: string;
  userMessage?: string;
  lastMessage?: string;
  lastMessageTime?: Date;
  messageCount?: number;
  createdAt: Date | string;
  updatedAt?: Date;
  timestamp?: string;
  agentReply?: string;
}

interface ChatHistoryPanelProps {
  visible: boolean;
  onClose: () => void;
  chatSessions: ChatHistoryItem[];
  currentChatId: string;
  onLoadChatHistory: (chatId: string) => void;
  onDeleteChat?: (chatId: string) => void;
  onStartNewChat: () => void;
  isLoading?: boolean;
}

export function ChatHistoryPanel({
  visible,
  onClose,
  chatSessions,
  currentChatId,
  onLoadChatHistory,
  onDeleteChat,
  onStartNewChat,
  isLoading = false,
}: ChatHistoryPanelProps) {
  const [searchQuery, setSearchQuery] = useState('');

  // Debug logging for chat sessions
  console.log('[ChatHistoryPanel] Rendered with props:', {
    visible,
    chatSessionsType: typeof chatSessions,
    chatSessionsIsArray: Array.isArray(chatSessions),
    chatSessionsLength: chatSessions?.length || 0,
    chatSessions: chatSessions,
    currentChatId,
    isLoading
  });
  
  // Theme colors
  const backgroundColor = useThemeColor({}, 'background');
  const textColor = useThemeColor({}, 'text');
  const mutedColor = useThemeColor({}, 'tabIconDefault');
  const primaryColor = useThemeColor({}, 'tint');

  // Animation values
  const slideAnim = useRef(new Animated.Value(visible ? 0 : -screenWidth)).current;

  useEffect(() => {
    Animated.timing(slideAnim, {
      toValue: visible ? 0 : -screenWidth,
      duration: 300,
      useNativeDriver: true,
    }).start();
  }, [visible, slideAnim]);

  // Filter sessions based on search query
  const filteredSessions = chatSessions.filter(session =>
    session.userMessage?.toLowerCase().includes(searchQuery.toLowerCase())
  );

  // Format date helper
  const formatDate = (dateString: string) => {
    try {
      const date = new Date(dateString);
      const now = new Date();
      const diffInHours = (now.getTime() - date.getTime()) / (1000 * 60 * 60);
      
      if (diffInHours < 1) return 'Just now';
      if (diffInHours < 24) return `${Math.floor(diffInHours)}h ago`;
      if (diffInHours < 48) return 'Yesterday';
      return date.toLocaleDateString();
    } catch {
      return 'Unknown';
    }
  };

  const handleSessionSelect = useCallback((session: ChatHistoryItem) => {
    try {
      const sessionId = session.chatId || session.sessionId || '';
      onLoadChatHistory?.(sessionId);
      onClose();
    } catch (error) {
      console.error('[ChatHistoryPanel] Error selecting session:', error);
    }
  }, [onLoadChatHistory, onClose]);

  const handleDeleteSession = useCallback((session: ChatHistoryItem) => {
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
              const sessionId = session.chatId || session.sessionId || '';
              onDeleteChat?.(sessionId);
            },
          },
        ]
      );
    } catch (error) {
      console.error('[ChatHistoryPanel] Error deleting session:', error);
    }
  }, [onDeleteChat]);

  const handleNewChat = useCallback(() => {
    try {
      onStartNewChat();
      onClose();
    } catch (error) {
      console.error('[ChatHistoryPanel] Error starting new chat:', error);
    }
  }, [onStartNewChat, onClose]);

  const renderSessionItem = useCallback(({ item }: { item: ChatHistoryItem }) => {
    try {
      const sessionId = item.chatId || item.sessionId || '';
      const isActive = sessionId === currentChatId;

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
                {item.userMessage || item.title || 'New conversation'}
              </Text>
              <View style={styles.sessionMeta}>
                <Ionicons name="time-outline" size={12} color={mutedColor} />
                <Text style={[styles.sessionTime, { color: mutedColor }]}>
                  {formatDate(
                    typeof item.createdAt === 'string'
                      ? item.createdAt
                      : item.createdAt?.toISOString() || item.timestamp || new Date().toISOString()
                  )}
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
      console.error('[ChatHistoryPanel] Error in renderSessionItem:', error);
      return null;
    }
  }, [currentChatId, handleSessionSelect, handleDeleteSession, primaryColor, mutedColor, textColor, onDeleteChat]);

  if (!visible) {
    return null;
  }

  return (
    <Animated.View style={[
      styles.panelContainer,
      {
        transform: [{ translateX: slideAnim }],
        backgroundColor,
      }
    ]}>
      <StatusBar barStyle="dark-content" backgroundColor={backgroundColor} />

      {/* Overlay for the remaining 25% of screen */}
      <View style={styles.overlay} />
      
      <SafeAreaView style={styles.safeArea}>
        {/* Header */}
        <View style={styles.header}>
          <View style={styles.searchContainer}>
            <View style={styles.searchInputContainer}>
              <Ionicons name="search" size={12} color={mutedColor} style={styles.searchIcon} />
              <TextInput
                style={[styles.searchInput, { color: textColor }]}
                placeholder="Search"
                placeholderTextColor={mutedColor}
                value={searchQuery}
                onChangeText={setSearchQuery}
              />
            </View>
          </View>
          
          <TouchableOpacity
            style={styles.returnButton}
            onPress={onClose}
            activeOpacity={0.7}
          >
            <Ionicons name="chevron-forward" size={20} color={mutedColor} />
            <Ionicons name="chevron-forward" size={20} color={mutedColor} style={{ marginLeft: -8 }} />
          </TouchableOpacity>
        </View>

        {/* Content sections */}
        <View style={styles.content}>
          {/* CUỘC TRÒ CHUYỆN section */}
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <Text style={[styles.sectionTitle, { color: mutedColor, textTransform: 'none' }]}>Conversations</Text>
              <TouchableOpacity style={styles.sectionActionContainer} onPress={handleNewChat}>
                <Text style={[styles.sectionAction, { color: mutedColor }]}>New</Text>
                <Ionicons name="create-outline" size={16} color={mutedColor} />
              </TouchableOpacity>
            </View>

            {/* Sessions list */}
            <View style={styles.listContainer}>
              {isLoading ? (
                <View style={styles.loadingContainer}>
                  <ActivityIndicator size="large" color={primaryColor} />
                  <Text style={[styles.loadingText, { color: mutedColor }]}>
                    Loading chat history...
                  </Text>
                </View>
              ) : filteredSessions.length === 0 ? (
                <View style={styles.emptyContainer}>
                  <Ionicons name="chatbubbles-outline" size={48} color={mutedColor} />
                  <Text style={[styles.emptyText, { color: mutedColor }]}>
                    {searchQuery ? 'No conversations found' : 'No conversations yet'}
                  </Text>
                </View>
              ) : (
                <FlatList
                  data={filteredSessions}
                  renderItem={renderSessionItem}
                  keyExtractor={(item) => item?.chatId || item?.sessionId || `session-${Math.random()}`}
                  showsVerticalScrollIndicator={false}
                  contentContainerStyle={styles.listContent}
                />
              )}
            </View>
          </View>
        </View>
      </SafeAreaView>
    </Animated.View>
  );
}

const { width: screenWidth, height: screenHeight } = Dimensions.get('window');

const styles = StyleSheet.create({
  panelContainer: {
    position: 'absolute',
    top: (screenHeight * 0.25) / 2 - 34, // Move up by 20px
    left: 0,
    right: 0,
    width: '100%',
    height: screenHeight * 0.75,
    zIndex: 10000,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderBottomLeftRadius: 24,
    borderBottomRightRadius: 24,
    overflow: 'hidden',
    ...Shadows.lg,
  },
  overlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'transparent',
    zIndex: 9999,
    pointerEvents: 'none',
  },
  safeArea: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 16,
    borderBottomWidth: 0,
    backgroundColor: 'transparent',
  },
  searchContainer: {
    flex: 3,
    marginRight: 12,
  },
  searchInputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#ccc',
    borderRadius: 28,
    paddingHorizontal: 12,
    paddingVertical: 0,
    minHeight: 20,
  },
  searchIcon: {
    marginRight: 8,
  },
  searchInput: {
    flex: 1,
    ...Typography.body,
  },
  returnButton: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 8,
  },
  content: {
    flex: 1,
    paddingHorizontal: 16,
  },
  section: {
    marginVertical: 16,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  sectionTitle: {
    fontWeight: '600',
    letterSpacing: 0.5,
    textTransform: 'uppercase',
  },
  sectionActionContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  sectionAction: {
    fontSize: 14,
    fontWeight: '500',
  },
  listContainer: {
    flex: 1,
  },
  listContent: {
    paddingBottom: 20,
  },
  sessionItem: {
    backgroundColor: 'transparent',
    borderRadius: 8,
    marginBottom: 4,
    overflow: 'hidden',
  },
  activeSessionItem: {
    backgroundColor: currentColors.backgroundSecondary,
  },
  sessionContent: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    paddingHorizontal: 0,
    paddingVertical: 12,
  },
  sessionIcon: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: 'transparent',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 8,
    marginTop: 2,
  },
  activeSessionIcon: {
    backgroundColor: currentColors.tint + '20',
  },
  sessionText: {
    flex: 1,
  },
  sessionTitle: {
    fontWeight: '400',
    marginBottom: 4,
    lineHeight: 20,
  },
  sessionMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  sessionTime: {
    fontSize: 12,
    color: '#666',
  },
  deleteButton: {
    padding: 8,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 40,
  },
  loadingText: {
    marginTop: 12,
    fontSize: 14,
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 40,
  },
  emptyText: {
    marginTop: 12,
    textAlign: 'center',
  },
});

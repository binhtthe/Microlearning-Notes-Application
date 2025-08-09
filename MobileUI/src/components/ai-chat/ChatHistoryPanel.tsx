/**
 * Chat History Panel Component
 *
 * Slide-out panel for displaying chat history with reliable scrolling functionality.
 * Uses react-native-gesture-handler FlatList for optimal performance.
 */

import React, { useState, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  SafeAreaView,
  StatusBar,
  Dimensions,
} from 'react-native';
import { FlatList } from 'react-native-gesture-handler';
import { Ionicons } from '@expo/vector-icons';
import { useThemeColor } from '@/src/hooks';
import { currentColors, Typography, Shadows } from '@/src/constants/Colors';
import { ConfirmationModal } from '@/src/components/shared/ConfirmationModal';
import { useToastContext } from '@/src/contexts/ToastContext';

const { height: screenHeight } = Dimensions.get('window');

// Types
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
}

export function ChatHistoryPanel({
  visible,
  onClose,
  chatSessions,
  currentChatId,
  onLoadChatHistory,
  onDeleteChat,
  onStartNewChat,
}: ChatHistoryPanelProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [sessionToDelete, setSessionToDelete] = useState<ChatHistoryItem | null>(null);

  // Toast context
  const { success } = useToastContext();

  // Theme colors
  const backgroundColor = useThemeColor({}, 'background');
  const textColor = useThemeColor({}, 'text');
  const mutedColor = useThemeColor({}, 'tabIconDefault');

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

  // Prepare data for FlatList
  const listData = useMemo(() => {
    const sessions = chatSessions || [];

    // Filter and map real sessions
    const realSessions = sessions
      .filter(session => {
        if (!searchQuery.trim()) return true;
        return (
          session.title?.toLowerCase().includes(searchQuery.toLowerCase()) ||
          session.lastMessage?.toLowerCase().includes(searchQuery.toLowerCase()) ||
          session.userMessage?.toLowerCase().includes(searchQuery.toLowerCase())
        );
      })
      .map(session => ({
        id: session.sessionId || session.chatId || Math.random().toString(),
        type: 'session' as const,
        data: session,
      }));

    return realSessions;
  }, [chatSessions, searchQuery]);

  // Handle delete session
  const handleDeleteSession = useCallback((session: ChatHistoryItem) => {
    setSessionToDelete(session);
    setShowDeleteModal(true);
  }, []);

  // Handle confirm delete
  const handleConfirmDelete = useCallback(() => {
    if (sessionToDelete) {
      const sessionId = sessionToDelete.sessionId || sessionToDelete.chatId || '';
      onDeleteChat?.(sessionId);

      // Show success toast
      success('Conversation deleted successfully');

      // Reset state
      setSessionToDelete(null);
      setShowDeleteModal(false);
    }
  }, [sessionToDelete, onDeleteChat, success]);

  // Handle cancel delete
  const handleCancelDelete = useCallback(() => {
    setSessionToDelete(null);
    setShowDeleteModal(false);
  }, []);

  // Render item for FlatList
  const renderItem = useCallback(({ item }: { item: any }) => {
    const session = item.data;
    const sessionId = session.sessionId || session.chatId || '';
    const isActive = sessionId === currentChatId;

    return (
      <TouchableOpacity
        style={[styles.sessionItem, isActive && styles.activeSessionItem]}
        onPress={() => {
          onLoadChatHistory?.(sessionId);
          onClose();
        }}
        activeOpacity={0.7}
      >
        <View style={styles.sessionContent}>
          {isActive && <View style={styles.activeIndicator} />}
          <View style={styles.sessionTextContainer}>
            <Text style={[styles.sessionTitle, { color: textColor }]}>
              {session.title || session.userMessage || 'New conversation'}
            </Text>
            <Text style={[styles.sessionSubtitle, { color: mutedColor }]}>
              {formatDate(
                typeof session.createdAt === 'string'
                  ? session.createdAt
                  : session.createdAt?.toISOString() || new Date().toISOString()
              )}
            </Text>
          </View>
          {onDeleteChat && (
            <TouchableOpacity
              style={styles.deleteButton}
              onPress={() => handleDeleteSession(session)}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            >
              <Ionicons name="trash-outline" size={16} color={mutedColor} />
            </TouchableOpacity>
          )}
        </View>
      </TouchableOpacity>
    );
  }, [textColor, mutedColor, currentChatId, onLoadChatHistory, onClose, onDeleteChat, handleDeleteSession]);

  if (!visible) {
    return null;
  }

  return (
    <View style={[styles.panelContainer, { backgroundColor }]}>
      <StatusBar barStyle="dark-content" backgroundColor={backgroundColor} />
      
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
          
          <TouchableOpacity style={styles.returnButton} onPress={onClose} activeOpacity={0.7}>
            <Ionicons name="chevron-forward" size={20} color={mutedColor} />
            <Ionicons name="chevron-forward" size={20} color={mutedColor} style={{ marginLeft: -8 }} />
          </TouchableOpacity>
        </View>

        {/* Section Header */}
        <View style={styles.sectionHeader}>
          <Text style={[styles.sectionTitle, { color: mutedColor }]}>Conversations</Text>
          <TouchableOpacity style={styles.sectionActionContainer} onPress={onStartNewChat}>
            <Text style={[styles.sectionAction, { color: mutedColor }]}>New</Text>
            <Ionicons name="create-outline" size={16} color={mutedColor} />
          </TouchableOpacity>
        </View>

        {/* FlatList for scrollable content */}
        <View style={styles.listContainer}>
          <FlatList
            style={styles.flatList}
            contentContainerStyle={styles.flatListContent}
            data={listData}
            keyExtractor={(item) => item.id}
            renderItem={renderItem}
            showsVerticalScrollIndicator={true}
            scrollEnabled={true}
            bounces={true}
            removeClippedSubviews={false}
            scrollEventThrottle={16}
            ListEmptyComponent={
              <View style={styles.emptyContainer}>
                <Ionicons name="chatbubble-outline" size={48} color={mutedColor} />
                <Text style={[styles.emptyText, { color: mutedColor }]}>No conversations yet</Text>
              </View>
            }
          />
        </View>
      </SafeAreaView>

      {/* Professional Delete Confirmation Modal */}
      <ConfirmationModal
        visible={showDeleteModal}
        title="Delete Conversation"
        message="Are you sure you want to delete this conversation?"
        confirmText="DELETE"
        cancelText="CANCEL"
        confirmColor="#ef4444"
        onConfirm={handleConfirmDelete}
        onCancel={handleCancelDelete}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  panelContainer: {
    position: 'absolute',
    top: (screenHeight * 0.25) / 2 - 34,
    left: 0,
    right: 0,
    width: '100%',
    height: screenHeight * 0.75,
    zIndex: 10000,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderBottomLeftRadius: 24,
    borderBottomRightRadius: 24,
    ...Shadows.lg,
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
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
    marginTop: 8,
    paddingHorizontal: 16,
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
    backgroundColor: 'transparent',
  },
  flatList: {
    flex: 1,
    paddingHorizontal: 16,
    backgroundColor: 'transparent',
  },
  flatListContent: {
    paddingBottom: 20, // Add bottom padding so content isn't too close to edge
  },
  sessionItem: {
    backgroundColor: currentColors.background || '#FFFFFF',
    padding: 12,
    marginVertical: 4,
    borderRadius: 8,
    minHeight: 60, // Use minHeight instead of fixed height for flexible content
    borderWidth: 1,
    borderColor: '#f0f0f0',
  },
  activeSessionItem: {
    backgroundColor: currentColors.backgroundSecondary,
    borderColor: currentColors.tint,
  },
  sessionContent: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  activeIndicator: {
    width: 3,
    height: '80%',
    backgroundColor: currentColors.tint,
    borderRadius: 2,
    marginRight: 10,
  },
  sessionTextContainer: {
    flex: 1,
  },
  sessionTitle: {
    fontSize: 15,
    fontWeight: '400',
    marginBottom: 4,
  },
  sessionSubtitle: {
    fontSize: 12,
  },
  deleteButton: {
    padding: 8,
    marginLeft: 8,
  },
  emptyContainer: {
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 40,
    minHeight: 200,
  },
  emptyText: {
    marginTop: 12,
    textAlign: 'center',
    fontSize: 16,
  },
});

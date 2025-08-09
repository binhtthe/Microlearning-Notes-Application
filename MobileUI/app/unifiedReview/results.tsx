import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
} from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { currentColors, Shadows, BorderRadius } from '@/src/constants';

export default function ReviewResultsScreen() {
  const router = useRouter();
  const params = useLocalSearchParams();
  const sessionId = params.sessionId as string | undefined;
  const sessionType = params.sessionType as string | undefined;
  const noteId = params.noteId as string | undefined;

  const handleBackToReview = () => {
    if (sessionType === 'note-specific' && noteId) {
      // Navigate back to note statistics page for note-specific sessions
      router.push(`/notes/${noteId}/statistics`);
    } else {
      // Navigate back to review tab for daily sessions
      router.push('/(tabs)/review');
    }
  };

  const handleStartNewSession = () => {
    if (sessionType === 'note-specific' && noteId) {
      // For note-specific sessions, go back to note statistics to start another session
      router.push(`/notes/${noteId}/statistics`);
    } else {
      // For daily sessions, go to review intro
      router.push('/unifiedReview/review-intro');
    }
  };

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity
          onPress={handleBackToReview}
          style={styles.backButton}
          activeOpacity={0.8}
        >
          <Ionicons name="arrow-back" size={24} color={currentColors.foreground} />
        </TouchableOpacity>
        
        <Text style={styles.headerTitle}>Review Complete!</Text>
        
        <View style={styles.headerSpacer} />
      </View>

      {/* Content */}
      <ScrollView
        style={styles.content}
        contentContainerStyle={styles.contentContainer}
        showsVerticalScrollIndicator={false}
      >
        {/* Success Icon */}
        <View style={styles.successIcon}>
          <Ionicons name="checkmark-circle" size={80} color="#10b981" />
        </View>

        {/* Title */}
        <Text style={styles.title}>Great Job!</Text>
        
        {/* Description */}
        <Text style={styles.description}>
          You've completed your review session. Your progress has been saved and your learning schedule has been updated.
        </Text>

        {/* Session Info */}
        {sessionId && (
          <View style={styles.sessionInfo}>
            <Text style={styles.sessionInfoTitle}>Session Details</Text>
            <Text style={styles.sessionId}>Session ID: {sessionId}</Text>
          </View>
        )}

        {/* Action Buttons */}
        <View style={styles.actionButtons}>
          <TouchableOpacity
            onPress={handleStartNewSession}
            style={[styles.actionButton, styles.primaryButton]}
            activeOpacity={0.8}
          >
            <Ionicons name="refresh" size={20} color="white" />
            <Text style={styles.primaryButtonText}>Start New Session</Text>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={handleBackToReview}
            style={[styles.actionButton, styles.secondaryButton]}
            activeOpacity={0.8}
          >
            <Ionicons name="home" size={20} color={currentColors.primary} />
            <Text style={styles.secondaryButtonText}>Back to Review</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: currentColors.background,
  },

  // Header styles
  header: {
    backgroundColor: 'white',
    paddingTop: 44, // Status bar height
    paddingHorizontal: 16,
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: currentColors.border,
    flexDirection: 'row',
    alignItems: 'center',
    ...Shadows.sm,
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: currentColors.card,
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerTitle: {
    flex: 1,
    fontSize: 18,
    fontWeight: 'bold',
    color: currentColors.foreground,
    textAlign: 'center',
    marginHorizontal: 16,
  },
  headerSpacer: {
    width: 40,
  },

  // Content styles
  content: {
    flex: 1,
  },
  contentContainer: {
    padding: 32,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: '80%',
  },

  // Success icon
  successIcon: {
    marginBottom: 32,
  },

  // Text styles
  title: {
    fontSize: 28,
    fontWeight: 'bold',
    color: currentColors.foreground,
    marginBottom: 16,
    textAlign: 'center',
  },
  description: {
    fontSize: 16,
    color: currentColors.muted,
    textAlign: 'center',
    lineHeight: 24,
    marginBottom: 32,
    paddingHorizontal: 16,
  },

  // Session info
  sessionInfo: {
    backgroundColor: 'white',
    borderRadius: BorderRadius.lg,
    padding: 20,
    marginBottom: 32,
    width: '100%',
    alignItems: 'center',
    ...Shadows.sm,
  },
  sessionInfoTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: currentColors.foreground,
    marginBottom: 8,
  },
  sessionId: {
    fontSize: 14,
    color: currentColors.muted,
    fontFamily: 'monospace',
  },

  // Action buttons
  actionButtons: {
    width: '100%',
    gap: 16,
  },
  actionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 16,
    paddingHorizontal: 24,
    borderRadius: BorderRadius.lg,
    gap: 8,
    ...Shadows.md,
  },
  primaryButton: {
    backgroundColor: currentColors.primary,
  },
  primaryButtonText: {
    fontSize: 16,
    fontWeight: 'bold',
    color: 'white',
  },
  secondaryButton: {
    backgroundColor: 'white',
    borderWidth: 2,
    borderColor: currentColors.primary,
  },
  secondaryButtonText: {
    fontSize: 16,
    fontWeight: 'bold',
    color: currentColors.primary,
  },
});

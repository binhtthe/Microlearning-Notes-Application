import React, { useState, useEffect } from 'react';
import { 
  View, 
  StyleSheet, 
  Text, 
  TouchableOpacity, 
  Alert,
  ActivityIndicator
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

// Components
import { Button } from '@/src/components/shared/ui';

// Hooks and services
import { useThemeColor } from '@/src/hooks';
import { api } from '@/src/services/api';

interface ReviewAtom {
  id: string;
  title: string;
  content: string;
  difficulty: number;
  // Legacy review fields removed - will be calculated by backend when needed:
  // - easeFactor, interval
}

export default function ReviewSessionScreen() {
  const [currentAtom, setCurrentAtom] = useState<ReviewAtom | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [sessionStats, setSessionStats] = useState({
    reviewed: 0,
    remaining: 0,
    correct: 0,
  });
  
  const backgroundColor = useThemeColor({}, 'background');
  const textColor = useThemeColor({}, 'text');
  const tintColor = useThemeColor({}, 'tint');
  
  // Load review session
  useEffect(() => {
    const loadReviewSession = async () => {
      setIsLoading(true);
      
      try {
        const response = await api.get('/review/due');
        
        if (response.error) {
          Alert.alert('Error', 'Failed to load review session. Please try again.');
          router.back();
        } else if (response.data && Array.isArray(response.data) && response.data.length > 0) {
          const reviewData = response.data as ReviewAtom[];
          setCurrentAtom(reviewData[0]);
          setSessionStats(prev => ({
            ...prev,
            remaining: reviewData.length
          }));
        } else {
          Alert.alert(
            'No Reviews',
            'You have no atoms to review at this time!',
            [
              {
                text: 'OK',
                onPress: () => router.back()
              }
            ]
          );
        }
      } catch (error) {
        Alert.alert('Error', 'An unexpected error occurred. Please try again later.');
        console.error('Load review session error:', error);
        router.back();
      } finally {
        setIsLoading(false);
      }
    };
    
    loadReviewSession();
  }, []);
  
  // Handle review response
  const handleReviewResponse = async (quality: number) => {
    if (!currentAtom) return;
    
    try {
      const response = await api.post('/review/submit', {
        atomId: currentAtom.id,
        quality: quality
      });
      
      if (response.error) {
        Alert.alert('Error', 'Failed to submit review. Please try again.');
        return;
      }
      
      // Update stats
      setSessionStats(prev => ({
        reviewed: prev.reviewed + 1,
        remaining: prev.remaining - 1,
        correct: quality >= 3 ? prev.correct + 1 : prev.correct
      }));
      
      // Load next atom or finish session
      if (sessionStats.remaining > 1) {
        // Load next atom (simplified - in real app you'd get next from API)
        setCurrentAtom(null);
        // loadNextAtom();
      } else {
        // Session complete
        Alert.alert(
          'Session Complete!',
          `You reviewed ${sessionStats.reviewed + 1} atoms with ${quality >= 3 ? sessionStats.correct + 1 : sessionStats.correct} correct answers.`,
          [
            {
              text: 'OK',
              onPress: () => router.back()
            }
          ]
        );
      }
    } catch (error) {
      Alert.alert('Error', 'An unexpected error occurred. Please try again later.');
      console.error('Submit review error:', error);
    }
  };
  
  if (isLoading) {
    return (
      <View style={[styles.container, styles.centered, { backgroundColor }]}>
        <ActivityIndicator size="large" color={tintColor} />
        <Text style={[styles.loadingText, { color: textColor }]}>
          Loading review session...
        </Text>
      </View>
    );
  }
  
  if (!currentAtom) {
    return (
      <View style={[styles.container, styles.centered, { backgroundColor }]}>
        <Text style={[styles.errorText, { color: textColor }]}>
          No atoms to review
        </Text>
      </View>
    );
  }
  
  return (
    <View style={[styles.container, { backgroundColor }]}>
      <StatusBar style="auto" />
      
      <View style={styles.header}>
        <TouchableOpacity 
          style={styles.backButton}
          onPress={() => router.back()}
        >
          <Ionicons name="close" size={24} color={textColor} />
        </TouchableOpacity>
        
        <View style={styles.progress}>
          <Text style={[styles.progressText, { color: textColor }]}>
            {sessionStats.reviewed + 1} / {sessionStats.reviewed + sessionStats.remaining}
          </Text>
        </View>
      </View>
      
      <View style={styles.content}>
        <View style={styles.atomCard}>
          <Text style={[styles.atomTitle, { color: textColor }]}>
            {currentAtom.title}
          </Text>
          
          <Text style={[styles.atomContent, { color: textColor }]}>
            {currentAtom.content}
          </Text>
        </View>
        
        <View style={styles.responseButtons}>
          <Text style={[styles.responseLabel, { color: textColor }]}>
            How well did you remember this?
          </Text>
          
          <Button
            title="😰 Hard (0)"
            onPress={() => handleReviewResponse(0)}
            variant="outline"
            style={[styles.responseButton, styles.hardButton]}
          />
          
          <Button
            title="😐 Good (3)"
            onPress={() => handleReviewResponse(3)}
            variant="outline"
            style={[styles.responseButton, styles.goodButton]}
          />
          
          <Button
            title="😊 Easy (5)"
            onPress={() => handleReviewResponse(5)}
            variant="primary"
            style={[styles.responseButton, styles.easyButton]}
          />
        </View>
      </View>
      
      <View style={styles.stats}>
        <Text style={[styles.statsText, { color: textColor }]}>
          Reviewed: {sessionStats.reviewed} | Correct: {sessionStats.correct} | Remaining: {sessionStats.remaining}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  centered: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#e0e0e0',
  },
  backButton: {
    padding: 8,
  },
  progress: {
    flex: 1,
    alignItems: 'center',
  },
  progressText: {
    fontSize: 16,
    fontWeight: 'bold',
  },
  content: {
    flex: 1,
    padding: 16,
  },
  atomCard: {
    backgroundColor: '#f5f5f5',
    borderRadius: 12,
    padding: 20,
    marginBottom: 32,
    minHeight: 200,
  },
  atomTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    marginBottom: 16,
  },
  atomContent: {
    fontSize: 16,
    lineHeight: 24,
  },
  responseButtons: {
    gap: 12,
  },
  responseLabel: {
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 16,
    textAlign: 'center',
  },
  responseButton: {
    marginVertical: 4,
  },
  hardButton: {
    borderColor: '#ff4444',
  },
  goodButton: {
    borderColor: '#ffa500',
  },
  easyButton: {
    backgroundColor: '#4CAF50',
  },
  stats: {
    padding: 16,
    borderTopWidth: 1,
    borderTopColor: '#e0e0e0',
  },
  statsText: {
    fontSize: 14,
    textAlign: 'center',
    opacity: 0.7,
  },
  loadingText: {
    marginTop: 16,
    fontSize: 16,
  },
  errorText: {
    fontSize: 16,
    textAlign: 'center',
  },
});

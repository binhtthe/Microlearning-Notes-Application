import React, { useState, useEffect } from 'react';
import {
  View,
  StyleSheet,
  Text,
  TouchableOpacity,
  ScrollView,
  Alert,
  SafeAreaView,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { router, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

// Components
import { CompactAtomCard } from '@/src/components/notes/CompactAtomCard';
import { EnhancedAtomCard } from '@/src/components/notes/EnhancedAtomCard';
import { useThemeColor } from '@/src/hooks';

// Services
import { UIAtom, atomService } from '@/src/services/api/atomService';

// Hooks
import { useAuth } from '@/src/context/AuthContext';

export default function AtomsManagerScreen() {
  // Get atoms data from route params (passed from create note screen)
  const params = useLocalSearchParams();
  const { user } = useAuth();
  const insets = useSafeAreaInsets();
  const [extractedAtoms, setExtractedAtoms] = useState<UIAtom[]>([]);
  const [editingAtomId, setEditingAtomId] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [isAllSaved, setIsAllSaved] = useState(false);

  // Theme colors - call hooks at component level
  const backgroundColor = useThemeColor({}, 'background');
  const textColor = useThemeColor({}, 'text');
  const tabIconDefaultColor = useThemeColor({}, 'tabIconDefault');
  const tintColor = useThemeColor({}, 'tint');

  // Parse atoms from params
  useEffect(() => {
    if (params.atoms && typeof params.atoms === 'string') {
      try {
        const atoms = JSON.parse(params.atoms);
        setExtractedAtoms(atoms);
      } catch (error) {
        console.error('Error parsing atoms:', error);
      }
    }
  }, [params.atoms]);

  const handleBack = () => {
    if (editingAtomId) {
      Alert.alert(
        'Unsaved Changes',
        'You have unsaved changes. Do you want to discard them?',
        [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Discard', style: 'destructive', onPress: () => {
            setEditingAtomId(null);
            router.back();
          }}
        ]
      );
    } else {
      router.back();
    }
  };

  const handleEditAtom = (atomId: string, updatedAtom: { title: string; content: string; tags: string[] }) => {
    setExtractedAtoms(prev => 
      prev.map(atom => 
        atom.id === atomId 
          ? { ...atom, ...updatedAtom }
          : atom
      )
    );
    setEditingAtomId(null);
  };

  const handleDeleteAtom = (atomId: string) => {
    setExtractedAtoms(prev => prev.filter(atom => atom.id !== atomId));
    if (editingAtomId === atomId) {
      setEditingAtomId(null);
    }
  };

  const handleToggleAtomEdit = (atomId: string) => {
    if (editingAtomId === atomId) {
      setEditingAtomId(null);
    } else {
      setEditingAtomId(atomId);
    }
  };

  const handleSaveAllAtoms = async () => {
    if (extractedAtoms.length === 0) {
      Alert.alert('No Atoms', 'There are no atoms to save.');
      return;
    }

    if (!user?.userid) {
      Alert.alert('Error', 'User authentication required to save atoms.');
      return;
    }

    setIsSaving(true);
    try {
      console.log('Saving atoms:', {
        atomCount: extractedAtoms.length,
        userId: user.userid,
        noteId: params.noteId
      });

      const success = await atomService.saveExtractedAtoms(
        extractedAtoms,
        user.userid,
        typeof params.noteId === 'string' ? params.noteId : undefined
      );

      if (success) {
        setIsAllSaved(true);
        Alert.alert(
          'Success!',
          `${extractedAtoms.length} atoms have been saved successfully.`,
          [
            { text: 'OK', onPress: () => router.back() }
          ]
        );
      } else {
        Alert.alert(
          'Save Failed',
          'Some atoms could not be saved. Please try again.',
          [
            { text: 'Retry', onPress: handleSaveAllAtoms },
            { text: 'Cancel', style: 'cancel' }
          ]
        );
      }
    } catch (error) {
      console.error('Error saving atoms:', error);
      Alert.alert(
        'Error',
        'Failed to save atoms. Please check your connection and try again.',
        [
          { text: 'Retry', onPress: handleSaveAllAtoms },
          { text: 'Cancel', style: 'cancel' }
        ]
      );
    } finally {
      setIsSaving(false);
    }
  };

  const renderHeader = () => (
    <View style={[styles.header, { backgroundColor, paddingTop: insets.top + 8 }]}>
      <TouchableOpacity
        style={styles.backButton}
        onPress={handleBack}
      >
        <Ionicons name="chevron-back" size={24} color={textColor} />
      </TouchableOpacity>

      <View style={styles.headerCenter}>
        <Text style={[styles.headerTitle, { color: textColor }]}>
          Manage Atoms
        </Text>
        <Text style={[styles.headerSubtitle, { color: tabIconDefaultColor }]}>
          {extractedAtoms.length} atoms extracted
        </Text>
      </View>

      <View style={styles.headerAction}>
        {extractedAtoms.length > 0 && (
          <TouchableOpacity
            style={[
              styles.saveAllButton,
              { backgroundColor: tintColor },
              (isSaving || isAllSaved) && styles.saveAllButtonDisabled
            ]}
            onPress={handleSaveAllAtoms}
            disabled={isSaving || isAllSaved}
          >
            {isSaving ? (
              <Ionicons name="sync" size={18} color="white" />
            ) : isAllSaved ? (
              <Ionicons name="checkmark-circle" size={18} color="white" />
            ) : (
              <Ionicons name="cloud-upload" size={18} color="white" />
            )}
          </TouchableOpacity>
        )}
      </View>
    </View>
  );

  const renderEmptyState = () => (
    <View style={styles.emptyContainer}>
      <Ionicons name="book-outline" size={64} color={tabIconDefaultColor} />
      <Text style={[styles.emptyTitle, { color: textColor }]}>
        No Atoms Found
      </Text>
      <Text style={[styles.emptySubtitle, { color: tabIconDefaultColor }]}>
        No atoms were extracted from your note content.
      </Text>
      <TouchableOpacity
        style={[styles.emptyButton, { backgroundColor: tintColor }]}
        onPress={() => router.back()}
      >
        <Text style={styles.emptyButtonText}>Go Back</Text>
      </TouchableOpacity>
    </View>
  );

  return (
    <SafeAreaView style={[styles.container, { backgroundColor }]}>
      <StatusBar style="auto" />
      
      {renderHeader()}

      {extractedAtoms.length === 0 ? (
        renderEmptyState()
      ) : (
        <ScrollView
          style={styles.atomsList}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.atomsListContent}
        >
          {extractedAtoms.map((atom) => (
            <EnhancedAtomCard
              key={atom.id}
              atom={atom}
              onEdit={handleEditAtom}
              onDelete={handleDeleteAtom}
              onCreateLink={(atomId) => console.log('Create link for atom:', atomId)}
              onAddToCollection={(atomId) => console.log('Add to collection:', atomId)}
              isEditing={editingAtomId === atom.id}
              onToggleEdit={() => handleToggleAtomEdit(atom.id)}
            />
          ))}
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#E5E5E7',
  },
  backButton: {
    padding: 4,
  },
  headerCenter: {
    flex: 1,
    alignItems: 'center',
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '600',
  },
  headerSubtitle: {
    fontSize: 14,
    marginTop: 2,
  },
  headerAction: {
    minWidth: 80,
    alignItems: 'flex-end',
  },
  headerActionText: {
    fontSize: 16,
    fontWeight: '600',
  },
  atomsList: {
    flex: 1,
  },
  atomsListContent: {
    padding: 16,
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 32,
  },
  emptyTitle: {
    fontSize: 20,
    fontWeight: '600',
    marginTop: 16,
    marginBottom: 8,
  },
  emptySubtitle: {
    fontSize: 16,
    textAlign: 'center',
    marginBottom: 24,
  },
  emptyButton: {
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 8,
  },
  emptyButtonText: {
    color: 'white',
    fontSize: 16,
    fontWeight: '600',
  },
  saveAllButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveAllButtonDisabled: {
    opacity: 0.6,
  },
});

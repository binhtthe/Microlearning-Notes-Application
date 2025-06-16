import React, { useState, useRef, useEffect } from 'react';
import {
  View,
  StyleSheet,
  Text,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Alert,
  TextInput,
  Animated,
  Dimensions,
  Modal,
  ActivityIndicator,
  SafeAreaView,
  Keyboard
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { currentColors, Shadows } from '@/constants/Colors';

// Components
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { AtomCard } from '@/components/AtomCard';

// Hooks and services
import { useThemeColor } from '@/src/hooks/useThemeColor';
import { notesService, CreateNoteRequest } from '@/src/api/notesService';
import { atomService, UIAtom } from '@/src/api/atomService';

const { width: screenWidth, height: screenHeight } = Dimensions.get('window');

interface Atom {
  id: string;
  title: string;
  content: string;
  tags: string[];
  type: string;
  importanceScore: number;
  difficultyScore: number;
}

export default function CreateNoteScreen() {
  // State for note content
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [isEditingTitle, setIsEditingTitle] = useState(false);
  const [wordCount, setWordCount] = useState(0);

  // State for atoms
  const [extractedAtoms, setExtractedAtoms] = useState<UIAtom[]>([]);
  const [isExtracting, setIsExtracting] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isAllSaved, setIsAllSaved] = useState(false);
  const [savedNoteId, setSavedNoteId] = useState<string | undefined>(undefined);
  const [editingAtomId, setEditingAtomId] = useState<string | null>(null);

  // State for UI
  const [activeTab, setActiveTab] = useState<'create' | 'atoms'>('create');
  const [showAtomsModal, setShowAtomsModal] = useState(false);
  const [hasContent, setHasContent] = useState(false);
  const [contentChanged, setContentChanged] = useState(false);
  const [hasExtractedCurrentContent, setHasExtractedCurrentContent] = useState(false);
  const [showFormattingToolbar, setShowFormattingToolbar] = useState(false);
  const [keyboardHeight, setKeyboardHeight] = useState(0);

  // Animations
  const slideAnim = useRef(new Animated.Value(0)).current;
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const toolbarSlideAnim = useRef(new Animated.Value(0)).current;
  
  // Theme colors
  const backgroundColor = useThemeColor({}, 'background');
  const textColor = useThemeColor({}, 'text');
  const tintColor = useThemeColor({}, 'tint');

  // Keyboard handling
  useEffect(() => {
    const keyboardDidShowListener = Keyboard.addListener('keyboardDidShow', (e) => {
      setKeyboardHeight(e.endCoordinates.height);
    });
    const keyboardDidHideListener = Keyboard.addListener('keyboardDidHide', () => {
      setKeyboardHeight(0);
    });

    return () => {
      keyboardDidShowListener?.remove();
      keyboardDidHideListener?.remove();
    };
  }, []);

  // Calculate word count and content state
  useEffect(() => {
    const words = content.trim().split(/\s+/).filter(word => word.length > 0);
    setWordCount(words.length);

    const hasContentNow = content.trim().length > 0;
    setHasContent(hasContentNow);

    if (hasContentNow && (isAllSaved || hasExtractedCurrentContent)) {
      setContentChanged(true);
      setIsAllSaved(false);
      setHasExtractedCurrentContent(false);

      if (extractedAtoms.length > 0) {
        setExtractedAtoms([]);
      }
    } else if (!hasContentNow) {
      setContentChanged(false);
      setHasExtractedCurrentContent(false);
      if (extractedAtoms.length > 0) {
        setExtractedAtoms([]);
      }
    }
  }, [content, isAllSaved, hasExtractedCurrentContent, extractedAtoms.length]);

  // Auto-save functionality
  useEffect(() => {
    if (hasContent && title.trim() && contentChanged) {
      const autoSaveTimer = setTimeout(() => {
        handleAutoSave();
      }, 2000); // Auto-save after 2 seconds of inactivity

      return () => clearTimeout(autoSaveTimer);
    }
  }, [content, title, hasContent, contentChanged]);
  
  // Animate formatting toolbar
  useEffect(() => {
    Animated.timing(toolbarSlideAnim, {
      toValue: showFormattingToolbar ? 1 : 0,
      duration: 300,
      useNativeDriver: true,
    }).start();
  }, [showFormattingToolbar]);

  // Animate atoms modal
  useEffect(() => {
    if (showAtomsModal) {
      Animated.parallel([
        Animated.timing(slideAnim, {
          toValue: 1,
          duration: 300,
          useNativeDriver: true,
        }),
        Animated.timing(fadeAnim, {
          toValue: 1,
          duration: 300,
          useNativeDriver: true,
        }),
      ]).start();
    } else {
      Animated.parallel([
        Animated.timing(slideAnim, {
          toValue: 0,
          duration: 300,
          useNativeDriver: true,
        }),
        Animated.timing(fadeAnim, {
          toValue: 0,
          duration: 300,
          useNativeDriver: true,
        }),
      ]).start();
    }
  }, [showAtomsModal]);
  
  // Handle title editing
  const handleTitlePress = () => {
    setIsEditingTitle(true);
  };

  const handleTitleSubmit = () => {
    setIsEditingTitle(false);
    if (title.trim() === '') {
      setTitle('');
    }
  };

  // Auto-save functionality
  const handleAutoSave = async () => {
    if (!hasContent || !title.trim()) {
      return;
    }

    try {
      const noteData: CreateNoteRequest = {
        title: title,
        content: content,
        format: 'plain',
        tags: [],
        sourceType: 'manual'
      };

      const response = await notesService.createNote(noteData);

      if (response.data?.success && response.data.data) {
        setSavedNoteId(response.data.data.noteId);
        setContentChanged(false);
        console.log('Note auto-saved with ID:', response.data.data.noteId);
      }
    } catch (error) {
      console.error('Error auto-saving note:', error);
    }
  };
  
  // Handle extract atoms
  const handleExtractAtoms = async () => {
    if (!hasContent) {
      return;
    }
    
    setIsExtracting(true);
    
    try {
      // Get current user ID (you'll need to implement this based on your auth system)
      const userId = "current-user-id"; // Replace with actual user ID from auth context
      
      // Calculate optimal chunk parameters
      const extractionParams = atomService.getExtractionParameters(content);
      console.log(`Content length: ${content.length} chars, will use chunk size: ${extractionParams.chunkSize}, overlap: ${extractionParams.chunkOverlap}`);
      
      const extractRequest = {
        userId: userId,
        content: content,
        chunkSize: extractionParams.chunkSize,
        chunkOverlap: extractionParams.chunkOverlap,
        noteId: savedNoteId, // Use saved note ID if available
      };
      
      const extractionResult = await atomService.extractAtoms(extractRequest);
      
      if (extractionResult.success && extractionResult.extractedAtoms) {
        const uiAtoms = atomService.transformAtomsForUI(extractionResult.extractedAtoms);
        setExtractedAtoms(uiAtoms);
        setIsAllSaved(false);
        setHasExtractedCurrentContent(true);
        setShowAtomsModal(true);
        
        if (uiAtoms.length > 0) {
          Alert.alert('Atoms Extracted Successfully!', `${uiAtoms.length} atoms extracted. Review and save them.`);
        } else {
          Alert.alert('No Atoms Found', 'No atoms were extracted from this content.');
        }
      } else {
        // Fallback to mock extraction if API fails
        console.log('Falling back to mock extraction...');
        const fallbackAtoms = atomService.generateFallbackAtoms(content);
        setExtractedAtoms(fallbackAtoms);
        setIsAllSaved(false);
        setHasExtractedCurrentContent(true);
        setShowAtomsModal(true);
        Alert.alert('Atoms Extracted (Fallback)', `${fallbackAtoms.length} atoms extracted using fallback method.`);
      }
      
    } catch (error) {
      console.error('Error extracting atoms:', error);
      Alert.alert('Extraction Failed', 'Unable to extract atoms. Please try again.');
    } finally {
      setIsExtracting(false);
    }
  };
  
  // Handle save all atoms
  const handleSaveAllAtoms = async () => {
    if (extractedAtoms.length === 0) {
      Alert.alert('No Atoms Available', 'There are no atoms to save. Please extract atoms first.');
      return;
    }
    
    setIsSaving(true);
    
    try {
      // Get current user ID (you'll need to implement this based on your auth system)
      const userId = "current-user-id"; // Replace with actual user ID from auth context
      
      console.log(`Attempting to save ${extractedAtoms.length} atoms for user ${userId}`);
      
      const success = await atomService.saveExtractedAtoms(extractedAtoms, userId, savedNoteId);
      
      if (success) {
        console.log(`Successfully saved ${extractedAtoms.length} atoms`);
        setIsAllSaved(true);
        setContentChanged(false);
        
        Alert.alert(
          'Knowledge Base Updated!',
          `Successfully saved ${extractedAtoms.length} atoms to your personal library. They're now ready for spaced repetition learning.`
        );
      } else {
        Alert.alert(
          'Save Failed',
          'Unable to save atoms to your knowledge base. Please check your connection and try again.'
        );
      }
    } catch (error) {
      console.error('Error saving atoms:', error);
      Alert.alert(
        'Unexpected Error',
        'An error occurred while saving your atoms. Please try again or contact support.'
      );
    } finally {
      setIsSaving(false);
    }
  };
  
  // Handle back navigation
  const handleBack = () => {
    if (title.trim() || content.trim()) {
      Alert.alert(
        'Discard Changes',
        'Are you sure you want to discard your changes?',
        [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Discard', style: 'destructive', onPress: () => router.back() }
        ]
      );
    } else {
      router.back();
    }
  };

  // Toggle formatting toolbar
  const toggleFormattingToolbar = () => {
    setShowFormattingToolbar(!showFormattingToolbar);
  };

  // Formatting functions
  const handleFormatting = (format: string) => {
    // Implement text formatting logic here
    console.log('Format:', format);
  };
  
  // Handle atom editing
  const handleEditAtom = async (atomId: string, updatedAtom: { title: string; content: string; tags: string[] }) => {
    console.log('Edit atom:', atomId, updatedAtom);
    
    // Update the atom in the local state immediately for better UX
    setExtractedAtoms(atoms => 
      atoms.map(atom => 
        atom.id === atomId 
          ? { ...atom, ...updatedAtom }
          : atom
      )
    );
    
    // Call API to update atom in backend
    try {
      const success = await atomService.updateAtom(atomId, updatedAtom);
      if (!success) {
        console.error('Failed to update atom on server');
        // Optionally revert the local change or show error message
      }
    } catch (error) {
      console.error('Error updating atom:', error);
      // Optionally revert the local change or show error message
    }
  };

  const handleDeleteAtom = (atomId: string) => {
    setExtractedAtoms(atoms => atoms.filter(atom => atom.id !== atomId));
  };

  const handleToggleAtomEdit = (atomId: string) => {
    setEditingAtomId(editingAtomId === atomId ? null : atomId);
  };
  
  return (
    <SafeAreaView style={styles.safeArea}>
      <LinearGradient
        colors={[currentColors.background, currentColors.backgroundSecondary]}
        style={styles.gradientBackground}
      >
        <KeyboardAvoidingView
          style={styles.container}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 0}
        >
          <StatusBar style="dark" backgroundColor={currentColors.background} />

          {/* Compact Header */}
          <LinearGradient
            colors={[currentColors.card, currentColors.backgroundSecondary]}
            style={styles.headerGradient}
          >
            <View style={styles.header}>
              <TouchableOpacity style={styles.backButton} onPress={handleBack}>
                <View style={styles.backButtonContainer}>
                  <Ionicons name="close" size={20} color={currentColors.foreground} />
                </View>
              </TouchableOpacity>

              <View style={styles.titleContainer}>
                {isEditingTitle ? (
                  <TextInput
                    style={styles.titleInput}
                    value={title}
                    onChangeText={setTitle}
                    onBlur={handleTitleSubmit}
                    onSubmitEditing={handleTitleSubmit}
                    autoFocus
                    selectTextOnFocus
                    placeholder="Enter note title..."
                    placeholderTextColor={currentColors.muted}
                  />
                ) : (
                  <TouchableOpacity onPress={handleTitlePress} style={styles.titleTouchable}>
                    <TextInput
                      style={styles.titlePlaceholder}
                      value={title}
                      onChangeText={setTitle}
                      onFocus={() => setIsEditingTitle(true)}
                      placeholder="Note title..."
                      placeholderTextColor={currentColors.muted}
                    />
                  </TouchableOpacity>
                )}
              </View>

              <TouchableOpacity
                style={[
                  styles.extractButton,
                  (!hasContent || hasExtractedCurrentContent) && styles.extractButtonDisabled
                ]}
                onPress={handleExtractAtoms}
                disabled={!hasContent || hasExtractedCurrentContent}
              >
                <LinearGradient
                  colors={[currentColors.primary, currentColors.secondary]}
                  style={styles.extractButtonGradient}
                >
                  {isExtracting ? (
                    <ActivityIndicator size="small" color="#ffffff" />
                  ) : (
                    <Ionicons
                      name="flash"
                      size={18}
                      color="#ffffff"
                    />
                  )}
                </LinearGradient>
              </TouchableOpacity>
            </View>
          </LinearGradient>

          {/* Compact Tab Navigation */}
          <View style={styles.tabContainer}>
            <TouchableOpacity
              style={[styles.tab, activeTab === 'create' && styles.activeTab]}
              onPress={() => setActiveTab('create')}
            >
              {activeTab === 'create' ? (
                <LinearGradient
                  colors={[currentColors.primary, currentColors.secondary]}
                  style={styles.activeTabGradient}
                >
                  <Ionicons name="create" size={18} color="#ffffff" />
                  <Text style={styles.activeTabText}>Create Note</Text>
                </LinearGradient>
              ) : (
                <View style={styles.inactiveTabContent}>
                  <Ionicons name="create-outline" size={18} color={currentColors.muted} />
                  <Text style={styles.inactiveTabText}>Create Note</Text>
                </View>
              )}
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.tab, activeTab === 'atoms' && styles.activeTab]}
              onPress={() => setActiveTab('atoms')}
            >
              {activeTab === 'atoms' ? (
                <LinearGradient
                  colors={[currentColors.secondary, currentColors.pink]}
                  style={styles.activeTabGradient}
                >
                  <Ionicons name="document-text" size={18} color="#ffffff" />
                  <Text style={styles.activeTabText}>Extracted Atoms</Text>
                  {extractedAtoms.length > 0 && (
                    <View style={styles.atomsBadge}>
                      <Text style={styles.atomsBadgeText}>{extractedAtoms.length}</Text>
                    </View>
                  )}
                </LinearGradient>
              ) : (
                <View style={styles.inactiveTabContent}>
                  <Ionicons name="document-text-outline" size={18} color={currentColors.muted} />
                  <Text style={styles.inactiveTabText}>Extracted Atoms</Text>
                  {extractedAtoms.length > 0 && (
                    <View style={styles.atomsBadgeInactive}>
                      <Text style={styles.atomsBadgeTextInactive}>{extractedAtoms.length}</Text>
                    </View>
                  )}
                </View>
              )}
            </TouchableOpacity>
          </View>

          {/* Content Area */}
          <ScrollView
            style={[styles.content, { marginBottom: keyboardHeight > 0 ? keyboardHeight - 50 : 0 }]}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.contentContainer}
          >
            {activeTab === 'create' ? (
              <View style={styles.editorContainer}>
                {/* Formatting Toolbar Toggle */}
                <TouchableOpacity
                  style={styles.toolbarToggle}
                  onPress={toggleFormattingToolbar}
                >
                  <LinearGradient
                    colors={[currentColors.accent, currentColors.accentHover]}
                    style={styles.toolbarToggleGradient}
                  >
                    <Ionicons
                      name={showFormattingToolbar ? "chevron-up" : "text"}
                      size={16}
                      color={currentColors.primary}
                    />
                    <Text style={styles.toolbarToggleText}>
                      {showFormattingToolbar ? "Hide Formatting" : "Show Formatting"}
                    </Text>
                  </LinearGradient>
                </TouchableOpacity>

                {/* Collapsible Formatting Toolbar */}
                <Animated.View
                  style={[
                    styles.formattingToolbarContainer,
                    {
                      height: toolbarSlideAnim.interpolate({
                        inputRange: [0, 1],
                        outputRange: [0, 60],
                      }),
                      opacity: toolbarSlideAnim,
                      transform: [{
                        translateY: toolbarSlideAnim.interpolate({
                          inputRange: [0, 1],
                          outputRange: [-20, 0],
                        })
                      }]
                    }
                  ]}
                >
                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    style={styles.formattingToolbar}
                    contentContainerStyle={styles.formattingToolbarContent}
                  >
                    <TouchableOpacity style={styles.formatButton} onPress={() => handleFormatting('bold')}>
                      <View style={styles.formatButtonContainer}>
                        <Ionicons name="text" size={16} color={currentColors.primary} />
                      </View>
                    </TouchableOpacity>

                    <TouchableOpacity style={styles.formatButton} onPress={() => handleFormatting('italic')}>
                      <View style={styles.formatButtonContainer}>
                        <Text style={styles.formatButtonText}>I</Text>
                      </View>
                    </TouchableOpacity>

                    <TouchableOpacity style={styles.formatButton} onPress={() => handleFormatting('underline')}>
                      <View style={styles.formatButtonContainer}>
                        <Text style={styles.formatButtonText}>U</Text>
                      </View>
                    </TouchableOpacity>

                    <TouchableOpacity style={styles.formatButton} onPress={() => handleFormatting('h1')}>
                      <View style={styles.formatButtonContainer}>
                        <Text style={styles.formatButtonText}>H1</Text>
                      </View>
                    </TouchableOpacity>

                    <TouchableOpacity style={styles.formatButton} onPress={() => handleFormatting('h2')}>
                      <View style={styles.formatButtonContainer}>
                        <Text style={styles.formatButtonText}>H2</Text>
                      </View>
                    </TouchableOpacity>

                    <TouchableOpacity style={styles.formatButton} onPress={() => handleFormatting('list')}>
                      <View style={styles.formatButtonContainer}>
                        <Ionicons name="list" size={16} color={currentColors.primary} />
                      </View>
                    </TouchableOpacity>

                    <TouchableOpacity style={styles.formatButton} onPress={() => handleFormatting('link')}>
                      <View style={styles.formatButtonContainer}>
                        <Ionicons name="link" size={16} color={currentColors.primary} />
                      </View>
                    </TouchableOpacity>
                  </ScrollView>
                </Animated.View>

                {/* Text Editor */}
                <View style={styles.textEditorContainer}>
                  <TextInput
                    style={styles.textEditor}
                    placeholder="Start writing your notes here... ✨"
                    placeholderTextColor={currentColors.muted}
                    value={content}
                    onChangeText={setContent}
                    multiline
                    textAlignVertical="top"
                    autoCapitalize="sentences"
                  />

                  {/* Subtle Character Counter */}
                  <Text style={styles.characterCounter}>
                    {wordCount} words
                  </Text>
                </View>
              </View>
            ) : (
              <View style={styles.atomsContainer}>
                {extractedAtoms.length > 0 ? (
                  <>
                    {/* Enhanced Atoms Header */}
                    <View style={styles.atomsHeader}>
                      <LinearGradient
                        colors={[currentColors.primaryLight, currentColors.secondaryLight]}
                        style={styles.atomsHeaderGradient}
                      >
                        <View style={styles.atomsHeaderContent}>
                          <View style={styles.atomsCountContainer}>
                            <Ionicons name="flash" size={20} color={currentColors.primary} />
                            <Text style={styles.atomsCountText}>
                              {extractedAtoms.length} atoms extracted
                            </Text>
                          </View>

                          <TouchableOpacity
                            style={[
                              styles.saveAllButton,
                              (isSaving || isAllSaved) && styles.saveAllButtonDisabled
                            ]}
                            onPress={handleSaveAllAtoms}
                            disabled={isSaving || isAllSaved}
                          >
                            <LinearGradient
                              colors={isAllSaved ? [currentColors.success, currentColors.success] : [currentColors.secondary, currentColors.pink]}
                              style={styles.saveAllButtonGradient}
                            >
                              {isSaving ? (
                                <ActivityIndicator size="small" color="#ffffff" />
                              ) : (
                                <>
                                  <Ionicons
                                    name={isAllSaved ? "checkmark-done" : "cloud-upload"}
                                    size={16}
                                    color="#ffffff"
                                  />
                                  <Text style={styles.saveAllButtonText}>
                                    {isAllSaved ? "Saved All" : `Save All (${extractedAtoms.length})`}
                                  </Text>
                                </>
                              )}
                            </LinearGradient>
                          </TouchableOpacity>
                        </View>
                      </LinearGradient>
                    </View>

                    {/* Enhanced Atoms List */}
                    <ScrollView
                      style={styles.atomsList}
                      showsVerticalScrollIndicator={false}
                      contentContainerStyle={styles.atomsListContent}
                    >
                      {extractedAtoms.map((atom, index) => (
                        <Animated.View
                          key={atom.id}
                          style={[
                            styles.atomCardWrapper,
                            {
                              transform: [{
                                translateY: new Animated.Value(50 * index).interpolate({
                                  inputRange: [0, 50 * index],
                                  outputRange: [0, 0],
                                  extrapolate: 'clamp'
                                })
                              }]
                            }
                          ]}
                        >
                          <AtomCard
                            atom={atom}
                            onEdit={handleEditAtom}
                            onDelete={handleDeleteAtom}
                            isEditing={editingAtomId === atom.id}
                            onToggleEdit={() => handleToggleAtomEdit(atom.id)}
                          />
                        </Animated.View>
                      ))}
                    </ScrollView>
                  </>
                ) : (
                  <View style={styles.emptyAtoms}>
                    <LinearGradient
                      colors={[currentColors.accent, currentColors.accentHover]}
                      style={styles.emptyAtomsGradient}
                    >
                      <View style={styles.emptyAtomsIconContainer}>
                        <Ionicons name="document-text-outline" size={64} color={currentColors.primary} />
                        <View style={styles.sparkleContainer}>
                          <Ionicons name="sparkles" size={24} color={currentColors.secondary} style={styles.sparkle1} />
                          <Ionicons name="sparkles" size={16} color={currentColors.pink} style={styles.sparkle2} />
                        </View>
                      </View>
                      <Text style={styles.emptyAtomsTitle}>
                        Ready to extract atoms! ✨
                      </Text>
                      <Text style={styles.emptyAtomsSubtitle}>
                        Write your content above and tap the lightning bolt to extract knowledge atoms
                      </Text>
                    </LinearGradient>
                  </View>
                )}
              </View>
            )}
          </ScrollView>

          {/* Enhanced Atoms Modal */}
          <Modal
            visible={showAtomsModal}
            transparent
            animationType="slide"
            onRequestClose={() => setShowAtomsModal(false)}
          >
            <View style={styles.modalOverlay}>
              <Animated.View
                style={[
                  styles.modalContent,
                  {
                    transform: [{
                      translateY: slideAnim.interpolate({
                        inputRange: [0, 1],
                        outputRange: [screenHeight, 0],
                      })
                    }]
                  }
                ]}
              >
                <LinearGradient
                  colors={[currentColors.card, currentColors.backgroundSecondary]}
                  style={styles.modalGradient}
                >
                  {/* Enhanced Modal Header */}
                  <View style={styles.modalHeader}>
                    <LinearGradient
                      colors={[currentColors.primary, currentColors.secondary]}
                      style={styles.modalHeaderGradient}
                    >
                      <View style={styles.modalHeaderContent}>
                        <View style={styles.modalTitleContainer}>
                          <Ionicons name="flash" size={24} color="#ffffff" />
                          <Text style={styles.modalTitle}>Extracted Atoms</Text>
                        </View>
                        <TouchableOpacity
                          onPress={() => setShowAtomsModal(false)}
                          style={styles.modalCloseButton}
                        >
                          <View style={styles.modalCloseButtonContainer}>
                            <Ionicons name="close" size={20} color="#ffffff" />
                          </View>
                        </TouchableOpacity>
                      </View>
                    </LinearGradient>
                  </View>

                  {/* Enhanced Modal Body */}
                  <ScrollView
                    style={styles.modalBody}
                    showsVerticalScrollIndicator={false}
                    contentContainerStyle={styles.modalBodyContent}
                  >
                    {extractedAtoms.map((atom, index) => (
                      <Animated.View
                        key={atom.id}
                        style={[
                          styles.modalAtomWrapper,
                          {
                            opacity: fadeAnim,
                            transform: [{
                              translateX: slideAnim.interpolate({
                                inputRange: [0, 1],
                                outputRange: [50, 0],
                              })
                            }]
                          }
                        ]}
                      >
                        <AtomCard atom={atom} />
                      </Animated.View>
                    ))}
                  </ScrollView>

                  {/* Enhanced Modal Footer */}
                  <View style={styles.modalFooter}>
                    <TouchableOpacity
                      style={[
                        styles.modalSaveButton,
                        (isSaving || isAllSaved) && styles.modalSaveButtonDisabled
                      ]}
                      onPress={handleSaveAllAtoms}
                      disabled={isSaving || isAllSaved}
                    >
                      <LinearGradient
                        colors={isAllSaved ? [currentColors.success, currentColors.success] : [currentColors.primary, currentColors.secondary]}
                        style={styles.modalSaveButtonGradient}
                      >
                        {isSaving ? (
                          <ActivityIndicator size="small" color="#ffffff" />
                        ) : (
                          <>
                            <Ionicons
                              name={isAllSaved ? "checkmark-done" : "cloud-upload"}
                              size={20}
                              color="#ffffff"
                            />
                            <Text style={styles.modalSaveButtonText}>
                              {isSaving ? "Saving..." : isAllSaved ? "All Saved!" : "Save All Atoms"}
                            </Text>
                          </>
                        )}
                      </LinearGradient>
                    </TouchableOpacity>
                  </View>
                </LinearGradient>
              </Animated.View>
            </View>
          </Modal>
        </KeyboardAvoidingView>
      </LinearGradient>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: currentColors.background,
  },
  gradientBackground: {
    flex: 1,
  },
  container: {
    flex: 1,
  },
  headerGradient: {
    paddingTop: Platform.OS === 'ios' ? 0 : 5,
    ...Shadows.sm,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  backButton: {
    width: 36,
    height: 36,
    justifyContent: 'center',
    alignItems: 'center',
  },
  backButtonContainer: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: currentColors.accent,
    justifyContent: 'center',
    alignItems: 'center',
    ...Shadows.sm,
  },
  titleContainer: {
    flex: 1,
    marginHorizontal: 12,
  },
  titleTouchable: {
    flex: 1,
  },
  titlePlaceholder: {
    fontSize: 16,
    fontWeight: '600',
    color: currentColors.foreground,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
    backgroundColor: currentColors.accent + '60',
    borderWidth: 1,
    borderColor: currentColors.border,
  },
  titleInput: {
    fontSize: 16,
    fontWeight: '600',
    color: currentColors.foreground,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
    backgroundColor: currentColors.accent,
    borderWidth: 1,
    borderColor: currentColors.primary,
  },
  titleText: {
    fontSize: 16,
    fontWeight: '600',
    color: currentColors.foreground,
  },
  extractButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    overflow: 'hidden',
    ...Shadows.sm,
  },
  extractButtonDisabled: {
    opacity: 0.5,
  },
  extractButtonGradient: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  // Compact Tab Navigation Styles
  tabContainer: {
    flexDirection: 'row',
    marginHorizontal: 16,
    marginVertical: 12,
    backgroundColor: currentColors.accent,
    borderRadius: 12,
    padding: 3,
    ...Shadows.sm,
  },
  tab: {
    flex: 1,
    borderRadius: 9,
    overflow: 'hidden',
  },
  activeTab: {
    ...Shadows.sm,
  },
  activeTabGradient: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
    paddingHorizontal: 12,
    gap: 6,
  },
  activeTabText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#ffffff',
  },
  inactiveTabContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
    paddingHorizontal: 12,
    gap: 6,
  },
  inactiveTabText: {
    fontSize: 13,
    fontWeight: '600',
    color: currentColors.muted,
  },
  atomsBadge: {
    backgroundColor: '#ffffff',
    borderRadius: 8,
    paddingHorizontal: 5,
    paddingVertical: 1,
    marginLeft: 3,
  },
  atomsBadgeText: {
    fontSize: 10,
    fontWeight: '700',
    color: currentColors.primary,
  },
  atomsBadgeInactive: {
    backgroundColor: currentColors.primary,
    borderRadius: 8,
    paddingHorizontal: 5,
    paddingVertical: 1,
    marginLeft: 3,
  },
  atomsBadgeTextInactive: {
    fontSize: 10,
    fontWeight: '700',
    color: '#ffffff',
  },

  // Content Styles
  content: {
    flex: 1,
  },
  contentContainer: {
    paddingBottom: 50,
  },
  // Editor Styles
  editorContainer: {
    marginHorizontal: 16,
    flex: 1,
  },
  toolbarToggle: {
    marginBottom: 8,
    borderRadius: 8,
    overflow: 'hidden',
    alignSelf: 'flex-start',
  },
  toolbarToggleGradient: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 6,
    gap: 4,
  },
  toolbarToggleText: {
    fontSize: 12,
    fontWeight: '600',
    color: currentColors.primary,
  },
  formattingToolbarContainer: {
    marginBottom: 12,
    borderRadius: 12,
    backgroundColor: currentColors.card,
    overflow: 'hidden',
    ...Shadows.sm,
  },
  formattingToolbar: {
    paddingVertical: 8,
  },
  formattingToolbarContent: {
    paddingHorizontal: 12,
    gap: 8,
  },
  formatButton: {
    borderRadius: 8,
    overflow: 'hidden',
  },
  formatButtonContainer: {
    paddingHorizontal: 10,
    paddingVertical: 8,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: currentColors.accent,
    minWidth: 36,
  },
  formatButtonText: {
    fontSize: 12,
    fontWeight: '700',
    color: currentColors.primary,
  },
  textEditorContainer: {
    flex: 1,
    position: 'relative',
  },
  textEditor: {
    minHeight: screenHeight * 0.5,
    fontSize: 16,
    lineHeight: 24,
    padding: 16,
    borderRadius: 16,
    backgroundColor: currentColors.card,
    color: currentColors.foreground,
    textAlignVertical: 'top',
    ...Shadows.sm,
  },
  characterCounter: {
    position: 'absolute',
    bottom: 12,
    right: 12,
    fontSize: 11,
    fontWeight: '500',
    color: currentColors.muted,
    opacity: 0.7,
  },
  // Atoms Container Styles
  atomsContainer: {
    marginHorizontal: 16,
    flex: 1,
  },
  atomsHeader: {
    marginBottom: 16,
    borderRadius: 12,
    overflow: 'hidden',
    ...Shadows.sm,
  },
  atomsHeaderGradient: {
    padding: 12,
  },
  atomsHeaderContent: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  atomsCountContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flex: 1,
  },
  atomsCountText: {
    fontSize: 14,
    fontWeight: '600',
    color: currentColors.primary,
  },
  saveAllButton: {
    borderRadius: 10,
    overflow: 'hidden',
    ...Shadows.sm,
  },
  saveAllButtonDisabled: {
    opacity: 0.6,
  },
  saveAllButtonGradient: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 8,
    gap: 6,
  },
  saveAllButtonText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#ffffff',
  },
  atomsList: {
    flex: 1,
  },
  atomsListContent: {
    paddingBottom: 16,
  },
  atomCardWrapper: {
    marginBottom: 10,
  },
  // Empty Atoms Styles
  emptyAtoms: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 40,
    paddingHorizontal: 16,
  },
  emptyAtomsGradient: {
    borderRadius: 16,
    padding: 24,
    alignItems: 'center',
    width: '100%',
    ...Shadows.sm,
  },
  emptyAtomsIconContainer: {
    position: 'relative',
    marginBottom: 16,
  },
  sparkleContainer: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  sparkle1: {
    position: 'absolute',
    top: -6,
    right: -6,
  },
  sparkle2: {
    position: 'absolute',
    bottom: -3,
    left: -3,
  },
  emptyAtomsTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: currentColors.foreground,
    textAlign: 'center',
    marginBottom: 8,
  },
  emptyAtomsSubtitle: {
    fontSize: 14,
    color: currentColors.muted,
    textAlign: 'center',
    lineHeight: 20,
  },
  // Modal Styles
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.6)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    height: screenHeight * 0.7,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    overflow: 'hidden',
    ...Shadows.lg,
  },
  modalGradient: {
    flex: 1,
  },
  modalHeader: {
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    overflow: 'hidden',
    ...Shadows.sm,
  },
  modalHeaderGradient: {
    paddingTop: 16,
    paddingBottom: 12,
  },
  modalHeaderContent: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
  },
  modalTitleContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#ffffff',
  },
  modalCloseButton: {
    width: 32,
    height: 32,
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalCloseButtonContainer: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.2)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalBody: {
    flex: 1,
    paddingHorizontal: 16,
    paddingTop: 16,
  },
  modalBodyContent: {
    paddingBottom: 16,
  },
  modalAtomWrapper: {
    marginBottom: 10,
  },
  modalFooter: {
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderTopWidth: 1,
    borderTopColor: currentColors.border,
  },
  modalSaveButton: {
    borderRadius: 12,
    overflow: 'hidden',
    ...Shadows.sm,
  },
  modalSaveButtonDisabled: {
    opacity: 0.6,
  },
  modalSaveButtonGradient: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    paddingHorizontal: 20,
    gap: 8,
  },
  modalSaveButtonText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#ffffff',
  },
});

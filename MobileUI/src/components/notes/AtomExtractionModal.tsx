import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Modal,
  SafeAreaView,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useThemeColor } from '@/src/hooks';
import { UIAtom } from '@/src/services/api/atomService';
import { EnhancedAtomCard } from './EnhancedAtomCard';
import { useToastContext } from '@/src/contexts/ToastContext';

interface AtomExtractionModalProps {
  visible: boolean;
  onClose: () => void;
  extractedAtoms: UIAtom[];
  isExtracting: boolean;
  isSaving: boolean;
  isAllSaved: boolean;
  onEditAtom: (atomId: string, updatedAtom: { title: string; content: string; tags: string[] }) => void;
  onDeleteAtom: (atomId: string) => void;
  onSaveAllAtoms: () => void;
  onCreateLink?: (atomId: string) => void;
  onAddToCollection?: (atomId: string) => void;
}

export function AtomExtractionModal({
  visible,
  onClose,
  extractedAtoms,
  isExtracting,
  isSaving,
  isAllSaved,
  onEditAtom,
  onDeleteAtom,
  onSaveAllAtoms,
  onCreateLink,
  onAddToCollection,
}: AtomExtractionModalProps) {
  const [activeTab, setActiveTab] = useState('atoms');
  const [editingAtomId, setEditingAtomId] = useState<string | null>(null);

  // Toast functions
  const { error: showError } = useToastContext();

  // Theme colors
  const backgroundColor = useThemeColor({}, 'background');
  const cardColor = useThemeColor({}, 'card');
  const textColor = useThemeColor({}, 'text');
  const mutedColor = useThemeColor({}, 'tabIconDefault');
  const primaryColor = useThemeColor({}, 'tint');
  const borderColor = useThemeColor({ light: '#E5E5E7', dark: '#38383A' }, 'border');

  const handleEditAtom = (atomId: string, updatedAtom: { title: string; content: string; tags: string[] }) => {
    onEditAtom(atomId, updatedAtom);
    setEditingAtomId(null);
  };

  const handleToggleEdit = (atomId: string) => {
    setEditingAtomId(editingAtomId === atomId ? null : atomId);
  };

  const handleSaveAll = () => {
    if (extractedAtoms.length === 0) {
      showError('There are no atoms to save.');
      return;
    }
    onSaveAllAtoms();
  };

  const renderTabButton = (tabId: string, title: string, icon: string, count?: number) => (
    <TouchableOpacity
      style={[
        styles.tabButton,
        { borderColor },
        activeTab === tabId && { backgroundColor: primaryColor + '20', borderBottomColor: primaryColor }
      ]}
      onPress={() => setActiveTab(tabId)}
    >
      <View style={styles.tabContent}>
        <Ionicons 
          name={icon as any} 
          size={16} 
          color={activeTab === tabId ? primaryColor : mutedColor} 
        />
        <Text style={[
          styles.tabText,
          { color: activeTab === tabId ? primaryColor : mutedColor }
        ]}>
          {title}
        </Text>
        {count !== undefined && (
          <View style={[styles.tabBadge, { backgroundColor: primaryColor }]}>
            <Text style={styles.tabBadgeText}>{count}</Text>
          </View>
        )}
      </View>
    </TouchableOpacity>
  );

  const renderAtomsTab = () => (
    <View style={styles.tabContent}>
      {/* Header with count and save button */}
      <View style={styles.tabHeader}>
        <Text style={[styles.tabHeaderText, { color: mutedColor }]}>
          {extractedAtoms.length} atoms extracted
        </Text>
        
        {extractedAtoms.length > 0 && (
          <TouchableOpacity
            style={[
              styles.saveAllButton,
              { backgroundColor: isAllSaved ? '#10b981' : primaryColor },
              (isSaving || isAllSaved) && styles.saveAllButtonDisabled
            ]}
            onPress={handleSaveAll}
            disabled={isSaving || isAllSaved}
          >
            {isSaving ? (
              <>
                <View style={styles.loadingSpinner} />
                <Text style={styles.saveAllButtonText}>Saving...</Text>
              </>
            ) : isAllSaved ? (
              <>
                <Ionicons name="checkmark" size={14} color="white" />
                <Text style={styles.saveAllButtonText}>Saved All</Text>
              </>
            ) : (
              <>
                <Ionicons name="save" size={14} color="white" />
                <Text style={styles.saveAllButtonText}>Save All ({extractedAtoms.length})</Text>
              </>
            )}
          </TouchableOpacity>
        )}
      </View>

      {/* Atoms List */}
      <ScrollView 
        style={styles.atomsList}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.atomsListContent}
      >
        {extractedAtoms.length > 0 ? (
          extractedAtoms.map((atom) => (
            <EnhancedAtomCard
              key={atom.id}
              atom={atom}
              onEdit={handleEditAtom}
              onDelete={onDeleteAtom}
              onCreateLink={onCreateLink}
              onAddToCollection={onAddToCollection}
              isEditing={editingAtomId === atom.id}
              onToggleEdit={() => handleToggleEdit(atom.id)}
            />
          ))
        ) : (
          <View style={styles.emptyState}>
            <Ionicons name="document-text" size={48} color={mutedColor} />
            <Text style={[styles.emptyStateTitle, { color: textColor }]}>
              No atoms extracted yet
            </Text>
            <Text style={[styles.emptyStateSubtitle, { color: mutedColor }]}>
              Write some content and extract atoms to see them here
            </Text>
          </View>
        )}
      </ScrollView>
    </View>
  );

  const renderSuggestionsTab = () => (
    <View style={styles.tabContent}>
      <View style={styles.emptyState}>
        <Ionicons name="star" size={48} color={mutedColor} />
        <Text style={[styles.emptyStateTitle, { color: textColor }]}>
          AI Suggestions
        </Text>
        <Text style={[styles.emptyStateSubtitle, { color: mutedColor }]}>
          Coming soon! AI will suggest improvements and connections for your atoms.
        </Text>
      </View>
    </View>
  );

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={onClose}
    >
      <SafeAreaView style={[styles.container, { backgroundColor }]}>
        {/* Header */}
        <View style={[styles.header, { borderBottomColor: borderColor }]}>
          <View style={styles.headerLeft}>
            <Text style={[styles.headerTitle, { color: textColor }]}>
              Extracted Atoms
            </Text>
          </View>
          <TouchableOpacity onPress={onClose} style={styles.closeButton}>
            <Ionicons name="close" size={24} color={textColor} />
          </TouchableOpacity>
        </View>

        {/* Tab Navigation */}
        <View style={[styles.tabNavigation, { borderBottomColor: borderColor }]}>
          {renderTabButton('atoms', 'Atoms', 'document-text', extractedAtoms.length)}
          {renderTabButton('suggestions', 'AI Suggestions', 'star')}
        </View>

        {/* Content */}
        <View style={styles.content}>
          {activeTab === 'atoms' && renderAtomsTab()}
          {activeTab === 'suggestions' && renderSuggestionsTab()}
        </View>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
  },
  headerLeft: {
    flex: 1,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '600',
  },
  closeButton: {
    padding: 4,
  },
  tabNavigation: {
    flexDirection: 'row',
    borderBottomWidth: 1,
  },
  tabButton: {
    flex: 1,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
  },
  tabContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  tabText: {
    fontSize: 14,
    fontWeight: '500',
  },
  tabBadge: {
    borderRadius: 10,
    paddingHorizontal: 6,
    paddingVertical: 2,
    minWidth: 20,
    alignItems: 'center',
  },
  tabBadgeText: {
    color: 'white',
    fontSize: 10,
    fontWeight: '600',
  },
  content: {
    flex: 1,
  },
  tabHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  tabHeaderText: {
    fontSize: 14,
  },
  saveAllButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
    gap: 6,
  },
  saveAllButtonDisabled: {
    opacity: 0.6,
  },
  saveAllButtonText: {
    color: 'white',
    fontSize: 12,
    fontWeight: '600',
  },
  loadingSpinner: {
    width: 12,
    height: 12,
    borderWidth: 2,
    borderColor: 'white',
    borderTopColor: 'transparent',
    borderRadius: 6,
  },
  atomsList: {
    flex: 1,
  },
  atomsListContent: {
    padding: 16,
  },
  emptyState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 32,
  },
  emptyStateTitle: {
    fontSize: 18,
    fontWeight: '600',
    marginTop: 16,
    marginBottom: 8,
    textAlign: 'center',
  },
  emptyStateSubtitle: {
    fontSize: 14,
    textAlign: 'center',
    lineHeight: 20,
  },
});
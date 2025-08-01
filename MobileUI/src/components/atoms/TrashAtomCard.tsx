import React from 'react';
import {
  StyleSheet,
  View,
  Text,
  TouchableOpacity,
  Alert,
  ScrollView,
  Modal,
  ActivityIndicator,
} from 'react-native';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';

// Components
import { ThemedView, ThemedText } from '@/src/components/shared/common';

// Hooks
import { useThemeColor } from '@/src/hooks';
import { useToastContext } from '@/src/contexts/ToastContext';

// Types
import { UIAtom } from '@/src/services/api/atomService';
import { currentColors } from '@/src/constants';

interface TrashAtomCardProps {
  atom: UIAtom;
  isSelected: boolean;
  isSelectMode: boolean;
  onSelect: () => void;
  onRestore: () => Promise<boolean>;
  onPermanentDelete: () => Promise<boolean>;
}

export function TrashAtomCard({
  atom,
  isSelected,
  isSelectMode,
  onSelect,
  onRestore,
  onPermanentDelete,
}: TrashAtomCardProps) {
  const router = useRouter();
  const { success: showToastSuccess, error: showToastError } = useToastContext();
  
  // Debug logging for atom properties
  const displayLevel = atom.level !== undefined ? atom.level : (atom.reviewLevel !== undefined ? atom.reviewLevel : 1);
  console.log(`[TRASH ATOM] Atom ${atom.atomId}:`, {
    title: atom.title,
    level: atom.level,
    reviewLevel: atom.reviewLevel,
    displayLevel: displayLevel,
    hasLevel: 'level' in atom,
    hasReviewLevel: 'reviewLevel' in atom,
    atomKeys: Object.keys(atom)
  });
  
  // Theme colors
  const backgroundColor = useThemeColor({}, 'background');
  const borderColor = useThemeColor({}, 'border');
  const textColor = useThemeColor({}, 'text');
  const mutedColor = useThemeColor({}, 'tabIconDefault');
  const primaryColor = '#7c3aed';
  const dangerColor = '#dc2626';
  const successColor = '#16a34a';

  const [pressedBtn, setPressedBtn] = React.useState<'restore' | 'delete' | null>(null);
  const [showRestoreModal, setShowRestoreModal] = React.useState(false);
  const [showDeleteModal, setShowDeleteModal] = React.useState(false);
  const [loading, setLoading] = React.useState(false);

  // Format deletion date
  const formatDeletedDate = (deletedAt?: string) => {
    if (!deletedAt) return 'Unknown';
    
    const date = new Date(deletedAt);
    const now = new Date();
    const diffInDays = Math.floor((now.getTime() - date.getTime()) / (1000 * 60 * 60 * 24));
    
    if (diffInDays === 0) return 'Today';
    if (diffInDays === 1) return 'Yesterday';
    if (diffInDays < 7) return `${diffInDays} days ago`;
    
    return date.toLocaleDateString();
  };

  // Get difficulty color based on score
  const getDifficultyColor = (score: number) => {
    if (score <= 0.3) return '#16a34a'; // Easy - Green
    if (score <= 0.7) return '#eab308'; // Medium - Yellow  
    return '#dc2626'; // Hard - Red
  };

  // Get importance color based on score
  const getImportanceColor = (score: number) => {
    if (score <= 0.3) return '#6b7280'; // Low - Gray
    if (score <= 0.7) return '#f59e0b'; // Medium - Orange
    return '#dc2626'; // High - Red
  };

  // Modal confirm component
  const ConfirmModal = ({
    visible,
    title,
    description,
    confirmText,
    cancelText = 'Cancel',
    iconName,
    iconColor,
    onConfirm,
    onCancel,
    isLoading
  }: {
    visible: boolean;
    title: string;
    description: string;
    confirmText: string;
    cancelText?: string;
    iconName: string;
    iconColor: string;
    onConfirm: () => void;
    onCancel: () => void;
    isLoading?: boolean;
  }) => (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onCancel}
    >
      <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.25)', justifyContent: 'center', alignItems: 'center' }}>
        <View style={{ backgroundColor: '#fff', borderRadius: 18, padding: 24, width: 320, maxWidth: '90%', alignItems: 'center' }}>
          <Ionicons name={iconName as any} size={36} color={iconColor} style={{ marginBottom: 12 }} />
          <Text style={{ fontWeight: 'bold', fontSize: 18, marginBottom: 8 }}>{title}</Text>
          <Text style={{ color: '#444', textAlign: 'center', marginBottom: 18 }}>{description}</Text>
          <View style={{ flexDirection: 'row', marginTop: 8 }}>
            <TouchableOpacity
              style={{ flex: 1, padding: 12, borderRadius: 8, backgroundColor: '#f3f4f6', marginRight: 8, alignItems: 'center' }}
              onPress={onCancel}
              disabled={isLoading}
            >
              <Text style={{ color: '#444', fontWeight: '500' }}>{cancelText}</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={{ flex: 1, padding: 12, borderRadius: 8, backgroundColor: iconColor, alignItems: 'center', flexDirection: 'row', justifyContent: 'center' }}
              onPress={onConfirm}
              disabled={isLoading}
            >
              {isLoading ? <ActivityIndicator color="#fff" size="small" /> : <Ionicons name={iconName as any} size={18} color="#fff" style={{ marginRight: 6 }} />}
              <Text style={{ color: '#fff', fontWeight: 'bold' }}>{confirmText}</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );

  // Sử dụng modal confirm thay cho Alert
  const handleRestore = () => setShowRestoreModal(true);
  const handlePermanentDelete = () => setShowDeleteModal(true);

  // Xử lý xác nhận
  const handleConfirmRestore = async () => {
    setLoading(true);
    try {
      const result = await onRestore();
      setShowRestoreModal(false);
      if (result) {
        showToastSuccess('Atom restored successfully!');
      } else {
        showToastError('Failed to restore atom!');
      }
    } finally {
      setLoading(false);
    }
  };
  const handleConfirmDelete = async () => {
    setLoading(true);
    try {
      const result = await onPermanentDelete();
      setShowDeleteModal(false);
      if (result) {
        showToastSuccess('Atom permanently deleted!');
      } else {
        showToastError('Failed to permanently delete atom!');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <TouchableOpacity
        style={[
          styles.container,
          { backgroundColor: currentColors.card, borderColor: isSelected ? currentColors.primary : borderColor, borderWidth: isSelected ? 2 : StyleSheet.hairlineWidth },
          isSelected && { opacity: 0.7 },
        ]}
        onPress={isSelectMode ? onSelect : undefined}
        activeOpacity={isSelectMode ? 0.7 : 1}
      >
        {/* Header: title + action */}
        <View style={styles.headerRow}>
          <Text style={[styles.title, { color: textColor, flex: 1 }]} numberOfLines={2}>{atom.title}</Text>
          <View style={styles.headerActionsOnly}>
            <TouchableOpacity
              style={[styles.actionButton, { backgroundColor: `${currentColors.muted}10`, borderWidth: 1, borderColor: currentColors.border, borderRadius: 18 }, pressedBtn === 'restore' && { transform: [{ scale: 0.92 }] }]}
              activeOpacity={0.7}
              onPressIn={() => setPressedBtn('restore')}
              onPressOut={() => setPressedBtn(null)}
              onPress={handleRestore}
            >
              <Ionicons name="refresh" size={16} color={currentColors.primary} />
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.actionButton, { backgroundColor: `${currentColors.muted}10`, borderWidth: 1, borderColor: currentColors.border, borderRadius: 18, marginLeft: 8 }, pressedBtn === 'delete' && { transform: [{ scale: 0.92 }] }]}
              activeOpacity={0.7}
              onPressIn={() => setPressedBtn('delete')}
              onPressOut={() => setPressedBtn(null)}
              onPress={handlePermanentDelete}
            >
              <Ionicons name="trash" size={16} color={currentColors.error} />
            </TouchableOpacity>
          </View>
        </View>
        {/* Content */}
        <Text style={[styles.description, { color: mutedColor }]} numberOfLines={3}>{atom.content}</Text>
        {/* Deleted date */}
        <View style={styles.deletedDateRow}>
          <Ionicons name="trash-outline" size={13} color={dangerColor} style={{ opacity: 0.7, marginRight: 4 }} />
          <Text style={[styles.deletedDateText, { color: dangerColor }]}>Deleted: {formatDeletedDate(atom.deletedAt)}</Text>
        </View>
        {/* Divider */}
        <View style={styles.divider} />
        {/* Word count */}
        <View style={styles.statsFooterRow}>
          <View style={styles.statItemRow}>
            <Ionicons name="document-text-outline" size={14} color={textColor} style={{ opacity: 0.6, marginRight: 4 }} />
            <Text style={[styles.statTextRow, { color: textColor, opacity: 0.6 }]}>
              {typeof atom.content === 'string' ? atom.content.trim().split(/\s+/).filter(Boolean).length : 0} words
            </Text>
          </View>
          <View style={styles.statItemRow}>
            <Text style={[styles.statTextRow, { color: textColor, opacity: 0.6 }]}>
              Level {displayLevel}
            </Text>
          </View>
        </View>
        {/* Source Note */}
        {atom.noteId && atom.noteTitle && atom.noteTitle !== 'No Source Note' ? (
          <TouchableOpacity style={styles.sourceNoteButton} onPress={() => router.push(`/notes/${atom.noteId}`)}>
            <Ionicons name="document-text" size={14} color={currentColors.primary} />
            <Text style={[styles.sourceNoteText, { color: currentColors.primary }]}>{atom.noteTitle}</Text>
          </TouchableOpacity>
        ) : null}
      </TouchableOpacity>
      {/* Modal confirm restore */}
      <ConfirmModal
        visible={showRestoreModal}
        title="Restore Atom"
        description={`Are you sure you want to restore "${atom.title}"?`}
        confirmText="Restore"
        iconName="refresh"
        iconColor={primaryColor}
        onConfirm={handleConfirmRestore}
        onCancel={() => setShowRestoreModal(false)}
        isLoading={loading}
      />
      {/* Modal confirm delete */}
      <ConfirmModal
        visible={showDeleteModal}
        title="Permanently Delete"
        description={`Are you sure you want to permanently delete "${atom.title}"? This action cannot be undone.`}
        confirmText="Delete Forever"
        iconName="trash"
        iconColor={dangerColor}
        onConfirm={handleConfirmDelete}
        onCancel={() => setShowDeleteModal(false)}
        isLoading={loading}
      />
    </>
  );
}

const styles = StyleSheet.create({
  container: {
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 3.84,
    elevation: 5,
  },
  headerActionsOnly: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    marginBottom: 12,
    gap: 8,
  },
  actionButton: {
    padding: 6,
    borderRadius: 6,
    backgroundColor: 'rgba(0,0,0,0.05)',
  },
  title: {
    fontSize: 16,
    fontWeight: 'bold',
    marginBottom: 8,
    lineHeight: 22,
  },
  description: {
    fontSize: 14,
    lineHeight: 20,
    marginBottom: 4,
  },
  sourceNoteButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 8,
    paddingVertical: 4,
  },
  sourceNoteText: {
    fontSize: 12,
    fontWeight: '500',
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  deletedDateRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 4,
    marginBottom: 0,
    opacity: 0.7,
  },
  deletedDateText: {
    fontSize: 12,
    marginLeft: 2,
  },
  divider: {
    height: 1.5,
    backgroundColor: currentColors.border,
    opacity: 0.5,
    marginTop: 10,
    marginBottom: 0,
  },
  statsFooterRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 10,
    opacity: 0.6,
  },
  statItemRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  statTextRow: {
    fontSize: 12,
    marginLeft: 2,
  },
});
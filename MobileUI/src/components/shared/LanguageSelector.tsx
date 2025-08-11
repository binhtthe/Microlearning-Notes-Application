// components/shared/LanguageSelector.tsx

import React, { useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Modal, FlatList } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from '../../hooks/useTranslation';
import { languages } from '../../locales';
import type { Language, LanguageInfo } from '../../types/language';

interface LanguageSelectorProps {
  style?: any;
  showLabel?: boolean;
  variant?: 'dropdown' | 'inline' | 'modal';
  // Props for manual mode
  value?: Language;
  onChange?: (language: Language) => void;
  preventAutoChange?: boolean;
  // New disabled prop
  disabled?: boolean;
}

const LanguageSelector: React.FC<LanguageSelectorProps> = ({
  style,
  showLabel = true,
  variant = 'modal',
  value,
  onChange,
  preventAutoChange = false,
  disabled = false
}) => {
  const { t, language, setLanguage } = useTranslation();
  const [modalVisible, setModalVisible] = useState(false);

  // Use value prop if available, otherwise use language from context
  const currentLanguage = value || language;
  const currentLanguageInfo = languages.find(lang => lang.code === currentLanguage);

  const handleLanguageChange = (selectedLanguage: Language) => {
    if (disabled) return; // Prevent changes when disabled

    if (preventAutoChange && onChange) {
      // Manual mode: only call callback, don't auto change
      onChange(selectedLanguage);
    } else {
      // Auto mode: change language directly (old behavior)
      setLanguage(selectedLanguage);
    }

    setModalVisible(false);
  };

  const renderLanguageItem = ({ item }: { item: LanguageInfo }) => (
    <TouchableOpacity
      style={[
        styles.languageItem,
        item.code === currentLanguage && styles.selectedLanguageItem
      ]}
      onPress={() => handleLanguageChange(item.code)}
      disabled={disabled}
    >
      <Text style={styles.flag}>{item.flag}</Text>
      <View style={styles.languageTextContainer}>
        <Text style={[
          styles.languageName,
          item.code === currentLanguage && styles.selectedLanguageText,
          disabled && styles.disabledText
        ]}>
          {item.nativeName}
        </Text>
        <Text style={[
          styles.languageSubtext,
          disabled && styles.disabledText
        ]}>
          {item.name}
        </Text>
      </View>
      {item.code === currentLanguage && (
        <Ionicons name="checkmark" size={20} color="#007AFF" />
      )}
    </TouchableOpacity>
  );

  if (variant === 'inline') {
    return (
      <TouchableOpacity
        style={[styles.inlineContainer, style, disabled && styles.disabled]}
        onPress={() => setModalVisible(true)}
        disabled={disabled}
      >
        <Text style={styles.flag}>{currentLanguageInfo?.flag}</Text>
        <Text style={[styles.inlineText, disabled && styles.disabledText]}>
          {currentLanguageInfo?.nativeName}
        </Text>
        <Ionicons
          name="chevron-down"
          size={16}
          color={disabled ? "#999" : "#666"}
        />
      </TouchableOpacity>
    );
  }

  return (
    <View style={[styles.container, style]}>
      {showLabel && (
        <Text style={[styles.label, disabled && styles.disabledText]}>
          {t('language.display')}
        </Text>
      )}

      <TouchableOpacity
        style={[styles.selector, disabled && styles.disabled]}
        onPress={() => setModalVisible(true)}
        disabled={disabled}
      >
        <Text style={styles.flag}>{currentLanguageInfo?.flag}</Text>
        <View style={styles.languageTextContainer}>
          <Text style={[styles.selectedLanguage, disabled && styles.disabledText]}>
            {currentLanguageInfo?.nativeName}
          </Text>
          <Text style={[styles.selectedLanguageSubtext, disabled && styles.disabledText]}>
            {currentLanguageInfo?.name}
          </Text>
        </View>
        <Ionicons
          name="chevron-down"
          size={20}
          color={disabled ? "#999" : "#666"}
        />
      </TouchableOpacity>

      <Modal
        animationType="slide"
        transparent={true}
        visible={modalVisible}
        onRequestClose={() => setModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>{t('language.settings')}</Text>
              <TouchableOpacity
                style={styles.closeButton}
                onPress={() => setModalVisible(false)}
              >
                <Ionicons name="close" size={24} color="#666" />
              </TouchableOpacity>
            </View>

            <FlatList
              data={languages}
              renderItem={renderLanguageItem}
              keyExtractor={(item) => item.code}
              style={styles.languageList}
            />
          </View>
        </View>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    marginVertical: 8,
  },
  label: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
    marginBottom: 8,
  },
  selector: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f8f9fa',
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
    borderColor: '#e9ecef',
  },
  flag: {
    fontSize: 24,
    marginRight: 12,
  },
  languageTextContainer: {
    flex: 1,
  },
  selectedLanguage: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
  },
  selectedLanguageSubtext: {
    fontSize: 14,
    color: '#666',
    marginTop: 2,
  },
  inlineContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 8,
    backgroundColor: '#f8f9fa',
    borderRadius: 8,
  },
  inlineText: {
    fontSize: 14,
    color: '#333',
    marginLeft: 8,
    marginRight: 4,
  },
  disabled: {
    opacity: 0.5,
  },
  disabledText: {
    color: '#999',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: 'white',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    maxHeight: '70%',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#e9ecef',
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#333',
  },
  closeButton: {
    padding: 4,
  },
  languageList: {
    paddingHorizontal: 20,
  },
  languageItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#f1f3f4',
  },
  selectedLanguageItem: {
    backgroundColor: '#f0f8ff',
  },
  languageName: {
    fontSize: 16,
    fontWeight: '500',
    color: '#333',
  },
  languageSubtext: {
    fontSize: 14,
    color: '#666',
    marginTop: 2,
  },
  selectedLanguageText: {
    color: '#007AFF',
    fontWeight: '600',
  },
});

export default LanguageSelector;
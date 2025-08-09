import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TouchableOpacity,
  TextInput,
  ScrollView,
  Dimensions,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { currentColors, Shadows, BorderRadius } from '@/src/constants';
import { ReportPopupProps, ReportFormData, REPORT_REASONS, SubmitReportRequest } from '@/src/types/report';

export default function ReportPopup({
  isOpen,
  onClose,
  onSubmit,
  isSubmitting,
  atomId,
  atomTitle,
  sessionId,
  questionId,
  currentLevel,
  questionText,
  userAnswer,
  feedback
}: ReportPopupProps) {
  const [formData, setFormData] = useState<ReportFormData>({
    title: '',
    description: '',
    reason: null
  });

  const [showReasonDropdown, setShowReasonDropdown] = useState(false);
  const [errors, setErrors] = useState<{[key: string]: string}>({});

  // Reset form when popup opens/closes
  useEffect(() => {
    if (isOpen) {
      setFormData({
        title: '',
        description: '',
        reason: null
      });
      setErrors({});
      setShowReasonDropdown(false);
    }
  }, [isOpen]);

  const validateForm = (): boolean => {
    const validationErrors: Record<string, string> = {};

    if (!formData.title.trim()) {
      validationErrors.title = 'Title is required';
    } else if (formData.title.length < 5) {
      validationErrors.title = 'Title must be at least 5 characters';
    } else if (formData.title.length > 200) {
      validationErrors.title = 'Title must be less than 200 characters';
    }

    if (!formData.description.trim()) {
      validationErrors.description = 'Description is required';
    } else if (formData.description.length < 10) {
      validationErrors.description = 'Description must be at least 10 characters';
    } else if (formData.description.length > 2000) {
      validationErrors.description = 'Description must be less than 2000 characters';
    }

    if (!formData.reason) {
      validationErrors.reason = 'Please select a reason for your report';
    }

    setErrors(validationErrors);
    return Object.keys(validationErrors).length === 0;
  };

  const handleSubmit = async () => {
    if (!validateForm()) {
      return;
    }

    const reportRequest: SubmitReportRequest = {
      userId: '', // Will be automatically filled by reportService
      title: formData.title.trim(),
      description: formData.description.trim(),
      reason: formData.reason!,
      entityType: questionId ? 'Question' : 'Session',
      entityId: questionId || sessionId || '',
      atomId,
      sessionId,
      level: currentLevel,
      metadata: {
        atomTitle,
        questionText,
        userAnswer,
        feedback,
        timestamp: new Date().toISOString()
      }
    };

    try {
      await onSubmit(reportRequest);
      onClose();
    } catch (error) {
      console.error('Failed to submit report:', error);
      // Error handling is done in the parent component
    }
  };

  const selectedReason = REPORT_REASONS.find(r => r.value === formData.reason);



  // Don't render if not open or if essential data is missing
  if (!isOpen) return null;

  // Ensure essential data is available before showing popup (following memory guidance)
  if (!atomId && !sessionId) {
    console.log('🚩 ReportPopup: Missing essential data, not rendering');
    return null;
  }

  return (
    <Modal
      visible={isOpen}
      transparent={true}
      animationType="fade"
      statusBarTranslucent={true}
      onRequestClose={onClose}
    >
      <View style={styles.overlay}>
        <KeyboardAvoidingView
          style={styles.keyboardAvoidingView}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >
          <View style={[styles.container, { backgroundColor: currentColors.card }]}>
            {/* Close Button */}
            <TouchableOpacity
              onPress={onClose}
              style={styles.closeButton}
              activeOpacity={0.7}
              disabled={isSubmitting}
            >
              <Ionicons name="close" size={20} color={currentColors.muted} />
            </TouchableOpacity>

            <ScrollView
              style={styles.scrollView}
              contentContainerStyle={styles.scrollContent}
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
            >
              {/* Header */}
              <View style={styles.header}>
                <View style={[styles.iconContainer, { backgroundColor: '#fef2f2' }]}>
                  <Ionicons name="flag" size={20} color="#dc2626" />
                </View>
                <Text style={[styles.title, { color: currentColors.foreground }]}>
                  Report an Issue
                </Text>
                <Text style={[styles.subtitle, { color: currentColors.muted }]}>
                  Help us improve by reporting problems with AI-generated questions or evaluations
                </Text>
                {atomTitle && (
                  <View style={[styles.contextContainer, {
                    backgroundColor: '#fefce8',
                    borderColor: '#fde047'
                  }]}>
                    <Text style={[styles.contextLabel, { color: currentColors.muted }]}>
                      Reporting issue for:
                    </Text>
                    <Text style={[styles.contextTitle, { color: currentColors.foreground }]}>
                      {atomTitle}
                    </Text>
                    <Text style={[styles.contextLevel, { color: currentColors.muted }]}>
                      Level {currentLevel}
                    </Text>
                  </View>
                )}
              </View>

              {/* Form */}
              <View style={styles.form}>
                {/* Report Reason */}
                <View style={styles.formField}>
                  <Text style={[styles.label, { color: currentColors.foreground }]}>
                    What type of issue are you reporting? <Text style={styles.required}>*</Text>
                  </Text>
                  <TouchableOpacity
                    onPress={() => setShowReasonDropdown(!showReasonDropdown)}
                                         style={[
                       styles.dropdown,
                       {
                         backgroundColor: errors.reason ? '#fef2f2' : currentColors.card,
                         borderColor: errors.reason ? '#fca5a5' : '#e5e7eb',
                       }
                     ]}
                    activeOpacity={0.7}
                    disabled={isSubmitting}
                  >
                    <Text style={[
                      styles.dropdownText,
                      {
                        color: selectedReason ? currentColors.foreground : currentColors.muted
                      }
                    ]}>
                      {selectedReason ? selectedReason.label : 'Select a reason...'}
                    </Text>
                    <Ionicons
                      name={showReasonDropdown ? "chevron-up" : "chevron-down"}
                      size={16}
                      color={currentColors.muted}
                    />
                  </TouchableOpacity>

                  {showReasonDropdown && (
                    <View style={[styles.dropdownList, { backgroundColor: currentColors.card }]}>
                      <ScrollView style={styles.dropdownScroll} nestedScrollEnabled>
                        {REPORT_REASONS.map((reason) => (
                          <TouchableOpacity
                            key={reason.value}
                            onPress={() => {
                              setFormData(prev => ({ ...prev, reason: reason.value }));
                              setShowReasonDropdown(false);
                              setErrors(prev => {
                                const newErrors = { ...prev };
                                delete newErrors.reason;
                                return newErrors;
                              });
                            }}
                            style={[styles.dropdownItem, { borderBottomColor: currentColors.border }]}
                            activeOpacity={0.7}
                            disabled={isSubmitting}
                          >
                            <Text style={[styles.dropdownItemLabel, { color: currentColors.foreground }]}>
                              {reason.label}
                            </Text>
                            <Text style={[styles.dropdownItemDescription, { color: currentColors.muted }]}>
                              {reason.description}
                            </Text>
                            <Text style={[styles.dropdownItemCategory, { color: currentColors.primary }]}>
                              {reason.category}
                            </Text>
                          </TouchableOpacity>
                        ))}
                      </ScrollView>
                    </View>
                  )}

                  {errors.reason && (
                    <View style={styles.errorContainer}>
                      <Ionicons name="warning" size={12} color="#dc2626" />
                      <Text style={[styles.errorText, { color: '#dc2626' }]}>
                        {errors.reason}
                      </Text>
                    </View>
                  )}
                </View>

                {/* Report Title */}
                <View style={styles.formField}>
                  <Text style={[styles.label, { color: currentColors.foreground }]}>
                    Report Title <Text style={styles.required}>*</Text>
                  </Text>
                  <TextInput
                    value={formData.title}
                    onChangeText={(text) => {
                      setFormData(prev => ({ ...prev, title: text }));
                      setErrors(prev => {
                        const newErrors = { ...prev };
                        delete newErrors.title;
                        return newErrors;
                      });
                    }}
                    placeholder="Brief summary of the issue..."
                    placeholderTextColor={currentColors.muted}
                                         style={[
                       styles.textInput,
                       {
                         backgroundColor: errors.title ? '#fef2f2' : currentColors.card,
                         borderColor: errors.title ? '#fca5a5' : '#e5e7eb',
                         color: currentColors.foreground,
                       }
                     ]}
                    editable={!isSubmitting}
                    maxLength={200}
                  />
                  <View style={styles.inputFooter}>
                    {errors.title ? (
                      <View style={styles.errorContainer}>
                        <Ionicons name="warning" size={12} color="#dc2626" />
                        <Text style={[styles.errorText, { color: '#dc2626' }]}>
                          {errors.title}
                        </Text>
                      </View>
                    ) : (
                      <View />
                    )}
                    <Text style={[styles.characterCount, { color: currentColors.muted }]}>
                      {formData.title.length}/200
                    </Text>
                  </View>
                </View>

                {/* Report Description */}
                <View style={styles.formField}>
                  <Text style={[styles.label, { color: currentColors.foreground }]}>
                    Detailed Description <Text style={styles.required}>*</Text>
                  </Text>
                  <TextInput
                    value={formData.description}
                    onChangeText={(text) => {
                      setFormData(prev => ({ ...prev, description: text }));
                      setErrors(prev => {
                        const newErrors = { ...prev };
                        delete newErrors.description;
                        return newErrors;
                      });
                    }}
                                         placeholder="Describe the issue in detail..."
                    placeholderTextColor={currentColors.muted}
                                         style={[
                       styles.textArea,
                       {
                         backgroundColor: errors.description ? '#fef2f2' : currentColors.card,
                         borderColor: errors.description ? '#fca5a5' : '#e5e7eb',
                         color: currentColors.foreground,
                       }
                     ]}
                    multiline
                    numberOfLines={5}
                    textAlignVertical="top"
                    editable={!isSubmitting}
                    maxLength={2000}
                  />
                  <View style={styles.inputFooter}>
                    {errors.description ? (
                      <View style={styles.errorContainer}>
                        <Ionicons name="warning" size={12} color="#dc2626" />
                        <Text style={[styles.errorText, { color: '#dc2626' }]}>
                          {errors.description}
                        </Text>
                      </View>
                    ) : (
                      <View />
                    )}
                    <Text style={[styles.characterCount, { color: currentColors.muted }]}>
                      {formData.description.length}/2000
                    </Text>
                  </View>
                </View>
              </View>

                             {/* Action Buttons */}
               <View style={styles.actionButtons}>
                <TouchableOpacity
                  onPress={onClose}
                  style={[styles.cancelButton, { backgroundColor: currentColors.accent }]}
                  activeOpacity={0.7}
                  disabled={isSubmitting}
                >
                  <Text style={[styles.cancelButtonText, { color: currentColors.foreground }]}>
                    Cancel
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  onPress={handleSubmit}
                  style={[styles.submitButton, {
                    backgroundColor: '#dc2626',
                    opacity: isSubmitting ? 0.5 : 1
                  }]}
                  activeOpacity={0.7}
                  disabled={isSubmitting}
                >
                  {isSubmitting ? (
                    <View style={styles.submitButtonContent}>
                      <ActivityIndicator size="small" color="white" />
                      <Text style={styles.submitButtonText}>Submitting...</Text>
                    </View>
                  ) : (
                    <View style={styles.submitButtonContent}>
                      <Ionicons name="send" size={14} color="white" />
                      <Text style={styles.submitButtonText}>Submit Report</Text>
                    </View>
                  )}
                </TouchableOpacity>
              </View>

              {/* Footer Note */}
              <View style={[styles.footerNote, {
                backgroundColor: '#eff6ff',
                borderColor: '#bfdbfe'
              }]}>
                <Text style={[styles.footerNoteText, { color: '#1d4ed8' }]}>
                  <Text style={styles.footerNoteLabel}>Note:</Text> Your report helps us improve the AI system. We review all reports and use them to enhance question generation and evaluation accuracy.
                </Text>
              </View>
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </View>
    </Modal>
  );
}

const { width: screenWidth, height: screenHeight } = Dimensions.get('window');

const styles = StyleSheet.create({
  keyboardAvoidingView: {
    justifyContent: 'center',
    alignItems: 'center',
    flex: 1,
  },
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 16,
  },
  container: {
    width: Math.min(screenWidth - 32, 600),
    maxHeight: screenHeight * 0.95, // Increased from 0.9 to 0.95
    minHeight: screenHeight * 0.8, // Increased minimum height to 80% of screen
    borderRadius: BorderRadius.lg,
    ...Shadows.lg,
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.1)',
    position: 'relative',
    alignSelf: 'center', // Center the container
  },
  closeButton: {
    position: 'absolute',
    top: 16,
    right: 16,
    padding: 8,
    borderRadius: 20,
    backgroundColor: 'rgba(0,0,0,0.05)',
    zIndex: 10,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    padding: 16, // Reduced from 24 to 16
    paddingTop: 40, // Reduced from 48 to 40
  },
  header: {
    alignItems: 'center',
    marginBottom: 16, // Reduced from 24 to 16
    width: '100%', // Ensure full width
    paddingHorizontal: 8, // Reduced from 12 to 8 to match form spacing
  },
  iconContainer: {
    width: 32, // Reduced from 40 to 32
    height: 32, // Reduced from 40 to 32
    borderRadius: 16, // Adjusted for new size
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 8, // Reduced from 12 to 8
  },
  title: {
    fontSize: 16, // Reduced from 18 to 16
    fontWeight: 'bold',
    marginBottom: 2, // Reduced from 4 to 2
    textAlign: 'center',
  },
  subtitle: {
    fontSize: 12, // Increased from 11 to 13 for better readability
    textAlign: 'center',
    marginBottom: 8, // Reduced from 12 to 8
  },
  contextContainer: {
    padding: 14, // Reduced from 16 to 12 to match text inputs
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    marginTop: 8, // Reduced from 12 to 8
    width: '100%', // Ensure full width
    // Removed minWidth to let it size naturally like text inputs
  },
  contextLabel: {
    fontSize: 12,
    marginBottom: 4,
  },
  contextTitle: {
    fontSize: 14,
    fontWeight: '500',
    marginBottom: 2,
  },
  contextLevel: {
    fontSize: 12,
  },
  form: {
    marginBottom: 12, // Reduced from 16 to 12
  },
  formField: {
    marginBottom: 14, // Reduced from 20 to 14
  },
  label: {
    fontSize: 13, // Reduced from 14 to 13
    fontWeight: '500',
    marginBottom: 6, // Reduced from 8 to 6
  },
  required: {
    color: '#dc2626',
  },
  dropdown: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 10, // Reduced from 12 to 10
    borderWidth: 1,
    borderRadius: BorderRadius.md,
    borderColor: '#e5e7eb', // Light gray border
    ...Shadows.sm,
  },
  dropdownText: {
    fontSize: 12, // Reduced from 14 to 12
    flex: 1,
    fontWeight: '400', // Added light font weight
  },
  dropdownList: {
    position: 'absolute',
    top: '100%',
    left: 0,
    right: 0,
    marginTop: 4,
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.1)',
    borderRadius: BorderRadius.md,
    ...Shadows.lg,
    zIndex: 20,
    maxHeight: 256,
  },
  dropdownScroll: {
    maxHeight: 256,
  },
  dropdownItem: {
    padding: 8, // Reduced from 12 to 8
    borderBottomWidth: 1,
  },
  dropdownItemLabel: {
    fontSize: 14,
    fontWeight: '500',
    marginBottom: 4,
  },
  dropdownItemDescription: {
    fontSize: 12,
    marginBottom: 4,
  },
  dropdownItemCategory: {
    fontSize: 12,
    fontWeight: '500',
  },
  textInput: {
    padding: 10, // Reduced from 12 to 10
    borderWidth: 1,
    borderRadius: BorderRadius.md,
    borderColor: '#e5e7eb', // Light gray border
    fontSize: 12, // Reduced from 13 to 12
    fontWeight: '400', // Added light font weight
    ...Shadows.sm,
  },
  textArea: {
    padding: 10, // Reduced from 12 to 10
    borderWidth: 1,
    borderRadius: BorderRadius.md,
    borderColor: '#e5e7eb', // Light gray border
    fontSize: 12, // Reduced from 13 to 12
    fontWeight: '400', // Added light font weight
    minHeight: 100, // Reduced from 120 to 100
    ...Shadows.sm,
  },
  inputFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 4, // Reduced from 8 to 4
  },
  errorContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  errorText: {
    fontSize: 12,
    marginLeft: 4,
  },
  characterCount: {
    fontSize: 12,
  },
                       actionButtons: {
         flexDirection: 'row',
         justifyContent: 'flex-end',
         paddingTop: 0, // Reduced from 12 to 4 to move buttons up
         marginTop: -8, // Negative margin to move buttons up further
         gap: 8, // Restored gap for proper spacing
       },
  cancelButton: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: BorderRadius.md,
  },
  cancelButtonText: {
    fontSize: 14,
    fontWeight: '500',
  },
  submitButton: {
    paddingHorizontal: 16,
    paddingVertical: 6,
    borderRadius: BorderRadius.md,
  },
  submitButtonContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  submitButtonText: {
    fontSize: 14,
    fontWeight: '500',
    color: 'white',
  },
  footerNote: {
    padding: 8, // Reduced from 12 to 8
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    marginTop: 8, // Reduced from 16 to 8
  },
  footerNoteText: {
    fontSize: 12,
  },
  footerNoteLabel: {
    fontWeight: 'bold',
  },
});
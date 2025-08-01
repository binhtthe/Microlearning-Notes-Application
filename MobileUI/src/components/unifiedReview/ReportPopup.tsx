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
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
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

  if (!isOpen) return null;

  return (
    <Modal
      visible={isOpen}
      transparent={true}
      animationType="slide"
      statusBarTranslucent={true}
      onRequestClose={onClose}
    >
      <KeyboardAvoidingView
        style={styles.keyboardAvoidingView}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <View style={styles.overlay}>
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
                        borderColor: errors.reason ? '#fca5a5' : currentColors.border,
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
                        borderColor: errors.title ? '#fca5a5' : currentColors.border,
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
                    placeholder="Please provide detailed information about the issue. Include what you expected vs. what actually happened..."
                    placeholderTextColor={currentColors.muted}
                    style={[
                      styles.textArea,
                      {
                        backgroundColor: errors.description ? '#fef2f2' : currentColors.card,
                        borderColor: errors.description ? '#fca5a5' : currentColors.border,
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
              <View style={[styles.actionButtons, { borderTopColor: currentColors.border }]}>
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
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const { width: screenWidth, height: screenHeight } = Dimensions.get('window');

const styles = StyleSheet.create({
  keyboardAvoidingView: {
    flex: 1,
  },
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 16,
  },
  container: {
    width: Math.min(screenWidth - 32, 600),
    maxHeight: screenHeight * 0.9,
    borderRadius: BorderRadius.lg,
    ...Shadows.lg,
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.1)',
    position: 'relative',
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
    padding: 24,
    paddingTop: 48, // Account for close button
  },
  header: {
    alignItems: 'center',
    marginBottom: 24,
  },
  iconContainer: {
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 12,
  },
  title: {
    fontSize: 18,
    fontWeight: 'bold',
    marginBottom: 4,
    textAlign: 'center',
  },
  subtitle: {
    fontSize: 12,
    textAlign: 'center',
    marginBottom: 12,
  },
  contextContainer: {
    padding: 12,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    marginTop: 12,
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
    marginBottom: 16,
  },
  formField: {
    marginBottom: 20,
  },
  label: {
    fontSize: 14,
    fontWeight: '500',
    marginBottom: 8,
  },
  required: {
    color: '#dc2626',
  },
  dropdown: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 12,
    borderWidth: 1,
    borderRadius: BorderRadius.md,
    ...Shadows.sm,
  },
  dropdownText: {
    fontSize: 14,
    flex: 1,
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
    padding: 12,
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
    padding: 12,
    borderWidth: 1,
    borderRadius: BorderRadius.md,
    fontSize: 14,
    ...Shadows.sm,
  },
  textArea: {
    padding: 12,
    borderWidth: 1,
    borderRadius: BorderRadius.md,
    fontSize: 14,
    minHeight: 120,
    ...Shadows.sm,
  },
  inputFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 8,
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
    paddingTop: 16,
    borderTopWidth: 1,
    gap: 12,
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
    padding: 12,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    marginTop: 16,
  },
  footerNoteText: {
    fontSize: 12,
  },
  footerNoteLabel: {
    fontWeight: 'bold',
  },
});
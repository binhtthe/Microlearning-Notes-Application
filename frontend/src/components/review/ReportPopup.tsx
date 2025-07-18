import React, { useState, useEffect } from 'react';
import { X, Flag, AlertTriangle, Send, ChevronDown } from 'lucide-react';
import { ReportPopupProps, ReportFormData, REPORT_REASONS, SubmitReportRequest } from '@/types/report';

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

  // Handle escape key
  useEffect(() => {
    const handleEscapeKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };

    if (isOpen) {
      document.addEventListener('keydown', handleEscapeKey);
      document.body.style.overflow = 'hidden';
    }

    return () => {
      document.removeEventListener('keydown', handleEscapeKey);
      document.body.style.overflow = 'auto';
    };
  }, [isOpen, onClose]);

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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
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
    <div className="fixed inset-0 backdrop-blur-[2px] bg-white/10 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-lg max-w-2xl w-full relative shadow-xl border border-gray-200 max-h-[90vh] overflow-y-auto">
        {/* Close Button */}
        <button
          onClick={onClose}
          className="absolute top-4 right-4 p-2 hover:bg-gray-100 rounded-full transition-colors z-10"
          disabled={isSubmitting}
        >
          <X className="w-5 h-5 text-gray-500" />
        </button>

        <div className="p-6">
          {/* Header */}
          <div className="text-center mb-6">
            <div className="w-10 h-10 rounded-full flex items-center justify-center mx-auto mb-3 bg-red-100">
              <Flag className="w-5 h-5 text-red-600" />
            </div>
            <h2 className="text-lg font-bold text-gray-900 mb-1">Report an Issue</h2>
            <p className="text-xs text-gray-600">
              Help us improve by reporting problems with AI-generated questions or evaluations
            </p>
            {atomTitle && (
              <div className="mt-3 p-3 bg-amber-50 rounded-lg border border-amber-100">
                <p className="text-xs text-gray-500 mb-1">Reporting issue for:</p>
                <p className="text-sm font-medium text-gray-900">{atomTitle}</p>
                <p className="text-xs text-gray-500">Level {currentLevel}</p>
              </div>
            )}
          </div>

          {/* Form */}
          <form onSubmit={handleSubmit} className="space-y-4">
            {/* Report Reason */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                What type of issue are you reporting? <span className="text-red-500">*</span>
              </label>
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setShowReasonDropdown(!showReasonDropdown)}
                  className={`w-full p-2 text-left border rounded-lg shadow-sm focus:outline-none focus:ring-2 transition-colors ${
                    errors.reason ? 'border-red-300 bg-red-50 focus:ring-red-500' : 'border-gray-300 hover:border-gray-400 focus:ring-indigo-500'
                  }`}
                  disabled={isSubmitting}
                >
                  <div className="flex items-center justify-between">
                    <span className={selectedReason ? 'text-gray-900 text-sm' : 'text-gray-500 text-sm'}>
                      {selectedReason ? selectedReason.label : 'Select a reason...'}
                    </span>
                    <ChevronDown className={`w-3 h-3 text-gray-400 transition-transform ${
                      showReasonDropdown ? 'rotate-180' : ''
                    }`} />
                  </div>
                </button>
                
                {showReasonDropdown && (
                  <div className="absolute top-full left-0 right-0 mt-1 bg-white border border-gray-300 rounded-lg shadow-lg z-20 max-h-64 overflow-y-auto">
                    {REPORT_REASONS.map((reason) => (
                      <button
                        key={reason.value}
                        type="button"
                        onClick={() => {
                          setFormData(prev => ({ ...prev, reason: reason.value }));
                          setShowReasonDropdown(false);
                          setErrors(prev => {
                            const newErrors = { ...prev };
                            delete newErrors.reason;
                            return newErrors;
                          });
                        }}
                        className="w-full p-2 text-left hover:bg-gray-50 border-b border-gray-100 last:border-b-0"
                        disabled={isSubmitting}
                      >
                        <div className="flex flex-col">
                          <span className="text-sm font-medium text-gray-900">{reason.label}</span>
                          <span className="text-xs text-gray-500 mt-1">{reason.description}</span>
                          <span className="text-xs text-blue-600 mt-1">{reason.category}</span>
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </div>
              {errors.reason && (
                <p className="mt-1 text-xs text-red-600 flex items-center">
                  <AlertTriangle className="w-3 h-3 mr-1" />
                  {errors.reason}
                </p>
              )}
            </div>

            {/* Report Title */}
            <div>
              <label htmlFor="report-title" className="block text-sm font-medium text-gray-700 mb-1">
                Report Title <span className="text-red-500">*</span>
              </label>
              <input
                id="report-title"
                type="text"
                value={formData.title}
                onChange={(e) => {
                  setFormData(prev => ({ ...prev, title: e.target.value }));
                  setErrors(prev => {
                    const newErrors = { ...prev };
                    delete newErrors.title;
                    return newErrors;
                  });
                }}
                placeholder="Brief summary of the issue..."
                className={`w-full p-2 text-sm border rounded-lg shadow-sm focus:outline-none focus:ring-2 transition-colors ${
                  errors.title ? 'border-red-300 bg-red-50 focus:ring-red-500' : 'border-gray-300 focus:ring-indigo-500'
                }`}
                disabled={isSubmitting}
                maxLength={200}
              />
              <div className="flex justify-between items-center mt-1">
                {errors.title ? (
                  <p className="text-xs text-red-600 flex items-center">
                    <AlertTriangle className="w-3 h-3 mr-1" />
                    {errors.title}
                  </p>
                ) : (
                  <span></span>
                )}
                <span className="text-xs text-gray-500">{formData.title.length}/200</span>
              </div>
            </div>

            {/* Report Description */}
            <div>
              <label htmlFor="report-description" className="block text-sm font-medium text-gray-700 mb-1">
                Detailed Description <span className="text-red-500">*</span>
              </label>
              <textarea
                id="report-description"
                value={formData.description}
                onChange={(e) => {
                  setFormData(prev => ({ ...prev, description: e.target.value }));
                  setErrors(prev => {
                    const newErrors = { ...prev };
                    delete newErrors.description;
                    return newErrors;
                  });
                }}
                placeholder="Please provide detailed information about the issue. Include what you expected vs. what actually happened..."
                rows={5}
                className={`w-full p-2 text-sm border rounded-lg shadow-sm focus:outline-none focus:ring-2 transition-colors resize-none ${
                  errors.description ? 'border-red-300 bg-red-50 focus:ring-red-500' : 'border-gray-300 focus:ring-indigo-500'
                }`}
                disabled={isSubmitting}
                maxLength={2000}
              />
              <div className="flex justify-between items-center mt-1">
                {errors.description ? (
                  <p className="text-xs text-red-600 flex items-center">
                    <AlertTriangle className="w-3 h-3 mr-1" />
                    {errors.description}
                  </p>
                ) : (
                  <span></span>
                )}
                <span className="text-xs text-gray-500">{formData.description.length}/2000</span>
              </div>
            </div>

            {/* Action Buttons */}
            <div className="flex justify-end space-x-3 border-t border-gray-200">
              <button
                type="button"
                onClick={onClose}
                className="px-3 py-1.5 text-sm text-gray-700 bg-gray-100 rounded-lg hover:bg-gray-200 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                disabled={isSubmitting}
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-1.5 bg-red-600 text-sm text-white rounded-lg hover:bg-red-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center space-x-1.5"
                disabled={isSubmitting}
              >
                {isSubmitting ? (
                  <>
                    <div className="w-3 h-3 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                    <span>Submitting...</span>
                  </>
                ) : (
                  <>
                    <Send className="w-3 h-3" />
                    <span>Submit Report</span>
                  </>
                )}
              </button>
            </div>
          </form>

          {/* Footer Note */}
          <div className="mt-4 p-3 bg-blue-50 rounded-lg border border-blue-200">
            <p className="text-xs text-blue-700">
              <strong>Note:</strong> Your report helps us improve the AI system. We review all reports and use them to enhance question generation and evaluation accuracy.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

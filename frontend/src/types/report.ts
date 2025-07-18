/**
 * Report reason enum matching the backend enum
 */
export enum ReportReason {
  QuestionUnclear = 1,
  QuestionIncorrect = 2,
  QuestionTooHard = 3,
  QuestionTooEasy = 4,
  QuestionIrrelevant = 5,
  EvaluationIncorrect = 6,
  EvaluationUnhelpful = 7,
  EvaluationTooStrict = 8,
  EvaluationTooLenient = 9,
  TechnicalIssue = 10,
  InappropriateContent = 11,
  Other = 12
}

/**
 * Report reason display information
 */
export interface ReportReasonInfo {
  value: ReportReason;
  label: string;
  category: string;
  description?: string;
}

/**
 * Available report reasons with display information
 */
export const REPORT_REASONS: ReportReasonInfo[] = [
  {
    value: ReportReason.QuestionUnclear,
    label: "Question is unclear or ambiguous",
    category: "Question Issue",
    description: "The AI-generated question is confusing, poorly worded, or hard to understand"
  },
  {
    value: ReportReason.QuestionIncorrect,
    label: "Question contains incorrect information",
    category: "Question Issue",
    description: "The question has factual errors or misleading information"
  },
  {
    value: ReportReason.QuestionTooHard,
    label: "Question is too difficult",
    category: "Question Issue",
    description: "The question is too advanced for the atom content level"
  },
  {
    value: ReportReason.QuestionTooEasy,
    label: "Question is too easy",
    category: "Question Issue",
    description: "The question is too simple for the atom content level"
  },
  {
    value: ReportReason.QuestionIrrelevant,
    label: "Question doesn't match the content",
    category: "Question Issue",
    description: "The question is not related to the atom content or is irrelevant"
  },
  {
    value: ReportReason.EvaluationIncorrect,
    label: "AI evaluation is incorrect",
    category: "Evaluation Issue",
    description: "The AI incorrectly evaluated my answer as right or wrong"
  },
  {
    value: ReportReason.EvaluationUnhelpful,
    label: "AI feedback is unhelpful",
    category: "Evaluation Issue",
    description: "The AI feedback is confusing, generic, or not useful for learning"
  },
  {
    value: ReportReason.EvaluationTooStrict,
    label: "AI evaluation is too strict",
    category: "Evaluation Issue",
    description: "The AI is being too harsh or demanding in its evaluation"
  },
  {
    value: ReportReason.EvaluationTooLenient,
    label: "AI evaluation is too lenient",
    category: "Evaluation Issue",
    description: "The AI is accepting incorrect or incomplete answers"
  },
  {
    value: ReportReason.TechnicalIssue,
    label: "Technical issue",
    category: "Technical Issue",
    description: "There's a technical problem with question generation or display"
  },
  {
    value: ReportReason.InappropriateContent,
    label: "Inappropriate content",
    category: "Content Issue",
    description: "The content contains inappropriate or offensive material"
  },
  {
    value: ReportReason.Other,
    label: "Other issue",
    category: "Other",
    description: "An issue not covered by the above categories"
  }
];

/**
 * Request interface for submitting a report
 */
export interface SubmitReportRequest {
  userId: string;
  title: string;
  description: string;
  reason: ReportReason;
  entityType: string;
  entityId: string;
  atomId?: string;
  sessionId?: string;
  level: number;
  metadata?: Record<string, unknown>;
}

/**
 * Response interface for report submission
 */
export interface SubmitReportResponse {
  reportId: string;
  createdAt: string;
  status: string;
  message: string;
}

/**
 * Report response interface
 */
export interface ReportResponse {
  reportId: string;
  userId: string;
  title: string;
  description: string;
  reason: ReportReason;
  reasonDisplayName: string;
  reasonCategory: string;
  entityType: string;
  entityId: string;
  atomId?: string;
  sessionId?: string;
  level: number;
  createdAt: string;
  status: string;
  priority: string;
  metadata?: Record<string, unknown>;
  adminNotes?: string;
  updatedAt: string;
}

/**
 * Props for the Report popup component
 */
export interface ReportPopupProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (report: SubmitReportRequest) => Promise<void>;
  isSubmitting: boolean;
  // Context information for the report
  atomId?: string;
  atomTitle?: string;
  sessionId?: string;
  questionId?: string;
  currentLevel: number;
  // Additional context that might be useful
  questionText?: string;
  userAnswer?: string;
  feedback?: string;
}

/**
 * Form data interface for the report form
 */
export interface ReportFormData {
  title: string;
  description: string;
  reason: ReportReason | null;
}

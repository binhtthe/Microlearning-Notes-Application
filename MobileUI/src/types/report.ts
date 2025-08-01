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
    description: "The question is too basic for the atom content level"
  },
  {
    value: ReportReason.QuestionIrrelevant,
    label: "Question is not relevant to the atom",
    category: "Question Issue",
    description: "The question doesn't relate to the atom content being studied"
  },
  {
    value: ReportReason.EvaluationIncorrect,
    label: "AI evaluation is incorrect",
    category: "Evaluation Issue",
    description: "The AI incorrectly marked a correct answer as wrong, or vice versa"
  },
  {
    value: ReportReason.EvaluationUnhelpful,
    label: "AI feedback is not helpful",
    category: "Evaluation Issue",
    description: "The AI feedback doesn't help understand the mistake or improve"
  },
  {
    value: ReportReason.EvaluationTooStrict,
    label: "AI evaluation is too strict",
    category: "Evaluation Issue",
    description: "The AI is being overly harsh or pedantic in its evaluation"
  },
  {
    value: ReportReason.EvaluationTooLenient,
    label: "AI evaluation is too lenient",
    category: "Evaluation Issue",
    description: "The AI accepted an incorrect or incomplete answer"
  },
  {
    value: ReportReason.TechnicalIssue,
    label: "Technical problem",
    category: "Technical",
    description: "System error, loading issues, or other technical problems"
  },
  {
    value: ReportReason.InappropriateContent,
    label: "Inappropriate or offensive content",
    category: "Content",
    description: "The AI generated inappropriate, offensive, or harmful content"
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

// UI Notification Types (for toast notifications)
export type UINotificationType = 'success' | 'error' | 'warning' | 'info';

export interface UINotificationData {
  title: string;
  message: string;
  type: UINotificationType;
}

// Backend Notification Types (for notification system)
export type NotificationType = 'STUDY_REMINDER' | 'ACHIEVEMENT' | 'CONTENT_UPDATE' | 'PROGRESS_ALERT' | 'SYSTEM';
export type NotificationSubType =
  // STUDY_REMINDER subtypes
  | 'daily_reminder' | 'overdue_alert' | 'weekly_summary' | 'goal_reminder'
  // ACHIEVEMENT subtypes
  | 'study_streak' | 'review_milestone' | 'note_milestone' | 'mastery_achievement' | 'daily_goal'
  // CONTENT_UPDATE subtypes
  | 'note_created' | 'atoms_extracted' | 'import_completed' | 'mindmap_updated'
  // PROGRESS_ALERT subtypes
  | 'behind_goals' | 'streak_at_risk' | 'weekly_report'
  // SYSTEM subtypes
  | 'maintenance_notice' | 'feature_update' | 'security_alert';

export type NotificationPriority = 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT';

// Notification Status Types
// User-visible statuses: SENT (unread), READ, DISMISSED
// System-only statuses: PENDING (processing), FAILED (delivery failed)
export type NotificationStatus = 'PENDING' | 'SENT' | 'READ' | 'DISMISSED' | 'FAILED';

// User-visible statuses only (for UI filtering)
export type UserVisibleNotificationStatus = 'SENT' | 'READ' | 'DISMISSED';

export interface Notification {
  notificationId: string;
  userId: string;
  type: NotificationType;
  subType: NotificationSubType;
  priority: NotificationPriority;
  title: string;
  body: string;
  status: NotificationStatus;
  createdAt: string;
  scheduledFor?: string;
  sentAt?: string;
  readAt?: string;
  dismissedAt?: string;
  metadata?: Record<string, unknown>;
}

export interface NotificationPreferences {
  userId: string;
  studyReminderEnabled: boolean;
  achievementEnabled: boolean;
  contentUpdateEnabled: boolean;
  progressAlertEnabled: boolean;
  systemEnabled: boolean;
  optimalStudyTimes: string; // JSON string of time preferences
  dailyReviewGoal: number;
  quietHoursStart: string; // HH:mm format
  quietHoursEnd: string; // HH:mm format
  timezone: string;
  language: string;
  updatedAt: string;
}

// API Request/Response Types
export interface CreateNotificationRequest {
  userId: string;
  type: NotificationType;
  subType: NotificationSubType;
  priority: NotificationPriority;
  title: string;
  body: string;
  scheduledFor?: string;
  metadata?: Record<string, unknown>;
}

export interface CreateFromTemplateRequest {
  userId: string;
  type: NotificationType;
  subType: NotificationSubType;
  variables: Record<string, unknown>;
  scheduledFor?: string;
}

export interface UpdateNotificationPreferencesRequest {
  studyReminderEnabled?: boolean;
  achievementEnabled?: boolean;
  contentUpdateEnabled?: boolean;
  progressAlertEnabled?: boolean;
  systemEnabled?: boolean;
  optimalStudyTimes?: string;
  dailyReviewGoal?: number;
  quietHoursStart?: string;
  quietHoursEnd?: string;
  timezone?: string;
  language?: string;
}

export interface GetNotificationsRequest {
  userId: string;
  status?: NotificationStatus[];
  type?: NotificationType[];
  limit?: number;
  lastEvaluatedKey?: string;
}

export interface ApiResponse<T> {
  success: boolean;
  data?: T;
  message?: string;
  error?: string;
  timestamp?: string;
}

export interface PaginatedResponse<T> {
  items: T[];
  lastEvaluatedKey?: string;
  count: number;
}

// Notification Template Types
export interface NotificationTemplate {
  templateId: string;
  type: NotificationType;
  subType: NotificationSubType;
  language: string;
  title: string;
  body: string;
  variables: string[]; // List of variable names used in template
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}
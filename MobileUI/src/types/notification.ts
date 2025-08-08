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
export type NotificationStatus = 'PENDING' | 'SENT' | 'READ' | 'DISMISSED' | 'FAILED';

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
  metadata?: Record<string, any>;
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
  metadata?: Record<string, any>;
}

export interface CreateFromTemplateRequest {
  userId: string;
  type: NotificationType;
  subType: NotificationSubType;
  variables: Record<string, any>;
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

// UI Helper Types
export interface NotificationGroup {
  date: string;
  notifications: Notification[];
}

export interface NotificationStats {
  total: number;
  unread: number;
  byType: Record<NotificationType, number>;
  byPriority: Record<NotificationPriority, number>;
}

// Local notification types for mobile push notifications
export interface LocalNotificationData {
  id: string;
  title: string;
  body: string;
  data?: Record<string, any>;
  trigger?: {
    seconds?: number;
    date?: Date;
    repeats?: boolean;
  };
}

// Push notification payload
export interface PushNotificationPayload {
  notificationId: string;
  type: NotificationType;
  subType: NotificationSubType;
  title: string;
  body: string;
  data?: Record<string, any>;
}

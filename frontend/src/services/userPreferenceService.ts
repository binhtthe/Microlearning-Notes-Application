// API Configuration
const API_BASE_URL = 'https://2s042tnyea.execute-api.ap-southeast-1.amazonaws.com';

export interface UserPreference {
  userId: string;
  optimalStudyTimes: number;
  reviewDifficulty: string;
  dailyReviewGoal: number;
  notificationSettings: string;
  learningStyle: string;
  reviewMode: string;
  autoExtractAtoms: boolean;
  updatedAt: string;
}

interface ApiResponse {
  UserId: string;
  OptimalStudyTimes: number;
  ReviewDifficulty: string;
  DailyReviewGoal: number;
  NotificationSettings: string;
  LearningStyle: string;
  ReviewMode: string;
  AutoExtractAtoms: boolean;
  UpdatedAt: string;
}

class UserPreferenceService {
  private baseUrl: string;

  constructor() {
    this.baseUrl = `${API_BASE_URL}/users/preferences`;
  }

  private convertToCamelCase(data: ApiResponse): UserPreference {
    return {
      userId: data.UserId,
      optimalStudyTimes: data.OptimalStudyTimes,
      reviewDifficulty: data.ReviewDifficulty,
      dailyReviewGoal: data.DailyReviewGoal,
      notificationSettings: data.NotificationSettings,
      learningStyle: data.LearningStyle,
      reviewMode: data.ReviewMode,
      autoExtractAtoms: data.AutoExtractAtoms,
      updatedAt: data.UpdatedAt
    };
  }

  private convertToPascalCase(data: Partial<UserPreference>): Partial<ApiResponse> {
    const result: Partial<ApiResponse> = {};
    if (data.userId !== undefined) result.UserId = data.userId;
    if (data.optimalStudyTimes !== undefined) result.OptimalStudyTimes = data.optimalStudyTimes;
    if (data.reviewDifficulty !== undefined) result.ReviewDifficulty = data.reviewDifficulty;
    if (data.dailyReviewGoal !== undefined) result.DailyReviewGoal = data.dailyReviewGoal;
    if (data.notificationSettings !== undefined) result.NotificationSettings = data.notificationSettings;
    if (data.learningStyle !== undefined) result.LearningStyle = data.learningStyle;
    if (data.reviewMode !== undefined) result.ReviewMode = data.reviewMode;
    if (data.autoExtractAtoms !== undefined) result.AutoExtractAtoms = data.autoExtractAtoms;
    if (data.updatedAt !== undefined) result.UpdatedAt = data.updatedAt;
    return result;
  }

  async getUserPreferences(userId: string): Promise<UserPreference> {
    try {
      console.log('Fetching preferences for user:', userId);
      console.log('API URL:', `${this.baseUrl}/${userId}`);

      const response = await fetch(`${this.baseUrl}/${userId}`, {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'application/json',
        },
      });

      console.log('Response status:', response.status);
      const responseText = await response.text();
      console.log('Response text:', responseText);

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      let data: ApiResponse;
      try {
        data = JSON.parse(responseText);
      } catch (e) {
        console.error('Error parsing response:', e);
        throw new Error('Invalid JSON response from server');
      }

      return this.convertToCamelCase(data);
    } catch (error) {
      console.error('Error in getUserPreferences:', error);
      if (error instanceof Error) {
        throw new Error(`Failed to fetch user preferences: ${error.message}`);
      }
      throw error;
    }
  }

  async updateUserPreferences(userId: string, preferences: Partial<UserPreference>): Promise<UserPreference> {
    try {
      const pascalCaseData = this.convertToPascalCase(preferences);
      const response = await fetch(`${this.baseUrl}/${userId}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'application/json',
        },
        body: JSON.stringify(pascalCaseData),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.message || 'Failed to update user preferences');
      }

      const data: ApiResponse = await response.json();
      return this.convertToCamelCase(data);
    } catch (error) {
      console.error('Error in updateUserPreferences:', error);
      throw error;
    }
  }

  async createUserPreferences(userId: string, preferences: Partial<UserPreference>): Promise<UserPreference> {
    try {
      const pascalCaseData = this.convertToPascalCase(preferences);
      const response = await fetch(`${this.baseUrl}/${userId}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'application/json',
        },
        body: JSON.stringify(pascalCaseData),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.message || 'Failed to create user preferences');
      }

      const data: ApiResponse = await response.json();
      return this.convertToCamelCase(data);
    } catch (error) {
      console.error('Error in createUserPreferences:', error);
      throw error;
    }
  }

  async deleteUserPreferences(userId: string): Promise<void> {
    try {
      const response = await fetch(`${this.baseUrl}/${userId}`, {
        method: 'DELETE',
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'application/json',
        },
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.message || 'Failed to delete user preferences');
      }
    } catch (error) {
      console.error('Error in deleteUserPreferences:', error);
      throw error;
    }
  }
}

export const userPreferenceService = new UserPreferenceService(); 
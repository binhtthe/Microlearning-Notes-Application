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
  theme?: string; // Thêm dòng này
}

type ApiResponseData = UserPreference | {
  success: boolean;
  data: UserPreference;
  message?: string;
};

class UserPreferenceService {
  private baseUrl: string;

  constructor() {
    this.baseUrl = `${API_BASE_URL}/users/preferences`;
  }

  async getUserPreferences(userId: string): Promise<UserPreference> {
    if (!userId) {
      throw new Error('User ID is required');
    }

    try {
      console.log('Fetching preferences for user:', userId);
      const url = `${this.baseUrl}/${userId}`;
      console.log('API URL:', url);

      const response = await fetch(url, {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'application/json',
        }
      });

      console.log('Response status:', response.status);
      console.log('Response headers:', Object.fromEntries(response.headers.entries()));

      const responseText = await response.text();
      console.log('Raw response text:', responseText);

      if (!response.ok) {
        if (response.status === 404) {
          console.log('User preferences not found, returning defaults');
          return {
            userId,
            optimalStudyTimes: 30,
            reviewDifficulty: 'medium',
            dailyReviewGoal: 10,
            notificationSettings: 'daily',
            learningStyle: 'visual',
            reviewMode: 'spaced',
            autoExtractAtoms: true,
            updatedAt: new Date().toISOString()
          };
        }
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      if (!responseText) {
        throw new Error('Empty response from server');
      }

      let data: ApiResponseData;
      try {
        data = JSON.parse(responseText);
        console.log('Parsed response data:', data);
      } catch (e) {
        console.error('Error parsing response:', e);
        throw new Error('Invalid JSON response from server');
      }

      // Check if the response is a direct UserPreference object
      if ('userId' in data && typeof data.optimalStudyTimes === 'number') {
        console.log('Response is a direct UserPreference object');
        return data as UserPreference;
      }

      // Handle wrapped response format
      if ('success' in data && data.success && 'data' in data) {
        console.log('Response is wrapped in success/data format');
        return data.data;
      }

      console.error('Unexpected response format:', data);
      throw new Error('Unexpected response format from server');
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
      console.log('Updating preferences for user:', userId);
      console.log('Update data:', preferences);

      const response = await fetch(`${this.baseUrl}/${userId}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'application/json',
        },
        body: JSON.stringify(preferences),
      });

      console.log('Response status:', response.status);
      const responseText = await response.text();
      console.log('Raw response text:', responseText);

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      if (!responseText) {
        throw new Error('Empty response from server');
      }

      let data: ApiResponseData;
      try {
        data = JSON.parse(responseText);
        console.log('Parsed response data:', data);
      } catch (e) {
        console.error('Error parsing response:', e);
        throw new Error('Invalid JSON response from server');
      }

      // Check if the response is a direct UserPreference object
      if ('userId' in data && typeof data.optimalStudyTimes === 'number') {
        console.log('Response is a direct UserPreference object');
        return data as UserPreference;
      }

      // Handle wrapped response format
      if ('success' in data && data.success && 'data' in data) {
        console.log('Response is wrapped in success/data format');
        return data.data;
      }

      console.error('Unexpected response format:', data);
      throw new Error('Unexpected response format from server');
    } catch (error) {
      console.error('Error in updateUserPreferences:', error);
      if (error instanceof Error) {
        throw new Error(`Failed to update user preferences: ${error.message}`);
      }
      throw error;
    }
  }

  async createUserPreferences(userId: string, preferences: Partial<UserPreference>): Promise<UserPreference> {
    try {
      console.log('Creating preferences for user:', userId);
      console.log('Create data:', preferences);

      const response = await fetch(`${this.baseUrl}/${userId}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'application/json',
        },
        body: JSON.stringify(preferences),
      });

      console.log('Response status:', response.status);
      const responseText = await response.text();
      console.log('Raw response text:', responseText);

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      if (!responseText) {
        throw new Error('Empty response from server');
      }

      let data: ApiResponseData;
      try {
        data = JSON.parse(responseText);
        console.log('Parsed response data:', data);
      } catch (e) {
        console.error('Error parsing response:', e);
        throw new Error('Invalid JSON response from server');
      }

      // Check if the response is a direct UserPreference object
      if ('userId' in data && typeof data.optimalStudyTimes === 'number') {
        console.log('Response is a direct UserPreference object');
        return data as UserPreference;
      }

      // Handle wrapped response format
      if ('success' in data && data.success && 'data' in data) {
        console.log('Response is wrapped in success/data format');
        return data.data;
      }

      console.error('Unexpected response format:', data);
      throw new Error('Unexpected response format from server');
    } catch (error) {
      console.error('Error in createUserPreferences:', error);
      if (error instanceof Error) {
        throw new Error(`Failed to create user preferences: ${error.message}`);
      }
      throw error;
    }
  }

  async deleteUserPreferences(userId: string): Promise<void> {
    try {
      console.log('Deleting preferences for user:', userId);

      const response = await fetch(`${this.baseUrl}/${userId}`, {
        method: 'DELETE',
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'application/json',
        },
      });

      console.log('Response status:', response.status);
      const responseText = await response.text();
      console.log('Raw response text:', responseText);

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }
    } catch (error) {
      console.error('Error in deleteUserPreferences:', error);
      if (error instanceof Error) {
        throw new Error(`Failed to delete user preferences: ${error.message}`);
      }
      throw error;
    }
  }
}

export const userPreferenceService = new UserPreferenceService(); 
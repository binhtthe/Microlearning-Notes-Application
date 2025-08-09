/**
 * Report Service for Mobile App
 *
 * Service for handling report-related API calls using React Native compatible HTTP client
 * Adapted from web frontend reportService.ts
 */

import { api } from './client';
import { SubmitReportRequest, SubmitReportResponse, ReportResponse } from '@/src/types/report';
import * as SecureStore from 'expo-secure-store';

// Token storage key - must match AuthContext
const TOKEN_KEY = 'notesprint_auth_token';
const USER_DATA_KEY = 'notesprint_user_data';

/**
 * Get current user ID from stored authentication token
 */
async function getCurrentUserId(): Promise<string> {
  try {
    const userDataString = await SecureStore.getItemAsync(USER_DATA_KEY);
    if (userDataString) {
      const userData = JSON.parse(userDataString);
      if (userData.userid) {
        console.log('✅ User ID extracted from stored user data:', userData.userid);
        return userData.userid;
      }
    }

    // Fallback: decode token directly
    const token = await SecureStore.getItemAsync(TOKEN_KEY);
    if (!token) {
      console.warn('⚠️ No authentication token found, user needs to log in');
      throw new Error('No authentication token found');
    }

    // Decode JWT token
    const base64Url = token.split('.')[1];
    const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
    const jsonPayload = decodeURIComponent(
      atob(base64)
        .split('')
        .map(c => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2))
        .join('')
    );

    const decoded = JSON.parse(jsonPayload);
    const userId = decoded.userid || decoded.sub || decoded.userId || decoded.user_id;

    if (!userId) {
      console.error('❌ No user ID found in token payload:', decoded);
      throw new Error('No user ID found in authentication token');
    }

    console.log('✅ User ID extracted from token:', userId);
    return String(userId);
  } catch (error) {
    console.error('❌ Error extracting user ID:', error);
    throw new Error('Failed to get user ID from authentication');
  }
}

/**
 * Service for handling report-related API calls
 * Uses the mobile API client with React Native compatible HTTP requests
 */
class ReportService {
  private readonly baseUrl = '/reports';

  /**
   * Submit a new report
   */
  async submitReport(request: SubmitReportRequest): Promise<SubmitReportResponse> {
    try {
      // If userId is not provided, get it from authentication token
      if (!request.userId) {
        request.userId = await getCurrentUserId();
      }

      console.log('📤 Submitting report:', {
        userId: request.userId,
        reason: request.reason,
        entityType: request.entityType,
        entityId: request.entityId
      });

      const response = await api.post<SubmitReportResponse>(this.baseUrl, request);

      if (response.error) {
        console.error('❌ Report submission failed:', response.error);
        throw response.error;
      }

      if (!response.data) {
        throw new Error('No data received from report submission');
      }

      console.log('✅ Report submitted successfully:', response.data);
      return response.data;
    } catch (error: unknown) {
      console.error('❌ Error submitting report:', error);

      // Extract error message from response
      const errorMessage = error instanceof Error ? error.message : 'Failed to submit report';
      throw new Error(errorMessage);
    }
  }

  /**
   * Get reports for the current user
   */
  async getReports(params?: {
    userId?: string;
    status?: string;
    reason?: string;
    entityType?: string;
    limit?: number;
    nextToken?: string;
  }): Promise<{ reports: ReportResponse[]; hasMore: boolean; nextToken?: string }> {
    try {
      // Get userId from params or authentication token
      let userId = params?.userId;
      if (!userId) {
        userId = await getCurrentUserId();
      }

      // Build query parameters
      const queryParams = new URLSearchParams();
      queryParams.append('userId', userId);

      if (params?.status) queryParams.append('status', params.status);
      if (params?.reason) queryParams.append('reason', params.reason);
      if (params?.entityType) queryParams.append('entityType', params.entityType);
      if (params?.limit) queryParams.append('limit', params.limit.toString());
      if (params?.nextToken) queryParams.append('nextToken', params.nextToken);

      const url = queryParams.toString() ? `${this.baseUrl}?${queryParams}` : this.baseUrl;

      console.log('📤 Fetching reports:', { url, userId });

      const response = await api.get<{ reports: ReportResponse[]; hasMore: boolean; nextToken?: string }>(url);

      if (response.error) {
        console.error('❌ Failed to fetch reports:', response.error);
        throw response.error;
      }

      if (!response.data) {
        throw new Error('No data received from reports fetch');
      }

      console.log('✅ Reports fetched successfully:', {
        count: response.data.reports?.length || 0,
        hasMore: response.data.hasMore
      });

      return {
        reports: response.data.reports || [],
        hasMore: response.data.hasMore || false,
        nextToken: response.data.nextToken
      };
    } catch (error: unknown) {
      console.error('❌ Error fetching reports:', error);

      const errorMessage = error instanceof Error ? error.message : 'Failed to fetch reports';
      throw new Error(errorMessage);
    }
  }

  /**
   * Get a specific report by ID
   */
  async getReport(reportId: string): Promise<ReportResponse> {
    try {
      console.log('📤 Fetching report by ID:', reportId);

      const response = await api.get<ReportResponse>(`${this.baseUrl}/${reportId}`);

      if (response.error) {
        console.error('❌ Failed to fetch report:', response.error);
        throw response.error;
      }

      if (!response.data) {
        throw new Error('No data received from report fetch');
      }

      console.log('✅ Report fetched successfully:', response.data);
      return response.data;
    } catch (error: unknown) {
      console.error('❌ Error fetching report:', error);

      const errorMessage = error instanceof Error ? error.message : 'Failed to fetch report';
      throw new Error(errorMessage);
    }
  }
}

// Export singleton instance
export const reportService = new ReportService();
export default reportService;
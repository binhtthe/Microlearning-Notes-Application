import axiosInstance from '@/API/axiosInstance';
import { SubmitReportRequest, SubmitReportResponse, ReportResponse } from '@/types/report';

/**
 * Service for handling report-related API calls
 * Uses the main MicroNotes API Gateway endpoint
 */
class ReportService {
  private readonly baseUrl = '/reports';

  /**
   * Submit a new report
   */
  async submitReport(request: SubmitReportRequest): Promise<SubmitReportResponse> {
    try {
      // If userId is not provided, try to get it from localStorage
      if (!request.userId) {
        const userData = localStorage.getItem('userData');
        if (userData) {
          const user = JSON.parse(userData);
          request.userId = user.userId || user.id;
        }
        
        if (!request.userId) {
          throw new Error('User ID is required to submit a report');
        }
      }
      
      const response = await axiosInstance.post<SubmitReportResponse>(this.baseUrl, request);
      return response.data;
    } catch (error: any) {
      console.error('Error submitting report:', error);
      
      // Extract error message from response
      const errorMessage = error.response?.data?.error || 
                          error.response?.data?.message || 
                          error.message || 
                          'Failed to submit report';
      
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
      const queryParams = new URLSearchParams();
      
      // Get userId from params or localStorage
      let userId = params?.userId;
      if (!userId) {
        const userData = localStorage.getItem('userData');
        if (userData) {
          const user = JSON.parse(userData);
          userId = user.userId || user.id;
        }
      }
      
      if (!userId) {
        throw new Error('User ID is required to get reports');
      }
      
      queryParams.append('userId', userId);
      
      if (params?.status) queryParams.append('status', params.status);
      if (params?.reason) queryParams.append('reason', params.reason);
      if (params?.entityType) queryParams.append('entityType', params.entityType);
      if (params?.limit) queryParams.append('limit', params.limit.toString());
      if (params?.nextToken) queryParams.append('nextToken', params.nextToken);

      const url = queryParams.toString() ? `${this.baseUrl}?${queryParams}` : this.baseUrl;
      const response = await axiosInstance.get(url);
      
      return {
        reports: response.data.reports || [],
        hasMore: response.data.hasMore || false,
        nextToken: response.data.nextToken
      };
    } catch (error: any) {
      console.error('Error fetching reports:', error);
      
      const errorMessage = error.response?.data?.error || 
                          error.response?.data?.message || 
                          error.message || 
                          'Failed to fetch reports';
      
      throw new Error(errorMessage);
    }
  }

  /**
   * Get a specific report by ID
   */
  async getReport(reportId: string): Promise<ReportResponse> {
    try {
      const response = await axiosInstance.get<ReportResponse>(`${this.baseUrl}/${reportId}`);
      return response.data;
    } catch (error: any) {
      console.error('Error fetching report:', error);
      
      const errorMessage = error.response?.data?.error || 
                          error.response?.data?.message || 
                          error.message || 
                          'Failed to fetch report';
      
      throw new Error(errorMessage);
    }
  }
}

// Export singleton instance
export const reportService = new ReportService();
export default reportService;

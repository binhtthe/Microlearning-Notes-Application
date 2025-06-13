import { API_URL } from '@/API/URIB';
import { getAuthHeaders } from '@/utils/auth';

interface PresignedUrlResponse {
  success: boolean;
  data?: {
    presignedUrl: string;
    fileKey: string;
  };
  message?: string;
}

export const audioUploadService = {
  /**
   * Get a presigned URL for uploading an audio file
   */
  async getPresignedUrl(fileName: string): Promise<PresignedUrlResponse> {
    try {
      const response = await fetch(`${API_URL}/notes/audio/presigned-url`, {
        method: 'POST',
        headers: {
          ...getAuthHeaders(),
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ fileName }),
      });

      const data = await response.json();
      return data;
    } catch (error) {
      console.error('Error getting presigned URL:', error);
      return {
        success: false,
        message: 'Failed to get presigned URL',
      };
    }
  },

  /**
   * Upload an audio file to S3 using a presigned URL
   */
  async uploadAudioFile(file: File, presignedUrl: string): Promise<boolean> {
    try {
      const response = await fetch(presignedUrl, {
        method: 'PUT',
        body: file,
        headers: {
          'Content-Type': file.type,
        },
      });

      if (!response.ok) {
        throw new Error(`Upload failed with status: ${response.status}`);
      }

      return true;
    } catch (error) {
      console.error('Error uploading audio file:', error);
      return false;
    }
  },

  /**
   * Convert audio file to text using the backend service
   */
  async convertAudioToText(fileKey: string): Promise<{ success: boolean; text?: string; message?: string }> {
    try {
      const response = await fetch(`${API_URL}/notes/audio/convert`, {
        method: 'POST',
        headers: {
          ...getAuthHeaders(),
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ fileKey }),
      });

      const data = await response.json();
      return data;
    } catch (error) {
      console.error('Error converting audio to text:', error);
      return {
        success: false,
        message: 'Failed to convert audio to text',
      };
    }
  },
}; 
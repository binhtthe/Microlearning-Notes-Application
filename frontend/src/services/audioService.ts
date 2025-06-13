import axios from 'axios';
import { API_URL } from '@/API/URIB';

export interface AudioResponse {
  presignedUrl: string;
  fileKey: string;
}

export interface ConvertResponse {
  text: string;
}

export const audioService = {
  async getPresignedUrl(fileName: string): Promise<AudioResponse> {
    try {
      console.log('Requesting presigned URL for file:', fileName);
      const response = await axios.post(`${API_URL}/notes/audio/presigned-url`, {
        fileName
      });
      console.log('Received presigned URL response:', response.data);
      return response.data;
    } catch (error) {
      console.error('Error getting presigned URL:', error);
      throw new Error('Không thể lấy URL để tải lên audio. Vui lòng thử lại.');
    }
  },

  async uploadAudio(presignedUrl: string, file: File): Promise<void> {
    try {
      console.log('Uploading audio file to S3...');
      await axios.put(presignedUrl, file, {
        headers: {
          'Content-Type': file.type
        }
      });
      console.log('Audio file uploaded successfully');
    } catch (error) {
      console.error('Error uploading audio:', error);
      throw new Error('Không thể tải lên file audio. Vui lòng thử lại.');
    }
  },

  async convertAudioToText(fileKey: string): Promise<string> {
    try {
      console.log('Requesting audio conversion for file:', fileKey);
      const response = await axios.post<ConvertResponse>(`${API_URL}/notes/audio/convert`, {
        fileKey
      });
      console.log('Received conversion response:', response.data);
      return response.data.text;
    } catch (error) {
      console.error('Error converting audio to text:', error);
      throw new Error('Không thể chuyển đổi audio thành text. Vui lòng thử lại.');
    }
  }
}; 
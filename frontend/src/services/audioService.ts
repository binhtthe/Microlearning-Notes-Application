import axios from 'axios';
import { API_URL } from '@/API/URIB';

export interface AudioResponse {
  presignedUrl: string;
  fileKey: string;
}

export interface ConvertResponse {
  text?: string;
  jobId?: string;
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

      if (response.data.jobId) {
        // If we got a job ID, poll for the result
        console.log('Transcription job started, polling for result...');
        return await this.pollTranscriptionResult(response.data.jobId);
      } else if (response.data.text) {
        // If we got the text directly, return it
        return response.data.text;
      } else {
        throw new Error('Không nhận được kết quả chuyển đổi');
      }
    } catch (error: any) {
      console.error('Error converting audio to text:', error);
      const errorMessage = error.response?.data?.error || error.message || 'Không thể chuyển đổi audio thành text. Vui lòng thử lại.';
      throw new Error(errorMessage);
    }
  },

  async pollTranscriptionResult(jobId: string): Promise<string> {
    const maxAttempts = 12; // 1 minute total (5 seconds * 12)
    const delay = 5000; // 5 seconds

    for (let attempt = 0; attempt < maxAttempts; attempt++) {
      try {
        console.log(`Polling attempt ${attempt + 1}/${maxAttempts}`);
        const response = await axios.post<ConvertResponse>(`${API_URL}/notes/audio/convert`, {
          jobId
        });

        if (response.data.text) {
          console.log('Received transcription result:', response.data.text);
          return response.data.text;
        }

        // If we get a 202 status, the job is still in progress
        if (response.status === 202) {
          console.log('Transcription still in progress, waiting...');
          await new Promise(resolve => setTimeout(resolve, delay));
          continue;
        }

        // Wait before next attempt
        await new Promise(resolve => setTimeout(resolve, delay));
      } catch (error: any) {
        console.error('Error polling transcription result:', error);
        if (error.response?.status === 202) {
          console.log('Transcription still in progress, waiting...');
          await new Promise(resolve => setTimeout(resolve, delay));
          continue;
        }
        throw new Error(error.response?.data?.error || 'Không thể lấy kết quả chuyển đổi. Vui lòng thử lại.');
      }
    }

    throw new Error('Hết thời gian chờ kết quả chuyển đổi');
  }
}; 
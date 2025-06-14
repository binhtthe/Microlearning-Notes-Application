import axios, { AxiosError } from 'axios';
import { API_URL } from '@/API/URIB';

export interface AudioResponse {
  presignedUrl: string;
  fileKey: string;
}

export interface ConvertResponse {
  text?: string;
  jobId?: string;
  error?: string;
}

export interface ErrorResponse {
  error: string;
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
        fileKey: fileKey
      }, {
        headers: {
          'Content-Type': 'application/json'
        }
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
    } catch (error) {
      console.error('Error converting audio to text:', error);
      if (error instanceof AxiosError) {
        const errorMessage = error.response?.data?.error || error.message;
        throw new Error(errorMessage || 'Không thể chuyển đổi audio thành text. Vui lòng thử lại.');
      }
      throw new Error('Không thể chuyển đổi audio thành text. Vui lòng thử lại.');
    }
  },

  async pollTranscriptionResult(jobId: string): Promise<string> {
    const maxAttempts = 30; // 5 minutes total (10 seconds * 30)
    let attempts = 0;

    while (attempts < maxAttempts) {
      try {
        console.log(`Polling attempt ${attempts + 1}/${maxAttempts} for job ${jobId}`);
        const response = await axios.post<ConvertResponse>(`${API_URL}/notes/audio/convert`, {
          jobId: jobId
        }, {
          headers: {
            'Content-Type': 'application/json'
          }
        });

        if (response.data.text) {
          console.log('Received transcription result');
          return response.data.text;
        }

        // Wait 10 seconds before next attempt
        await new Promise(resolve => setTimeout(resolve, 10000));
        attempts++;
      } catch (error) {
        console.error('Error polling transcription result:', error);
        if (error instanceof AxiosError) {
          const errorMessage = error.response?.data?.error || error.message;
          throw new Error(errorMessage || 'Không thể lấy kết quả chuyển đổi. Vui lòng thử lại.');
        }
        throw new Error('Không thể lấy kết quả chuyển đổi. Vui lòng thử lại.');
      }
    }

    throw new Error('Hết thời gian chờ kết quả chuyển đổi. Vui lòng thử lại.');
  }
}; 
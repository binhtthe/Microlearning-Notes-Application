import axios, { AxiosError } from 'axios';
import { API_URL } from '@/API/URIB';

export interface AudioResponse {
  presignedUrl: string;
  fileKey: string;
  error?: string;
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
    } catch {
      return {
        presignedUrl: '',
        fileKey: '',
        error: 'Unable to get upload URL. Please try again.'
      };
    }
  },

  async uploadAudio(presignedUrl: string, file: File): Promise<{ success: boolean; message?: string }> {
    try {
      // Check for empty file
      if (file.size === 0) {
        return {
          success: false,
          message: 'The audio file is empty. Please record some content and try again.'
        };
      }

      // Check file format
      if (!file.type.startsWith('audio/')) {
        return {
          success: false,
          message: 'Invalid file format. Please ensure you are uploading an audio file.'
        };
      }

      console.log('Uploading audio file to S3...');
      await axios.put(presignedUrl, file, {
        headers: {
          'Content-Type': file.type
        }
      });
      console.log('Audio file uploaded successfully');
      return { success: true };
    } catch {
      return {
        success: false,
        message: 'Failed to upload audio file. Please check your connection and try again.'
      };
    }
  },

  async convertAudioToText(fileKey: string): Promise<{ text?: string; error?: string }> {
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

      if (response.data.error) {
        return { error: response.data.error };
      }

      if (response.data.jobId) {
        console.log('Transcription job started, polling for result...');
        return await this.pollTranscriptionResult(response.data.jobId);
      } else if (response.data.text) {
        if (!response.data.text.trim()) {
          return { error: 'No speech detected in the audio. Please ensure clear audio content and try again.' };
        }
        return { text: response.data.text };
      } else {
        return { error: 'No conversion result received. Please try again.' };
      }
    } catch (error) {
      if (error instanceof AxiosError) {
        const errorMessage = error.response?.data?.error || error.message;
        return { error: errorMessage || 'Failed to convert audio to text. Please try again.' };
      }
      return { error: 'Failed to convert audio to text. Please try again.' };
    }
  },

  async pollTranscriptionResult(jobId: string): Promise<{ text?: string; error?: string }> {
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

        if (response.data.error) {
          return { error: response.data.error };
        }

        if (response.data.text) {
          if (!response.data.text.trim()) {
            return { error: 'No speech detected in the audio. Please ensure clear audio content and try again.' };
          }
          console.log('Received transcription result');
          return { text: response.data.text };
        }

        // Wait 10 seconds before next attempt
        await new Promise(resolve => setTimeout(resolve, 10000));
        attempts++;
      } catch (error) {
        if (error instanceof AxiosError) {
          const errorMessage = error.response?.data?.error || error.message;
          return { error: errorMessage || 'Failed to retrieve conversion result. Please try again.' };
        }
        return { error: 'Failed to retrieve conversion result. Please try again.' };
      }
    }

    return { error: 'Conversion timeout. The process took longer than expected. Please try again.' };
  }
}; 
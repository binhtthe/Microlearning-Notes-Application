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
    const response = await axios.post(`${API_URL}/notes/audio/presigned-url`, {
      fileName
    });
    return response.data;
  },

  async uploadAudio(presignedUrl: string, file: File): Promise<void> {
    await axios.put(presignedUrl, file, {
      headers: {
        'Content-Type': file.type
      }
    });
  },

  async convertAudioToText(fileKey: string): Promise<string> {
    const response = await axios.post<ConvertResponse>(`${API_URL}/notes/audio/convert`, {
      fileKey
    });
    return response.data.text;
  }
}; 
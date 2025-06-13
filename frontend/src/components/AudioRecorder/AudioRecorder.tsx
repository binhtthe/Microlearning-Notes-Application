import React, { useState, useRef } from 'react';
import { audioUploadService } from '@/services/audioUploadService';
import { Mic, Square, Upload } from 'lucide-react';

interface AudioRecorderProps {
  onTextConverted?: (text: string) => void;
}

export const AudioRecorder: React.FC<AudioRecorderProps> = ({ onTextConverted }) => {
  const [isRecording, setIsRecording] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [hasRecordedAudio, setHasRecordedAudio] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);

  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mediaRecorder = new MediaRecorder(stream);
      mediaRecorderRef.current = mediaRecorder;
      audioChunksRef.current = [];
      setHasRecordedAudio(false);

      mediaRecorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          audioChunksRef.current.push(event.data);
        }
      };

      mediaRecorder.start();
      setIsRecording(true);
      setError(null);
    } catch (err) {
      setError('Failed to access microphone');
      console.error('Error accessing microphone:', err);
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop();
      mediaRecorderRef.current.stream.getTracks().forEach(track => track.stop());
      setIsRecording(false);
      setHasRecordedAudio(audioChunksRef.current.length > 0);
    }
  };

  const handleUpload = async () => {
    if (audioChunksRef.current.length === 0) {
      setError('No audio recorded');
      return;
    }

    setIsUploading(true);
    setError(null);

    try {
      // Create audio blob and convert to File
      const audioBlob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
      const fileName = `audio-${Date.now()}.webm`;
      const audioFile = new File([audioBlob], fileName, { type: 'audio/webm' });

      // Get presigned URL
      const presignedUrlResponse = await audioUploadService.getPresignedUrl(fileName);
      if (!presignedUrlResponse.success || !presignedUrlResponse.data) {
        throw new Error(presignedUrlResponse.message || 'Failed to get upload URL');
      }

      // Upload to S3
      const uploadSuccess = await audioUploadService.uploadAudioFile(
        audioFile,
        presignedUrlResponse.data.presignedUrl
      );

      if (!uploadSuccess) {
        throw new Error('Failed to upload audio file');
      }

      // Convert to text
      const convertResponse = await audioUploadService.convertAudioToText(
        presignedUrlResponse.data.fileKey
      );

      if (convertResponse.success && convertResponse.text) {
        onTextConverted?.(convertResponse.text);
        // Reset the recorded audio state after successful upload
        setHasRecordedAudio(false);
        audioChunksRef.current = [];
      } else {
        throw new Error(convertResponse.message || 'Failed to convert audio to text');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An error occurred');
      console.error('Error in upload process:', err);
    } finally {
      setIsUploading(false);
    }
  };

  return (
    <div className="flex flex-col items-center gap-4 p-4 bg-white rounded-lg shadow-md">
      <div className="flex items-center gap-4">
        <button
          onClick={isRecording ? stopRecording : startRecording}
          className={`p-3 rounded-full ${
            isRecording
              ? 'bg-red-500 hover:bg-red-600'
              : 'bg-blue-500 hover:bg-blue-600'
          } text-white transition-colors`}
          disabled={isUploading}
        >
          {isRecording ? <Square size={24} /> : <Mic size={24} />}
        </button>

        <button
          onClick={handleUpload}
          className={`p-3 rounded-full ${
            hasRecordedAudio
              ? 'bg-green-500 hover:bg-green-600'
              : 'bg-gray-300 cursor-not-allowed'
          } text-white transition-colors`}
          disabled={!hasRecordedAudio || isUploading}
        >
          <Upload size={24} />
        </button>
      </div>

      {error && (
        <p className="text-red-500 text-sm">{error}</p>
      )}

      {isUploading && (
        <p className="text-blue-500 text-sm">Processing audio...</p>
      )}

      {isRecording && (
        <p className="text-red-500 text-sm animate-pulse">Recording...</p>
      )}
    </div>
  );
}; 
import React, { useState, useRef, useCallback } from 'react';
import { Button } from '@/components/ui/Button';
import { Mic, Square, Loader2 } from 'lucide-react';
import { audioService } from '@/services/audioService';

interface AudioRecorderProps {
  onTextReceived: (text: string) => void;
  onLoadingChange: (isLoading: boolean) => void;
}

export const AudioRecorder: React.FC<AudioRecorderProps> = ({ onTextReceived, onLoadingChange }) => {
  const [isRecording, setIsRecording] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);

  const startRecording = useCallback(async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mediaRecorder = new MediaRecorder(stream);
      mediaRecorderRef.current = mediaRecorder;
      chunksRef.current = [];

      mediaRecorder.ondataavailable = (e) => {
        if (e.data.size > 0) {
          chunksRef.current.push(e.data);
        }
      };

      mediaRecorder.onstop = async () => {
        const audioBlob = new Blob(chunksRef.current, { type: 'audio/webm' });
        const fileName = `recording-${Date.now()}.webm`;
        const file = new File([audioBlob], fileName, { type: 'audio/webm' });

        try {
          setIsProcessing(true);
          onLoadingChange(true);

          // Get presigned URL
          const { presignedUrl, fileKey } = await audioService.getPresignedUrl(fileName);

          // Upload audio file
          await audioService.uploadAudio(presignedUrl, file);

          // Convert audio to text
          const text = await audioService.convertAudioToText(fileKey);
          onTextReceived(text);
        } catch (error) {
          console.error('Error processing audio:', error);
          if (error instanceof Error) {
            alert(error.message);
          } else {
            alert('Có lỗi xảy ra khi xử lý audio. Vui lòng thử lại.');
          }
        } finally {
          setIsProcessing(false);
          onLoadingChange(false);
        }

        // Stop all tracks
        stream.getTracks().forEach(track => track.stop());
      };

      mediaRecorder.start();
      setIsRecording(true);
    } catch (error) {
      console.error('Error starting recording:', error);
      if (error instanceof Error) {
        alert(error.message);
      } else {
        alert('Không thể truy cập microphone. Vui lòng kiểm tra quyền truy cập.');
      }
    }
  }, [onTextReceived, onLoadingChange]);

  const stopRecording = useCallback(() => {
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop();
      setIsRecording(false);
    }
  }, [isRecording]);

  return (
    <div className="flex items-center gap-2">
      {!isRecording ? (
        <Button
          onClick={startRecording}
          disabled={isProcessing}
          variant="outline"
          size="sm"
          className="h-10 w-10 p-0"
        >
          {isProcessing ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Mic className="h-4 w-4" />
          )}
        </Button>
      ) : (
        <Button
          onClick={stopRecording}
          variant="outline"
          size="sm"
          className="h-10 w-10 p-0"
        >
          <Square className="h-4 w-4" />
        </Button>
      )}
    </div>
  );
}; 
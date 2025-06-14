import React, { useState, useRef, useCallback } from 'react';
import { Button } from '@/components/ui/Button';
import { Mic, Square, Loader2 } from 'lucide-react';
import { audioService } from '@/services/audioService';
import { Toast } from '@/components/ui/Toast';

interface AudioRecorderProps {
  onTextReceived: (text: string) => void;
  onLoadingChange: (isLoading: boolean) => void;
}

export const AudioRecorder: React.FC<AudioRecorderProps> = ({ onTextReceived, onLoadingChange }) => {
  const [isRecording, setIsRecording] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' | 'info' } | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);

  const showToast = (message: string, type: 'success' | 'error' | 'info') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 5000); // Auto hide after 5 seconds
  };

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
          const { presignedUrl, fileKey, error: urlError } = await audioService.getPresignedUrl(fileName);
          if (urlError) {
            showToast(urlError, 'error');
            return;
          }

          // Upload audio file
          const uploadResult = await audioService.uploadAudio(presignedUrl, file);
          if (!uploadResult.success) {
            showToast(uploadResult.message || 'Failed to upload audio', 'error');
            return;
          }

          // Convert audio to text
          const result = await audioService.convertAudioToText(fileKey);
          if (result.error) {
            showToast(result.error, 'error');
          } else if (result.text) {
            onTextReceived(result.text);
            showToast('Audio successfully converted to text', 'success');
          }
        } catch {
          showToast('An error occurred while processing audio', 'error');
        } finally {
          setIsProcessing(false);
          onLoadingChange(false);
        }

        // Stop all tracks
        stream.getTracks().forEach(track => track.stop());
      };

      mediaRecorder.start();
      setIsRecording(true);
      showToast('Recording started', 'info');
    } catch {
      showToast('Unable to access microphone. Please check permissions.', 'error');
    }
  }, [onTextReceived, onLoadingChange]);

  const stopRecording = useCallback(() => {
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop();
      setIsRecording(false);
      showToast('Processing audio...', 'info');
    }
  }, [isRecording]);

  return (
    <>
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
      {toast && (
        <Toast
          message={toast.message}
          type={toast.type}
          onClose={() => setToast(null)}
        />
      )}
    </>
  );
}; 
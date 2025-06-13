import React, { useState, useRef } from 'react';
import { audioService } from '@/services/audioService';
import { Button } from '@/components/ui/Button';
import { Loader2, Mic, Square } from 'lucide-react';

interface AudioRecorderProps {
  onTextConverted: (text: string) => void;
}

export const AudioRecorder: React.FC<AudioRecorderProps> = ({ onTextConverted }) => {
  const [isRecording, setIsRecording] = useState(false);
  const [isConverting, setIsConverting] = useState(false);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);

  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mediaRecorder = new MediaRecorder(stream);
      mediaRecorderRef.current = mediaRecorder;
      audioChunksRef.current = [];

      mediaRecorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          audioChunksRef.current.push(event.data);
        }
      };

      mediaRecorder.onstop = async () => {
        const audioBlob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
        await handleAudioUpload(audioBlob);
      };

      mediaRecorder.start();
      setIsRecording(true);
    } catch (error) {
      console.error('Error accessing microphone:', error);
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop();
      setIsRecording(false);
    }
  };

  const handleAudioUpload = async (audioBlob: Blob) => {
    try {
      setIsConverting(true);
      const fileName = `recording-${Date.now()}.webm`;
      const file = new File([audioBlob], fileName, { type: 'audio/webm' });

      // Get presigned URL and upload audio
      const { presignedUrl, fileKey } = await audioService.getPresignedUrl(fileName);
      await audioService.uploadAudio(presignedUrl, file);

      // Convert audio to text
      const text = await audioService.convertAudioToText(fileKey);
      onTextConverted(text);
    } catch (error) {
      console.error('Error processing audio:', error);
    } finally {
      setIsConverting(false);
    }
  };

  return (
    <div className="flex items-center gap-2">
      <Button
        onClick={isRecording ? stopRecording : startRecording}
        disabled={isConverting}
        variant={isRecording ? "primary" : "secondary"}
      >
        {isConverting ? (
          <Loader2 className="h-4 w-4 animate-spin" />
        ) : isRecording ? (
          <Square className="h-4 w-4" />
        ) : (
          <Mic className="h-4 w-4" />
        )}
        <span className="ml-2">
          {isConverting ? 'Converting...' : isRecording ? 'Stop Recording' : 'Start Recording'}
        </span>
      </Button>
    </div>
  );
}; 
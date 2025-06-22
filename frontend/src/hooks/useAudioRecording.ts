"use client";

import { useState, useRef, useCallback } from "react";
import { Editor } from '@tiptap/core';

/**
 * Custom hook for managing audio recording and transcription
 */
export function useAudioRecording() {
  const [isRecording, setIsRecording] = useState(false);
  const [transcript, setTranscript] = useState("");
  
  const audioContextRef = useRef<AudioContext | null>(null);
  const wsRef = useRef<WebSocket | null>(null);
  const workletNodeRef = useRef<AudioWorkletNode | null>(null);

  const startRecording = useCallback(async (editor: Editor | null) => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const audioContext = new AudioContext({ sampleRate: 16000 });
      audioContextRef.current = audioContext;

      await audioContext.audioWorklet.addModule("/audio-processor.js");
      const source = audioContext.createMediaStreamSource(stream);
      const workletNode = new AudioWorkletNode(audioContext, "pcm-processor");
      workletNodeRef.current = workletNode;

      const ws = new WebSocket("wss://api.micro-notes.xyz/ws/transcribe");
      ws.binaryType = "arraybuffer";
      wsRef.current = ws;

      ws.onopen = () => {
        console.log("WebSocket connected");

        // When ws is open, start transmitting data
        workletNode.port.onmessage = (event) => {
          if (ws.readyState === WebSocket.OPEN) {
            ws.send(event.data);
          }
        };

        source.connect(workletNode).connect(audioContext.destination);
        setIsRecording(true);
      };

      ws.onmessage = (event) => {
        const message = JSON.parse(event.data);
        console.log("[Transcript]", message);
        if (editor && message.transcript) {
          const updated = transcript + message.transcript + " ";
          setTranscript(updated);
          editor.commands.insertContent(message.transcript + " ");
        }
      };

      ws.onerror = (err) => {
        console.error("WebSocket error:", err);
      };

      ws.onclose = () => {
        console.warn("WebSocket closed");
      };
    } catch (error) {
      console.error("Error starting recording:", error);
    }
  }, [transcript]);

  const stopRecording = useCallback(() => {
    if (audioContextRef.current) {
      audioContextRef.current.close();
      audioContextRef.current = null;
    }
    if (wsRef.current) {
      wsRef.current.close();
      wsRef.current = null;
    }
    setIsRecording(false);
  }, []);

  const toggleRecording = useCallback((editor: Editor | null) => {
    if (isRecording) {
      stopRecording();
    } else {
      startRecording(editor);
    }
  }, [isRecording, startRecording, stopRecording]);

  return {
    isRecording,
    transcript,
    startRecording,
    stopRecording,
    toggleRecording,
  };
}

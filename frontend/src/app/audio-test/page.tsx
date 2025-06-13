'use client';

import React, { useState } from 'react';
import { AudioRecorder } from '@/components/AudioRecorder';
import { Card } from '@/components/ui/Card';

export default function AudioTestPage() {
  const [convertedText, setConvertedText] = useState<string>('');
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const handleTextConverted = (text: string) => {
    setIsLoading(false);
    if (text) {
      setConvertedText(prevText => {
        const newText = prevText ? `${prevText}\n${text}` : text;
        return newText;
      });
    }
  };

  const handleError = (errorMessage: string) => {
    setIsLoading(false);
    setError(errorMessage);
  };

  return (
    <div className="container mx-auto p-4">
      <Card className="p-6">
        <h1 className="text-2xl font-bold mb-4">Audio to Text Test</h1>
        <div className="mb-4">
          <AudioRecorder 
            onTextConverted={handleTextConverted} 
            onError={handleError}
            onLoadingChange={setIsLoading}
          />
        </div>
        {isLoading && (
          <div className="mt-4 p-4 bg-blue-50 rounded-lg">
            <p className="text-blue-600">Converting audio to text...</p>
          </div>
        )}
        {error && (
          <div className="mt-4 p-4 bg-red-50 rounded-lg">
            <p className="text-red-600">{error}</p>
          </div>
        )}
        {convertedText && (
          <div className="mt-4">
            <h2 className="text-lg font-semibold mb-2">Converted Text:</h2>
            <div className="p-4 bg-gray-50 rounded-lg">
              <p className="whitespace-pre-wrap">{convertedText}</p>
            </div>
          </div>
        )}
      </Card>
    </div>
  );
} 
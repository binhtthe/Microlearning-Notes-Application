'use client';

import React, { useState } from 'react';
import { AudioRecorder } from '@/components/AudioRecorder';
import { Card } from '@/components/ui/Card';

export default function AudioTestPage() {
  const [convertedText, setConvertedText] = useState<string>('');

  const handleTextConverted = (text: string) => {
    setConvertedText(prevText => {
      const newText = prevText ? `${prevText}\n${text}` : text;
      return newText;
    });
  };

  return (
    <div className="container mx-auto p-4">
      <Card className="p-6">
        <h1 className="text-2xl font-bold mb-4">Audio to Text Test</h1>
        <div className="mb-4">
          <AudioRecorder onTextConverted={handleTextConverted} />
        </div>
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
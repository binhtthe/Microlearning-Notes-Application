'use client';

import { useState } from 'react';
import { AudioRecorder } from '@/components/AudioRecorder';

export default function AudioTestPage() {
    const [text, setText] = useState('');
    const [isLoading, setIsLoading] = useState(false);

    const handleTextReceived = (newText: string) => {
        setText(newText);
    };

    return (
        <div className="container mx-auto p-4">
            <h1 className="text-2xl font-bold mb-4">Audio Test</h1>
            <div className="mb-4">
                <AudioRecorder 
                    onTextReceived={handleTextReceived}
                    onLoadingChange={setIsLoading}
                />
            </div>
            {isLoading && (
                <div className="text-gray-600 mb-4">
                    Đang xử lý audio...
                </div>
            )}
            {text && (
                <div className="mt-4">
                    <h2 className="text-xl font-semibold mb-2">Kết quả:</h2>
                    <p className="whitespace-pre-wrap">{text}</p>
                </div>
            )}
        </div>
    );
} 
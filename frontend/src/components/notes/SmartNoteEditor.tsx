"use client";

import { useState, useEffect, useRef } from 'react';

interface Atom {
  id: string;
  content: string;
  importance: number;
  difficulty: number;
  tags?: string[];
}

interface SmartNoteEditorProps {
  value: string;
  onChange: (value: string) => void;
  onAtomDetected?: (potentialAtom: string, position: number) => void;
  extractedAtoms: Atom[];
  className?: string;
}

interface DetectedConcept {
  text: string;
  start: number;
  end: number;
  confidence: number;
  type: 'definition' | 'concept' | 'formula' | 'example';
}

export default function SmartNoteEditor({ 
  value, 
  onChange, 
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  onAtomDetected,
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  extractedAtoms,
  className = ""
}: SmartNoteEditorProps) {
  const [detectedConcepts, setDetectedConcepts] = useState<DetectedConcept[]>([]);
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const [cursorPosition, setCursorPosition] = useState(0);
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const [writingStats, setWritingStats] = useState({
    wordCount: 0,
    conceptCount: 0,
    readingTime: 0,
    complexity: 'Medium'
  });
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  // Real-time concept detection
  useEffect(() => {
    const detectConcepts = () => {
      if (!value) {
        setDetectedConcepts([]);
        return;
      }

      const concepts: DetectedConcept[] = [];
      
      // Simple concept detection patterns
      const patterns = [
        { regex: /\b[A-Z][a-z]+ (?:is|are|means?|refers? to|defined as)\b[^.!?]*[.!?]/g, type: 'definition' as const },
        { regex: /\b(?:concept|principle|theory|law|rule)\b[^.!?]*[.!?]/gi, type: 'concept' as const },
        { regex: /\b(?:formula|equation|calculation)\b[^.!?]*[.!?]/gi, type: 'formula' as const },
        { regex: /\b(?:for example|such as|like|including)\b[^.!?]*[.!?]/gi, type: 'example' as const }
      ];

      patterns.forEach(pattern => {
        let match;
        while ((match = pattern.regex.exec(value)) !== null) {
          concepts.push({
            text: match[0],
            start: match.index,
            end: match.index + match[0].length,
            confidence: Math.random() * 0.4 + 0.6, // 60-100%
            type: pattern.type
          });
        }
      });

      setDetectedConcepts(concepts);
    };

    const timeoutId = setTimeout(detectConcepts, 500);
    return () => clearTimeout(timeoutId);
  }, [value]);

  // Update writing statistics
  useEffect(() => {
    const words = value.trim().split(/\s+/).filter(word => word.length > 0);
    const readingTime = Math.ceil(words.length / 200); // 200 WPM average
    
    let complexity = 'Simple';
    if (words.length > 100) complexity = 'Medium';
    if (words.length > 300) complexity = 'Complex';
    
    setWritingStats({
      wordCount: words.length,
      conceptCount: detectedConcepts.length,
      readingTime,
      complexity
    });
  }, [value, detectedConcepts]);

  const handleTextChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const newValue = e.target.value;
    onChange(newValue);
    setCursorPosition(e.target.selectionStart);
  };

  return (
    <div className={`relative ${className}`}>
      {/* Main Editor */}
      <div className="relative">
        <textarea
          ref={textareaRef}
          className="w-full h-64 p-4 border-0 rounded-none resize-none focus:outline-none focus:ring-0 focus-visible:outline-none"
          placeholder="Start writing your notes..."
          value={value}
          onChange={handleTextChange}
          onSelect={(e) => setCursorPosition((e.target as HTMLTextAreaElement).selectionStart)}
          style={{ outline: 'none' }}
        />
        
        {/* Concept Highlights Overlay */}
        <div className="absolute inset-0 pointer-events-none p-4 font-mono text-transparent whitespace-pre-wrap overflow-hidden">
          {false && detectedConcepts.map((concept, index) => (
            <span
              key={index}
              className="relative"
              style={{
                position: 'absolute',
                left: `${4 + (concept.start * 0.6)}px`, // Approximate character width
                top: `${16 + Math.floor(concept.start / 80) * 24}px`, // Approximate line height
                width: `${(concept.end - concept.start) * 0.6}px`,
                height: '20px',
                backgroundColor: 'rgba(59, 130, 246, 0.1)',
                border: '1px solid rgba(59, 130, 246, 0.3)',
                borderRadius: '2px'
              }}
            />
          ))}
        </div>
      </div>
    </div>
  );
}

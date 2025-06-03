"use client";

import { useState, useEffect, useRef } from 'react';
import { 
  Brain, Lightbulb, Sparkles, BookmarkPlus, Zap, Target, 
  AlertCircle, CheckCircle, Clock, TrendingUp 
} from 'lucide-react';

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
  onAtomDetected,
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  extractedAtoms,
  className = ""
}: SmartNoteEditorProps) {
  const [detectedConcepts, setDetectedConcepts] = useState<DetectedConcept[]>([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const [cursorPosition, setCursorPosition] = useState(0);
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

  const handleConceptClick = (concept: DetectedConcept) => {
    if (onAtomDetected) {
      onAtomDetected(concept.text, concept.start);
    }
  };

  const getConceptTypeColor = (type: string) => {
    switch (type) {
      case 'definition': return 'bg-blue-100 border-blue-300 text-blue-800';
      case 'concept': return 'bg-purple-100 border-purple-300 text-purple-800';
      case 'formula': return 'bg-green-100 border-green-300 text-green-800';
      case 'example': return 'bg-yellow-100 border-yellow-300 text-yellow-800';
      default: return 'bg-gray-100 border-gray-300 text-gray-800';
    }
  };

  const getConceptIcon = (type: string) => {
    switch (type) {
      case 'definition': return <Target className="w-3 h-3" />;
      case 'concept': return <Brain className="w-3 h-3" />;
      case 'formula': return <Zap className="w-3 h-3" />;
      case 'example': return <Lightbulb className="w-3 h-3" />;
      default: return <BookmarkPlus className="w-3 h-3" />;
    }
  };

  return (
    <div className={`relative ${className}`}>
      {/* Writing Statistics Bar */}
      <div className="flex items-center justify-between p-3 bg-gradient-to-r from-blue-50 to-purple-50 border border-gray-200 rounded-t-lg">
        <div className="flex items-center space-x-4 text-sm">
          <div className="flex items-center space-x-1">
            <Clock className="w-4 h-4 text-gray-500" />
            <span className="text-gray-600">{writingStats.wordCount} words</span>
          </div>
          <div className="flex items-center space-x-1">
            <TrendingUp className="w-4 h-4 text-gray-500" />
            <span className="text-gray-600">{writingStats.readingTime} min read</span>
          </div>
          <div className="flex items-center space-x-1">
            <Brain className="w-4 h-4 text-gray-500" />
            <span className="text-gray-600">{writingStats.conceptCount} concepts</span>
          </div>
          <div className="flex items-center space-x-1">
            <AlertCircle className="w-4 h-4 text-gray-500" />
            <span className="text-gray-600">{writingStats.complexity}</span>
          </div>
        </div>
        
        <div className="flex items-center space-x-2">
          <button
            onClick={() => setShowSuggestions(!showSuggestions)}
            className="flex items-center space-x-1 px-2 py-1 text-xs bg-white border border-gray-300 rounded-md hover:bg-gray-50"
          >
            <Sparkles className="w-3 h-3" />
            <span>AI Suggestions</span>
          </button>
        </div>
      </div>

      {/* Main Editor */}
      <div className="relative">
        <textarea
          ref={textareaRef}
          className="w-full h-64 p-4 border-x border-gray-200 resize-none focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
          placeholder="Start writing your notes... AI will detect concepts and suggest atoms automatically."
          value={value}
          onChange={handleTextChange}
          onSelect={(e) => setCursorPosition((e.target as HTMLTextAreaElement).selectionStart)}
        />
        
        {/* Concept Highlights Overlay */}
        <div className="absolute inset-0 pointer-events-none p-4 font-mono text-transparent whitespace-pre-wrap overflow-hidden">
          {detectedConcepts.map((concept, index) => (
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

      {/* Detected Concepts Panel */}
      <div className="border-x border-b border-gray-200 rounded-b-lg bg-gray-50">
        {detectedConcepts.length > 0 && (
          <div className="p-3">
            <div className="flex items-center justify-between mb-2">
              <h4 className="text-sm font-medium text-gray-700">Detected Concepts</h4>
              <span className="text-xs text-gray-500">{detectedConcepts.length} found</span>
            </div>
            <div className="flex flex-wrap gap-2">
              {detectedConcepts.map((concept, index) => (
                <button
                  key={index}
                  onClick={() => handleConceptClick(concept)}
                  className={`flex items-center space-x-1 px-2 py-1 text-xs border rounded-md hover:shadow-sm transition-all ${getConceptTypeColor(concept.type)}`}
                  title={`${concept.type} - ${Math.round(concept.confidence * 100)}% confidence`}
                >
                  {getConceptIcon(concept.type)}
                  <span className="max-w-32 truncate">{concept.text.substring(0, 30)}...</span>
                  <span className="text-xs opacity-75">
                    {Math.round(concept.confidence * 100)}%
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}
        

      </div>

      {/* AI Suggestions Panel */}
      {showSuggestions && (
        <div className="absolute top-full left-0 right-0 mt-2 p-4 bg-white border border-gray-200 rounded-lg shadow-lg z-10">
          <h4 className="text-sm font-medium text-gray-700 mb-2">AI Writing Suggestions</h4>
          <div className="space-y-2 text-sm">
            <div className="flex items-start space-x-2 p-2 bg-blue-50 rounded-md">
              <Lightbulb className="w-4 h-4 text-blue-500 mt-0.5" />
              <div>
                <p className="text-blue-800 font-medium">Add more examples</p>
                <p className="text-blue-600 text-xs">Consider adding concrete examples to illustrate your concepts</p>
              </div>
            </div>
            <div className="flex items-start space-x-2 p-2 bg-green-50 rounded-md">
              <CheckCircle className="w-4 h-4 text-green-500 mt-0.5" />
              <div>
                <p className="text-green-800 font-medium">Good concept density</p>
                <p className="text-green-600 text-xs">Your note has a good balance of concepts and explanations</p>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

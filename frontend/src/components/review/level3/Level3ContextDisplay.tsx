import React, { useState } from 'react';
import { ChevronDown, ChevronUp, BookOpen, Target, Lightbulb } from 'lucide-react';

interface RAGContextData {
  relevantContent: string;
  sourceSection: string;
  confidenceScore: number;
  keyPoints: string[];
  relatedConcepts: string[];
}

interface Level3ContextDisplayProps {
  context: RAGContextData;
  atomContent: string;
  isLoading?: boolean;
}

export function Level3ContextDisplay({ 
  context, 
  atomContent, 
  isLoading = false 
}: Level3ContextDisplayProps) {
  const [isExpanded, setIsExpanded] = useState(false);
  const [showFullContext, setShowFullContext] = useState(false);

  if (isLoading) {
    return (
      <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 mb-6">
        <div className="flex items-center space-x-2 mb-3">
          <div className="w-5 h-5 bg-blue-200 rounded animate-pulse"></div>
          <div className="h-4 bg-blue-200 rounded w-32 animate-pulse"></div>
        </div>
        <div className="space-y-2">
          <div className="h-3 bg-blue-200 rounded w-full animate-pulse"></div>
          <div className="h-3 bg-blue-200 rounded w-3/4 animate-pulse"></div>
          <div className="h-3 bg-blue-200 rounded w-1/2 animate-pulse"></div>
        </div>
      </div>
    );
  }

  const truncatedContent = context.relevantContent.length > 200 
    ? context.relevantContent.substring(0, 200) + '...'
    : context.relevantContent;

  return (
    <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 mb-6">
      {/* Header */}
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center space-x-2">
          <BookOpen className="w-5 h-5 text-blue-600" />
          <h3 className="font-semibold text-blue-900">Context from Your Notes</h3>
          <span className="text-xs bg-blue-200 text-blue-800 px-2 py-1 rounded-full">
            {Math.round(context.confidenceScore * 100)}% match
          </span>
        </div>
        <button
          onClick={() => setIsExpanded(!isExpanded)}
          className="text-blue-600 hover:text-blue-800 transition-colors"
        >
          {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
        </button>
      </div>

      {/* Source Section */}
      {context.sourceSection && (
        <div className="text-xs text-blue-700 mb-2 font-medium">
          From: {context.sourceSection}
        </div>
      )}

      {/* Relevant Content */}
      <div className="bg-white rounded-lg p-3 mb-3 border border-blue-100">
        <p className="text-sm text-gray-700 leading-relaxed">
          {showFullContext ? context.relevantContent : truncatedContent}
        </p>
        {context.relevantContent.length > 200 && (
          <button
            onClick={() => setShowFullContext(!showFullContext)}
            className="text-xs text-blue-600 hover:text-blue-800 mt-2 font-medium"
          >
            {showFullContext ? 'Show less' : 'Show more'}
          </button>
        )}
      </div>

      {/* Expanded Details */}
      {isExpanded && (
        <div className="space-y-3">
          {/* Key Points */}
          {context.keyPoints && context.keyPoints.length > 0 && (
            <div>
              <div className="flex items-center space-x-2 mb-2">
                <Target className="w-4 h-4 text-blue-600" />
                <h4 className="text-sm font-semibold text-blue-900">Key Points</h4>
              </div>
              <ul className="space-y-1">
                {context.keyPoints.map((point, index) => (
                  <li key={index} className="text-xs text-gray-700 flex items-start space-x-2">
                    <span className="w-1 h-1 bg-blue-400 rounded-full mt-2 flex-shrink-0"></span>
                    <span>{point}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Related Concepts */}
          {context.relatedConcepts && context.relatedConcepts.length > 0 && (
            <div>
              <div className="flex items-center space-x-2 mb-2">
                <Lightbulb className="w-4 h-4 text-blue-600" />
                <h4 className="text-sm font-semibold text-blue-900">Related Concepts</h4>
              </div>
              <div className="flex flex-wrap gap-1">
                {context.relatedConcepts.map((concept, index) => (
                  <span
                    key={index}
                    className="text-xs bg-blue-100 text-blue-800 px-2 py-1 rounded-full"
                  >
                    {concept}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Helper Text */}
      <div className="mt-3 pt-3 border-t border-blue-200">
        <p className="text-xs text-blue-700">
          💡 This context shows which part of your notes relates to the concept you're reviewing. 
          Use it to understand the broader picture when answering the application question.
        </p>
      </div>
    </div>
  );
}

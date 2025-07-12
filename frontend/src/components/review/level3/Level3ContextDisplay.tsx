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
  isCompact?: boolean;
}

export function Level3ContextDisplay({
  context,
  atomContent,
  isLoading = false,
  isCompact = false
}: Level3ContextDisplayProps) {
  const [isExpanded, setIsExpanded] = useState(!isCompact);
  const [showFullContext, setShowFullContext] = useState(false);

  if (isLoading) {
    return (
      <div className={`bg-[var(--primary-light)] border border-[var(--border)] rounded-lg p-4 ${isCompact ? '' : 'mb-6'}`}>
        <div className="flex items-center space-x-2 mb-3">
          <div className="w-5 h-5 bg-[var(--muted-light)] rounded animate-pulse"></div>
          <div className="h-4 bg-[var(--muted-light)] rounded w-32 animate-pulse"></div>
        </div>
        <div className="space-y-2">
          <div className="h-3 bg-[var(--muted-light)] rounded w-full animate-pulse"></div>
          <div className="h-3 bg-[var(--muted-light)] rounded w-3/4 animate-pulse"></div>
          <div className="h-3 bg-[var(--muted-light)] rounded w-1/2 animate-pulse"></div>
        </div>
      </div>
    );
  }

  const truncatedContent = context.relevantContent.length > (isCompact ? 150 : 200)
    ? context.relevantContent.substring(0, isCompact ? 150 : 200) + '...'
    : context.relevantContent;

  return (
    <div className={`h-full flex flex-col bg-white border border-gray-200 rounded-lg shadow-sm ${isCompact ? 'p-2' : 'p-3 mb-4'}`}>
      {/* Header */}
      <div className="flex items-center justify-between mb-2 flex-shrink-0 px-3 py-2 border-b border-gray-200 bg-gradient-to-r from-blue-100 to-cyan-100 -m-2 mb-2 rounded-t-lg">
        <div className="flex items-center space-x-2">
          <div className="w-3 h-3 bg-blue-200 rounded-md flex items-center justify-center">
            <BookOpen className="w-2 h-2 text-blue-700" />
          </div>
          <div>
            <h3 className="text-xs font-semibold text-blue-900">
              {isCompact ? 'Context' : 'Context from Notes'}
            </h3>
            {isCompact && (
              <p className="text-xs text-blue-700">
                {Math.round(context.confidenceScore * 100)}% • {context.sourceSection}
              </p>
            )}
          </div>
          {!isCompact && (
            <span className="text-xs bg-blue-200 text-blue-800 px-2 py-0.5 rounded-md font-medium">
              {Math.round(context.confidenceScore * 100)}%
            </span>
          )}
        </div>
        <button
          onClick={() => setIsExpanded(!isExpanded)}
          className="text-blue-700 hover:text-blue-800 transition-colors p-0.5 rounded-md hover:bg-blue-200"
        >
          {isExpanded ? <ChevronUp className="w-2.5 h-2.5" /> : <ChevronDown className="w-2.5 h-2.5" />}
        </button>
      </div>

      {/* Source Section */}
      {context.sourceSection && !isCompact && (
        <div className="text-xs text-gray-700 mb-1 font-medium bg-gray-100 px-2 py-0.5 rounded-md flex-shrink-0">
          Source: {context.sourceSection}
        </div>
      )}

      {/* Relevant Content */}
      <div className="flex-1 bg-gray-50 rounded-lg p-2 mb-2 border border-gray-200 min-h-0 flex flex-col">
        <p className={`text-gray-700 leading-relaxed text-xs flex-1 ${showFullContext ? '' : 'line-clamp-4'}`}>
          {showFullContext ? context.relevantContent : truncatedContent}
        </p>
        {context.relevantContent.length > (isCompact ? 80 : 120) && (
          <button
            onClick={() => setShowFullContext(!showFullContext)}
            className="text-xs text-gray-600 hover:text-gray-800 mt-1 font-medium bg-gray-200 px-1.5 py-0.5 rounded-md transition-colors self-start flex-shrink-0"
          >
            {showFullContext ? 'Less' : 'More'}
          </button>
        )}
      </div>

      {/* Expanded Details */}
      {isExpanded && (
        <div className="space-y-1.5 flex-shrink-0">
          {/* Key Points */}
          {context.keyPoints && context.keyPoints.length > 0 && (
            <div className="bg-gray-50 rounded-lg p-1.5 border border-gray-200">
              <div className="flex items-center space-x-1 mb-1">
                <div className="w-2.5 h-2.5 bg-gray-200 rounded-md flex items-center justify-center">
                  <Target className="w-1.5 h-1.5 text-gray-600" />
                </div>
                <h4 className="text-xs font-semibold text-gray-800">Key Points</h4>
              </div>
              <ul className="space-y-0.5">
                {context.keyPoints.map((point, index) => (
                  <li key={index} className="text-xs text-gray-700 flex items-start space-x-1">
                    <span className="w-0.5 h-0.5 bg-gray-500 rounded-full mt-1.5 flex-shrink-0"></span>
                    <span className="leading-relaxed">{point}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Related Concepts */}
          {context.relatedConcepts && context.relatedConcepts.length > 0 && (
            <div className="bg-gray-50 rounded-lg p-1.5 border border-gray-200">
              <div className="flex items-center space-x-1 mb-1">
                <div className="w-2.5 h-2.5 bg-gray-200 rounded-md flex items-center justify-center">
                  <Lightbulb className="w-1.5 h-1.5 text-gray-600" />
                </div>
                <h4 className="text-xs font-semibold text-gray-800">Related</h4>
              </div>
              <div className="flex flex-wrap gap-0.5">
                {context.relatedConcepts.map((concept, index) => (
                  <span
                    key={index}
                    className="text-xs bg-gray-200 text-gray-700 px-1 py-0.5 rounded-md font-medium"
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
      {!isCompact && (
        <div className="mt-1.5 pt-1.5 border-t border-gray-200 flex-shrink-0">
          <div className="flex items-start space-x-1 p-1.5 bg-gray-100 rounded-lg">
            <div className="text-gray-600 text-xs">💡</div>
            <p className="text-xs text-gray-700 leading-relaxed">
              Use this context to inform your response and show how concepts apply practically.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}

import React, { useState, useEffect } from 'react';
import { UnifiedQuestionData } from '@/hooks/useUnifiedSession';

// Use the unified question data type
type Level1QuestionData = UnifiedQuestionData;

interface QuestionContentRendererProps {
  currentQuestion: Level1QuestionData;
  selectedAnswer: string;
  setSelectedAnswer: (answer: string) => void;
  showFlashcardBack: boolean;
  setShowFlashcardBack: (show: boolean) => void;
  hasAnswered: boolean;
  currentAttempt: number;
  maxAttempts: number;
  onFlashcardAnswer: (remembered: boolean) => void;
  onSubmitAnswer?: (answer?: string) => void;
}

export function QuestionContentRenderer({
  currentQuestion,
  selectedAnswer,
  setSelectedAnswer,
  showFlashcardBack,
  setShowFlashcardBack,
  hasAnswered,
  currentAttempt,
  maxAttempts,
  onFlashcardAnswer,
  onSubmitAnswer
}: QuestionContentRendererProps) {
  if (!currentQuestion) return null;

  console.log('🎨 Frontend: Rendering question content for type:', currentQuestion.questionType);
  console.log('📝 Frontend: Current question object:', currentQuestion);

  switch (currentQuestion.questionType) {
    case 'multiple_choice':
      return (
        <div className="space-y-4">
          <div className="space-y-3">
            {currentQuestion.options?.map((option, index) => {
              // Cycle through colors for variety
              const colorIndex = index % 4;
              const colors = [
                { border: 'border-violet-400', bg: 'bg-violet-50', hover: 'hover:border-violet-300', radio: 'border-violet-500 bg-violet-500', text: 'text-violet-600' },
                { border: 'border-blue-400', bg: 'bg-blue-50', hover: 'hover:border-blue-300', radio: 'border-blue-500 bg-blue-500', text: 'text-blue-600' },
                { border: 'border-indigo-400', bg: 'bg-indigo-50', hover: 'hover:border-indigo-300', radio: 'border-indigo-500 bg-indigo-500', text: 'text-indigo-600' },
                { border: 'border-purple-400', bg: 'bg-purple-50', hover: 'hover:border-purple-300', radio: 'border-purple-500 bg-purple-500', text: 'text-purple-600' }
              ];
              const color = colors[colorIndex];

              return (
                <button
                  key={index}
                  onClick={() => setSelectedAnswer(option)}
                  disabled={hasAnswered || currentAttempt > maxAttempts}
                  className={`w-full p-4 text-left rounded-xl border-2 transition-all duration-200 shadow-sm hover:shadow-md ${
                    selectedAnswer === option
                      ? `${color.border} ${color.bg} shadow-lg transform scale-[1.02]`
                      : `border-gray-300 ${color.hover} bg-white`
                  } ${hasAnswered || currentAttempt > maxAttempts ? 'opacity-60 cursor-not-allowed' : 'cursor-pointer hover:bg-gray-25'}`}
                >
                  <div className="flex items-center space-x-4">
                    <div className={`w-5 h-5 rounded-full border-2 flex items-center justify-center transition-all duration-200 ${
                      selectedAnswer === option
                        ? color.radio
                        : 'border-gray-400'
                    }`}>
                      {selectedAnswer === option && (
                        <div className="w-2.5 h-2.5 bg-white rounded-full" />
                      )}
                    </div>
                    <span className={`text-[var(--foreground)] font-medium ${
                      selectedAnswer === option ? color.text : ''
                    }`}>
                      {option}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
          
          {/* Submit Button for Multiple Choice */}
          {!hasAnswered && selectedAnswer && onSubmitAnswer && (
            <div className="text-center pt-4 border-t border-gray-200">
              <button
                onClick={() => onSubmitAnswer()}
                className="px-6 py-3 bg-purple-600 text-white rounded-xl hover:bg-purple-700 transition-colors font-medium shadow-sm"
              >
                Submit Answer
              </button>
            </div>
          )}
        </div>
      );

    case 'true_false':
      return (
        <div className="space-y-4">
          <div className="space-y-3">
            {['True', 'False'].map((option) => {
              // Different colors for True (green-ish) and False (red-ish) for better UX
              const colors = {
                'True': { border: 'border-emerald-400', bg: 'bg-emerald-50', hover: 'hover:border-emerald-300', text: 'text-emerald-600' },
                'False': { border: 'border-rose-400', bg: 'bg-rose-50', hover: 'hover:border-rose-300', text: 'text-rose-600' }
              };
              const color = colors[option as keyof typeof colors];

              return (
                <button
                  key={option}
                  onClick={() => setSelectedAnswer(option.toLowerCase())}
                  disabled={hasAnswered || currentAttempt > maxAttempts}
                  className={`w-full p-4 text-center rounded-xl border-2 transition-all duration-200 shadow-sm hover:shadow-md ${
                    selectedAnswer === option.toLowerCase()
                      ? `${color.border} ${color.bg} shadow-lg transform scale-[1.02]`
                      : `border-gray-300 ${color.hover} bg-white`
                  } ${hasAnswered || currentAttempt > maxAttempts ? 'opacity-60 cursor-not-allowed' : 'cursor-pointer hover:bg-gray-25'}`}
                >
                  <span className={`text-lg font-medium ${
                    selectedAnswer === option.toLowerCase()
                      ? color.text
                      : 'text-[var(--foreground)]'
                  }`}>
                    {option}
                  </span>
                </button>
              );
            })}
          </div>
          
          {/* Submit Button for True/False */}
          {!hasAnswered && selectedAnswer && onSubmitAnswer && (
            <div className="text-center pt-4 border-t border-gray-200">
              <button
                onClick={() => onSubmitAnswer()}
                className="px-6 py-3 bg-purple-600 text-white rounded-xl hover:bg-purple-700 transition-colors font-medium shadow-sm"
              >
                Submit Answer
              </button>
            </div>
          )}
        </div>
      );

    case 'fill_in_blank':
      return (
        <div className="space-y-4">
          <input
            type="text"
            value={selectedAnswer}
            onChange={(e) => setSelectedAnswer(e.target.value)}
            disabled={hasAnswered || currentAttempt > maxAttempts}
            placeholder="Type your answer here..."
            className="w-full p-4 border-2 border-gray-300 rounded-xl focus:border-purple-400 focus:outline-none text-[var(--foreground)] bg-white shadow-sm transition-all duration-200 focus:shadow-md disabled:opacity-60 disabled:cursor-not-allowed focus:bg-purple-25"
          />
          
          {/* Submit Button for Fill in Blank */}
          {!hasAnswered && selectedAnswer && selectedAnswer.trim() && onSubmitAnswer && (
            <div className="text-center pt-4 border-t border-gray-200">
              <button
                onClick={() => onSubmitAnswer()}
                className="px-6 py-3 bg-purple-600 text-white rounded-xl hover:bg-purple-700 transition-colors font-medium shadow-sm"
              >
                Submit Answer
              </button>
            </div>
          )}
        </div>
      );

    case 'flashcard':
      return (
        <div className="space-y-6">
          <div className="bg-white rounded-xl shadow-lg border-2 border-[var(--border)] p-8 min-h-[200px] flex items-center justify-center">
            {!showFlashcardBack ? (
              <div className="text-center">
                <h3 className="text-xl font-semibold text-[var(--foreground)] mb-6">
                  {currentQuestion.front || currentQuestion.question || currentQuestion.text}
                </h3>
                <div className="mt-4">
                  <button
                    onClick={() => setShowFlashcardBack(true)}
                    className="flex items-center space-x-2 mx-auto text-purple-500 hover:text-purple-600 transition-colors font-medium px-4 py-2 rounded-lg border-2 border-purple-200 hover:border-purple-300 hover:bg-purple-50"
                  >
                    <span>Show Answer</span>
                  </button>
                </div>
              </div>
            ) : (
              <div className="text-center">
                <h3 className="text-xl font-semibold text-[var(--foreground)] mb-6">
                  {currentQuestion.back || currentQuestion.correctAnswer}
                </h3>
                <div className="mt-6 flex space-x-4 justify-center">
                  <button
                    onClick={() => onFlashcardAnswer(false)}
                    disabled={hasAnswered || currentAttempt > maxAttempts}
                    className="px-6 py-3 text-white rounded-xl hover:shadow-xl hover:scale-105 transition-all duration-300 disabled:opacity-50 shadow-lg border relative overflow-hidden"
                    style={{
                      backgroundColor: '#e11d48',
                      borderColor: '#be123c',
                      boxShadow: '0 10px 25px rgba(225, 29, 72, 0.2)'
                    }}
                  >
                    <span className="relative z-10 font-medium">Didn&apos;t Remember</span>
                    <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white to-transparent opacity-0 hover:opacity-10 transition-opacity duration-300"></div>
                  </button>
                  <button
                    onClick={() => onFlashcardAnswer(true)}
                    disabled={hasAnswered || currentAttempt > maxAttempts}
                    className="px-6 py-3 text-white rounded-xl hover:shadow-xl hover:scale-105 transition-all duration-300 disabled:opacity-50 shadow-lg border relative overflow-hidden"
                    style={{
                      backgroundColor: '#059669',
                      borderColor: '#047857',
                      boxShadow: '0 10px 25px rgba(5, 150, 105, 0.2)'
                    }}
                  >
                    <span className="relative z-10 font-medium">Remembered</span>
                    <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white to-transparent opacity-0 hover:opacity-10 transition-opacity duration-300"></div>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      );

    case 'matching':
      const pairs = currentQuestion.pairs || (currentQuestion.metadata as { originalQuestionData?: { pairs?: { term: string; description: string; }[] } })?.originalQuestionData?.pairs || [];
      return <MatchingQuestion
        currentQuestion={currentQuestion}
        hasAnswered={hasAnswered}
        currentAttempt={currentAttempt}
        maxAttempts={maxAttempts}
        setSelectedAnswer={setSelectedAnswer}
        pairs={pairs}
        onSubmitAnswer={onSubmitAnswer}
      />;

    default:
      return (
        <div className="text-center text-[var(--muted)]">
          Question type not supported: {currentQuestion.questionType}
        </div>
      );
  }
}

// Matching Question Component
interface MatchingQuestionProps {
  currentQuestion: Level1QuestionData;
  hasAnswered: boolean;
  currentAttempt: number;
  maxAttempts: number;
  setSelectedAnswer: (answer: string) => void;
  pairs: Array<{ term: string; description: string }>;
  onSubmitAnswer?: (answer?: string) => void;
}

function MatchingQuestion({
  currentQuestion,
  hasAnswered,
  currentAttempt,
  maxAttempts,
  setSelectedAnswer,
  pairs,
  onSubmitAnswer
}: MatchingQuestionProps) {
  const [selectedTerm, setSelectedTerm] = useState<number | null>(null);
  const [selectedDescription, setSelectedDescription] = useState<number | null>(null);
  const [matches, setMatches] = useState<{ [termIndex: number]: number }>({});
  const [shuffledDescriptions, setShuffledDescriptions] = useState<Array<{description: string, originalIndex: number}>>([]);
  const [isComplete, setIsComplete] = useState(false);
  const [showResults, setShowResults] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [dragStart, setDragStart] = useState<{x: number, y: number, termIndex: number} | null>(null);
  const [dragEnd, setDragEnd] = useState<{x: number, y: number} | null>(null);
  const [connectionLines, setConnectionLines] = useState<Array<{x1: number, y1: number, x2: number, y2: number, termIndex: string, descIndex: string}>>([]);

  // Initialize shuffled descriptions on component mount
  useEffect(() => {
    if (pairs && pairs.length > 0) {
      const descriptions = pairs.map((pair, index) => ({
        description: pair.description,
        originalIndex: index
      }));

      // Shuffle descriptions to make it challenging
      const shuffled = [...descriptions].sort(() => Math.random() - 0.5);
      setShuffledDescriptions(shuffled);
    }
  }, [pairs]);

  // Reset state when question changes
  useEffect(() => {
    setSelectedTerm(null);
    setSelectedDescription(null);
    setMatches({});
    setIsComplete(false);
    setShowResults(false);
    setConnectionLines([]);
  }, [currentQuestion]);

  // Update connection lines when matches change
  useEffect(() => {
    const updateConnectionLines = () => {
      const lines: Array<{x1: number, y1: number, x2: number, y2: number, termIndex: string, descIndex: string}> = [];

      Object.entries(matches).forEach(([termIndex, descIndex]) => {
        const termElement = document.getElementById(`term-${termIndex}`);
        const descElement = document.getElementById(`desc-${descIndex}`);
        const container = document.querySelector('.matching-container');

        if (termElement && descElement && container) {
          const termRect = termElement.getBoundingClientRect();
          const descRect = descElement.getBoundingClientRect();
          const containerRect = container.getBoundingClientRect();

          // Calculate exact border edge positions
          const x1 = termRect.right - containerRect.left;
          const y1 = termRect.top + termRect.height / 2 - containerRect.top;
          const x2 = descRect.left - containerRect.left;
          const y2 = descRect.top + descRect.height / 2 - containerRect.top;

          lines.push({
            x1,
            y1,
            x2,
            y2,
            termIndex,
            descIndex: descIndex.toString()
          });
        }
      });

      setConnectionLines(lines);
    };

    // Update immediately
    updateConnectionLines();

    // Update on window resize
    const handleResize = () => updateConnectionLines();
    window.addEventListener('resize', handleResize);

    // Update after a short delay to ensure DOM is updated
    const timeoutId = setTimeout(updateConnectionLines, 100);

    return () => {
      window.removeEventListener('resize', handleResize);
      clearTimeout(timeoutId);
    };
  }, [matches]);

  const handleTermMouseDown = (termIndex: number, event: React.MouseEvent) => {
    if (hasAnswered || isComplete) return;

    const rect = event.currentTarget.getBoundingClientRect();
    setDragStart({
      x: rect.right,
      y: rect.top + rect.height / 2,
      termIndex
    });
    setIsDragging(true);
    setSelectedTerm(termIndex);
    setSelectedDescription(null);
  };

  const handleMouseMove = (event: React.MouseEvent) => {
    if (isDragging && dragStart) {
      setDragEnd({
        x: event.clientX,
        y: event.clientY
      });
    }
  };

  const handleMouseUp = () => {
    setIsDragging(false);
    setDragStart(null);
    setDragEnd(null);
  };

  const handleTermClick = (termIndex: number) => {
    if (hasAnswered || isComplete) return;

    if (selectedTerm === termIndex) {
      setSelectedTerm(null); // Deselect if clicking the same term
    } else {
      setSelectedTerm(termIndex);
      setSelectedDescription(null); // Clear description selection
    }
  };

  const handleDescriptionClick = (shuffledIndex: number) => {
    if (hasAnswered || isComplete) return;

    if (selectedDescription === shuffledIndex) {
      setSelectedDescription(null); // Deselect if clicking the same description
    } else {
      setSelectedDescription(shuffledIndex);

      // If we have a term selected, create a match
      if (selectedTerm !== null) {
        createMatch(selectedTerm, shuffledIndex);
      }
    }
  };

  const handleDescriptionMouseUp = (shuffledIndex: number) => {
    if (hasAnswered || isComplete || !isDragging || selectedTerm === null) return;

    // Create match when dropping on description
    createMatch(selectedTerm, shuffledIndex);

    // End drag
    setIsDragging(false);
    setDragStart(null);
    setDragEnd(null);
  };

  const createMatch = (termIndex: number, descriptionIndex: number) => {
    const newMatches = { ...matches };
    newMatches[termIndex] = descriptionIndex;
    setMatches(newMatches);

    // Clear selections
    setSelectedTerm(null);
    setSelectedDescription(null);

    // Check if all matches are made
    if (Object.keys(newMatches).length === pairs?.length) {
      setIsComplete(true);
    }
  };

  const removeMatch = (termIndex: number) => {
    if (hasAnswered || isComplete) return;

    const newMatches = { ...matches };
    delete newMatches[termIndex];
    setMatches(newMatches);
    setIsComplete(false);
  };

  const submitAnswer = () => {
    console.log('🎯 Matching Question: Submit Matches button clicked');
    setShowResults(true);

    // Calculate correctness
    const correctMatches = pairs?.filter((_, termIndex) => {
      const matchedDescIndex = matches[termIndex];
      if (matchedDescIndex === undefined) return false;

      const matchedOriginalIndex = shuffledDescriptions[matchedDescIndex]?.originalIndex;
      return matchedOriginalIndex === termIndex;
    }).length || 0;

    const totalPairs = pairs?.length || 0;
    const isCorrect = correctMatches === totalPairs;

    console.log('🎯 Matching Question: Calculated results', {
      correctMatches,
      totalPairs,
      isCorrect,
      matches,
      pairs,
      shuffledDescriptions
    });

    // Debug each match
    pairs?.forEach((pair, termIndex) => {
      const matchedDescIndex = matches[termIndex];
      if (matchedDescIndex !== undefined) {
        const shuffledDesc = shuffledDescriptions[matchedDescIndex];
        const isCorrectMatch = shuffledDesc?.originalIndex === termIndex;

        console.log(`🔍 Term ${termIndex} (${pair.term}):`, {
          matchedDescIndex,
          shuffledDesc,
          expectedOriginalIndex: termIndex,
          actualOriginalIndex: shuffledDesc?.originalIndex,
          isCorrectMatch,
          expectedDescription: pair.description,
          actualDescription: shuffledDesc?.description,
          descriptionsMatch: pair.description === shuffledDesc?.description
        });
      }
    });

    // Create a detailed answer string for matching questions
    const matchingResults = pairs?.map((pair, termIndex) => {
      const matchedDescIndex = matches[termIndex];
      const isCorrectMatch = matchedDescIndex !== undefined &&
        shuffledDescriptions[matchedDescIndex]?.originalIndex === termIndex;

      return {
        term: pair.term,
        selectedDescription: matchedDescIndex !== undefined ? shuffledDescriptions[matchedDescIndex]?.description : 'No match',
        correctDescription: pair.description,
        isCorrect: isCorrectMatch
      };
    }) || [];

    // Create a comprehensive answer string that includes the matching results
    const answerValue = JSON.stringify({
      isCorrect,
      correctMatches,
      totalPairs,
      matches: matchingResults,
      summary: isCorrect ? 'All pairs matched correctly' : `${correctMatches}/${totalPairs} pairs matched correctly`
    });

    console.log('🎯 Matching Question: Generated answer value:', answerValue);

    // Set the selected answer for local state management
    setSelectedAnswer(answerValue);

    // Call the actual API submission if available, passing the calculated answer directly
    if (onSubmitAnswer) {
      console.log('🎯 Matching Question: Calling onSubmitAnswer with calculated answer');
      onSubmitAnswer(answerValue);
    } else {
      console.warn('🎯 Matching Question: onSubmitAnswer not available - API call will not be made');
    }
  };

  if (!pairs || pairs.length === 0) {
    return (
      <div className="text-center text-[var(--muted)]">
        No matching pairs available for this question
      </div>
    );
  }

  return (
    <div
      className="space-y-6 relative matching-container"
      onMouseMove={handleMouseMove}
      onMouseUp={handleMouseUp}
      onMouseLeave={handleMouseUp}
    >
      <div className="text-center mb-6">
        <p className="text-xs text-[var(--muted)] opacity-60 blur-[0.3px]">
          Drag from a term to its matching description to connect them
        </p>
      </div>

      {/* Drag line SVG overlay */}
      {isDragging && dragStart && dragEnd && (
        <svg
          className="absolute inset-0 pointer-events-none z-10"
          style={{ width: '100%', height: '100%' }}
        >
          <line
            x1={dragStart.x}
            y1={dragStart.y}
            x2={dragEnd.x}
            y2={dragEnd.y}
            stroke="#3b82f6"
            strokeWidth="1"
            strokeDasharray="5,5"
            opacity="0.7"
          />
        </svg>
      )}

      {/* Connection lines for established matches */}
      <svg
        className="absolute inset-0 pointer-events-none z-5"
        style={{ width: '100%', height: '100%' }}
      >
        {connectionLines.map((line) => {
          const isCorrect = showResults &&
            shuffledDescriptions[parseInt(line.descIndex)]?.originalIndex === parseInt(line.termIndex);

          return (
            <line
              key={`connection-${line.termIndex}-${line.descIndex}`}
              x1={line.x1}
              y1={line.y1}
              x2={line.x2}
              y2={line.y2}
              stroke={showResults ? (isCorrect ? "#10b981" : "#ef4444") : "#8b5cf6"}
              strokeWidth="1"
              opacity="0.8"
            />
          );
        })}
      </svg>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 relative z-0">
        {/* Terms Column */}
        <div className="space-y-3">
          <h4 className="font-semibold text-[var(--foreground)] text-center">Terms</h4>
          {pairs.map((pair, termIndex) => {
            const isSelected = selectedTerm === termIndex;
            const isMatched = matches[termIndex] !== undefined;
            const isCorrect = showResults && isMatched &&
              shuffledDescriptions[matches[termIndex]]?.originalIndex === termIndex;

            return (
              <div
                key={`term-${termIndex}`}
                id={`term-${termIndex}`}
                onClick={() => handleTermClick(termIndex)}
                onMouseDown={(e) => handleTermMouseDown(termIndex, e)}
                className={`p-3 border-2 rounded-lg text-center cursor-grab active:cursor-grabbing transition-all duration-200 select-none ${
                  isSelected
                    ? 'bg-blue-100 border-blue-500 shadow-md'
                    : isMatched
                      ? showResults
                        ? isCorrect
                          ? 'bg-green-100 border-green-500'
                          : 'bg-red-100 border-red-500'
                        : 'bg-purple-100 border-purple-500'
                      : 'bg-blue-50 border-blue-200 hover:bg-blue-100 hover:border-blue-300'
                }`}
              >
                <span className={`font-medium ${
                  isSelected
                    ? 'text-blue-800'
                    : isMatched
                      ? showResults
                        ? isCorrect
                          ? 'text-green-800'
                          : 'text-red-800'
                        : 'text-purple-800'
                      : 'text-blue-800'
                }`}>
                  {pair.term}
                </span>
                {isMatched && !showResults && (
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      removeMatch(termIndex);
                    }}
                    className="ml-2 text-xs text-purple-600 hover:text-purple-800"
                  >
                    ✕
                  </button>
                )}
              </div>
            );
          })}
        </div>

        {/* Descriptions Column */}
        <div className="space-y-3">
          <h4 className="font-semibold text-[var(--foreground)] text-center">Descriptions</h4>
          {shuffledDescriptions.map((item, shuffledIndex) => {
            const isSelected = selectedDescription === shuffledIndex;
            const isMatched = Object.values(matches).includes(shuffledIndex);
            const matchedTermIndex = Object.keys(matches).find(
              termIndex => matches[parseInt(termIndex)] === shuffledIndex
            );
            const isCorrect = showResults && isMatched &&
              item.originalIndex === parseInt(matchedTermIndex || '-1');

            return (
              <div
                key={`desc-${shuffledIndex}`}
                id={`desc-${shuffledIndex}`}
                onClick={() => handleDescriptionClick(shuffledIndex)}
                onMouseUp={() => handleDescriptionMouseUp(shuffledIndex)}
                className={`p-3 border-2 rounded-lg text-center cursor-pointer transition-all duration-200 select-none ${
                  isDragging && selectedTerm !== null
                    ? 'border-blue-400 bg-blue-50 border-dashed'
                    : isSelected
                      ? 'bg-green-100 border-green-500 shadow-md'
                      : isMatched
                        ? showResults
                          ? isCorrect
                            ? 'bg-green-100 border-green-500'
                            : 'bg-red-100 border-red-500'
                          : 'bg-purple-100 border-purple-500'
                        : 'bg-green-50 border-green-200 hover:bg-green-100 hover:border-green-300'
                }`}
              >
                <span className={`${
                  isSelected
                    ? 'text-green-800'
                    : isMatched
                      ? showResults
                        ? isCorrect
                          ? 'text-green-800'
                          : 'text-red-800'
                        : 'text-purple-800'
                      : 'text-green-800'
                }`}>
                  {item.description}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Submit Button */}
      {isComplete && !hasAnswered && (
        <div className="text-center mt-6">
          <button
            onClick={submitAnswer}
            disabled={hasAnswered || currentAttempt > maxAttempts}
            className="px-6 py-3 bg-teal-500 text-white rounded-xl hover:bg-teal-600 transition-colors disabled:opacity-50 shadow-sm font-medium"
          >
            Submit Matches
          </button>
        </div>
      )}

      {/* Instructions */}
      {!isComplete && !hasAnswered && (
        <div className="text-center mt-4">
          <p className="text-xs text-[var(--muted)] opacity-70">
            {isDragging
              ? "Drop on a description to create a match"
              : selectedTerm !== null
                ? "Drag to a description or click a description to match"
                : "Drag from a term to its description, or click to select"
            }
          </p>
          <p className="text-xs text-[var(--muted)] mt-1 font-medium">
            Matched: {Object.keys(matches).length} / {pairs.length}
          </p>
        </div>
      )}

      {/* Results */}
      {showResults && (
        <div className="text-center mt-6 p-4 bg-gray-50 rounded-lg">
          <p className="text-sm text-[var(--foreground)] mb-2">
            <strong>Results:</strong>
          </p>
          {pairs.map((pair, termIndex) => {
            const matchedDescIndex = matches[termIndex];
            const isCorrect = matchedDescIndex !== undefined &&
              shuffledDescriptions[matchedDescIndex]?.originalIndex === termIndex;

            return (
              <div key={`result-${termIndex}`} className="text-sm mb-1">
                <span className={isCorrect ? 'text-green-600' : 'text-red-600'}>
                  {isCorrect ? '✓' : '✗'} {pair.term} → {pair.description}
                </span>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

// Default export for better module resolution
export default QuestionContentRenderer;

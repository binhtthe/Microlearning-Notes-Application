import React, { useState, useEffect } from 'react';
import { LevelQuestionData } from '@/types/level1Session';

interface QuestionRendererProps {
  currentQuestion: LevelQuestionData;
  selectedAnswer: string;
  setSelectedAnswer: (answer: string) => void;
  showFlashcardBack: boolean;
  setShowFlashcardBack: (show: boolean) => void;
  hasAnswered: boolean;
  currentAttempt: number;
  maxAttempts: number;
  onFlashcardAnswer: (remembered: boolean) => void;
}

export function QuestionRenderer({
  currentQuestion,
  selectedAnswer,
  setSelectedAnswer,
  showFlashcardBack,
  setShowFlashcardBack,
  hasAnswered,
  currentAttempt,
  maxAttempts,
  onFlashcardAnswer
}: QuestionRendererProps) {
  if (!currentQuestion) return null;

  console.log('🎨 Frontend: Rendering question content for type:', currentQuestion.questionType);
  console.log('📝 Frontend: Current question object:', currentQuestion);

  switch (currentQuestion.questionType) {
    case 'multiple_choice':
      return (
        <div className="space-y-3">
          {currentQuestion.options.map((option, index) => {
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
      );

    case 'true_false':
      return (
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
            className="w-full p-4 border-2 border-gray-300 rounded-xl focus:border-cyan-400 focus:outline-none text-[var(--foreground)] bg-white shadow-sm transition-all duration-200 focus:shadow-md disabled:opacity-60 disabled:cursor-not-allowed focus:bg-cyan-25"
          />
        </div>
      );

    case 'flashcard':
      return (
        <div className="space-y-6">
          <div className="bg-white rounded-xl shadow-lg border-2 border-[var(--border)] p-8 min-h-[200px] flex items-center justify-center">
            {!showFlashcardBack ? (
              <div className="text-center">
                <h3 className="text-xl font-semibold text-[var(--foreground)] mb-6">
                  {currentQuestion.front || currentQuestion.question}
                </h3>
                <div className="mt-4">
                  <button
                    onClick={() => setShowFlashcardBack(true)}
                    className="flex items-center space-x-2 mx-auto text-amber-500 hover:text-amber-600 transition-colors font-medium px-4 py-2 rounded-lg border-2 border-amber-200 hover:border-amber-300 hover:bg-amber-50"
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
                      backgroundColor: 'rgba(220, 38, 38, 0.85)', 
                      borderColor: '#dc2626',
                      boxShadow: '0 10px 25px rgba(220, 38, 38, 0.2)'
                    }}
                  >
                    <span className="relative z-10">Didn&apos;t Remember</span>
                    <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white to-transparent opacity-0 hover:opacity-10 transition-opacity duration-300"></div>
                  </button>
                  <button
                    onClick={() => onFlashcardAnswer(true)}
                    disabled={hasAnswered || currentAttempt > maxAttempts}
                    className="px-6 py-3 text-white rounded-xl hover:shadow-xl hover:scale-105 transition-all duration-300 disabled:opacity-50 shadow-lg border relative overflow-hidden"
                    style={{ 
                      backgroundColor: 'rgba(5, 150, 105, 0.85)', 
                      borderColor: '#059669',
                      boxShadow: '0 10px 25px rgba(5, 150, 105, 0.2)'
                    }}
                  >
                    <span className="relative z-10">Remembered</span>
                    <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white to-transparent opacity-0 hover:opacity-10 transition-opacity duration-300"></div>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      );

    case 'matching':
      return <MatchingQuestion
        currentQuestion={currentQuestion}
        hasAnswered={hasAnswered}
        currentAttempt={currentAttempt}
        maxAttempts={maxAttempts}
        setSelectedAnswer={setSelectedAnswer}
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
  currentQuestion: LevelQuestionData;
  hasAnswered: boolean;
  currentAttempt: number;
  maxAttempts: number;
  setSelectedAnswer: (answer: string) => void;
}

function MatchingQuestion({
  currentQuestion,
  hasAnswered,
  currentAttempt,
  maxAttempts,
  setSelectedAnswer
}: MatchingQuestionProps) {
  const [selectedTerm, setSelectedTerm] = useState<number | null>(null);
  const [selectedDescription, setSelectedDescription] = useState<number | null>(null);
  const [matches, setMatches] = useState<{ [termIndex: number]: number }>({});
  const [shuffledDescriptions, setShuffledDescriptions] = useState<Array<{description: string, originalIndex: number}>>([]);
  const [isComplete, setIsComplete] = useState(false);
  const [showResults, setShowResults] = useState(false);

  // Initialize shuffled descriptions on component mount
  useEffect(() => {
    if (currentQuestion.pairs && currentQuestion.pairs.length > 0) {
      const descriptions = currentQuestion.pairs.map((pair, index) => ({
        description: pair.description,
        originalIndex: index
      }));

      // Shuffle descriptions to make it challenging
      const shuffled = [...descriptions].sort(() => Math.random() - 0.5);
      setShuffledDescriptions(shuffled);
    }
  }, [currentQuestion.pairs]);

  // Reset state when question changes
  useEffect(() => {
    setSelectedTerm(null);
    setSelectedDescription(null);
    setMatches({});
    setIsComplete(false);
    setShowResults(false);
  }, [currentQuestion]);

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
        const newMatches = { ...matches };
        newMatches[selectedTerm] = shuffledIndex;
        setMatches(newMatches);

        // Clear selections
        setSelectedTerm(null);
        setSelectedDescription(null);

        // Check if all matches are made
        if (Object.keys(newMatches).length === currentQuestion.pairs?.length) {
          setIsComplete(true);
        }
      }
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
    setShowResults(true);

    // Calculate correctness
    const correctMatches = currentQuestion.pairs?.filter((_, termIndex) => {
      const matchedDescIndex = matches[termIndex];
      if (matchedDescIndex === undefined) return false;

      const matchedOriginalIndex = shuffledDescriptions[matchedDescIndex]?.originalIndex;
      return matchedOriginalIndex === termIndex;
    }).length || 0;

    const totalPairs = currentQuestion.pairs?.length || 0;
    const isCorrect = correctMatches === totalPairs;

    // Submit the answer using setSelectedAnswer
    setSelectedAnswer(isCorrect ? currentQuestion.correctAnswer : 'incorrect');
  };

  if (!currentQuestion.pairs || currentQuestion.pairs.length === 0) {
    return (
      <div className="text-center text-[var(--muted)]">
        No matching pairs available for this question
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="text-center mb-6">
        <p className="text-[var(--foreground)] font-medium">
          Click a term, then click its matching description to connect them:
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Terms Column */}
        <div className="space-y-3">
          <h4 className="font-semibold text-[var(--foreground)] text-center">Terms</h4>
          {currentQuestion.pairs.map((pair, termIndex) => {
            const isSelected = selectedTerm === termIndex;
            const isMatched = matches[termIndex] !== undefined;
            const isCorrect = showResults && isMatched &&
              shuffledDescriptions[matches[termIndex]]?.originalIndex === termIndex;

            return (
              <div
                key={`term-${termIndex}`}
                onClick={() => handleTermClick(termIndex)}
                className={`p-3 border-2 rounded-lg text-center cursor-pointer transition-all duration-200 ${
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
                onClick={() => handleDescriptionClick(shuffledIndex)}
                className={`p-3 border-2 rounded-lg text-center cursor-pointer transition-all duration-200 ${
                  isSelected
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
          <p className="text-sm text-[var(--muted)]">
            {selectedTerm !== null
              ? "Now click a description to match it with the selected term"
              : "Click a term to start matching"
            }
          </p>
          <p className="text-xs text-[var(--muted)] mt-1">
            Matched: {Object.keys(matches).length} / {currentQuestion.pairs.length}
          </p>
        </div>
      )}

      {/* Results */}
      {showResults && (
        <div className="text-center mt-6 p-4 bg-gray-50 rounded-lg">
          <p className="text-sm text-[var(--foreground)] mb-2">
            <strong>Results:</strong>
          </p>
          {currentQuestion.pairs.map((pair, termIndex) => {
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

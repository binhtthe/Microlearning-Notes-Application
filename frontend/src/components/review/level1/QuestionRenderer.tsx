import React from 'react';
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
      return (
        <div className="space-y-6">
          <div className="text-center mb-6">
            <p className="text-[var(--foreground)] font-medium">Match each term with its correct description:</p>
          </div>

          {currentQuestion.pairs && currentQuestion.pairs.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Terms Column */}
              <div className="space-y-3">
                <h4 className="font-semibold text-[var(--foreground)] text-center">Terms</h4>
                {currentQuestion.pairs.map((pair, index) => (
                  <div
                    key={`term-${index}`}
                    className="p-3 bg-blue-50 border-2 border-blue-200 rounded-lg text-center cursor-pointer hover:bg-blue-100 transition-colors"
                  >
                    <span className="font-medium text-blue-800">{pair.term}</span>
                  </div>
                ))}
              </div>

              {/* Descriptions Column */}
              <div className="space-y-3">
                <h4 className="font-semibold text-[var(--foreground)] text-center">Descriptions</h4>
                {currentQuestion.pairs.map((pair, index) => (
                  <div
                    key={`desc-${index}`}
                    className="p-3 bg-green-50 border-2 border-green-200 rounded-lg text-center cursor-pointer hover:bg-green-100 transition-colors"
                  >
                    <span className="text-green-800">{pair.description}</span>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="text-center text-[var(--muted)]">
              No matching pairs available for this question
            </div>
          )}

          <div className="text-center mt-6">
            <p className="text-sm text-[var(--muted)]">
              Note: Interactive matching functionality will be implemented in a future update.
              For now, review the correct pairs above.
            </p>
            <button
              onClick={() => onFlashcardAnswer(true)}
              disabled={hasAnswered || currentAttempt > maxAttempts}
              className="mt-4 px-6 py-3 bg-teal-500 text-white rounded-xl hover:bg-teal-600 transition-colors disabled:opacity-50 shadow-sm"
            >
              I understand the matches
            </button>
          </div>
        </div>
      );

    default:
      return (
        <div className="text-center text-[var(--muted)]">
          Question type not supported: {currentQuestion.questionType}
        </div>
      );
  }
}

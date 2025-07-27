import React from 'react';
import { Brain, Zap, Target, RefreshCw, ArrowRight, Clock, CheckCircle2, Play } from 'lucide-react';
import { SimplifiedLevel3Display } from './SimplifiedLevel3Display';
import { Level3FeedbackDisplay } from './Level3FeedbackDisplay';
import { UnifiedQuestionData, UnifiedEvaluationResult } from '@/hooks/useUnifiedSession';

interface Level3IntegratedInterfaceProps {
  // State
  currentAtom: { title?: string } | null;
  currentQuestion: UnifiedQuestionData | null;
  userAnswer: string;
  hasAnswered: boolean;
  feedback: UnifiedEvaluationResult | null;
  showFeedback: boolean;
  isSubmitting: boolean;
  isSwappingQuestion?: boolean;
  questionSwapCount?: number;
  selectedDifficulty?: 'easy' | 'medium' | 'hard' | null;
  showDifficultySelection: boolean;
  isLoading: boolean;

  // Actions
  onDifficultySelect: (difficulty: 'easy' | 'medium' | 'hard') => void;
  onAnswerChange: (answer: string) => void;
  onSubmitAnswer: () => void;
  onSwapQuestion?: () => void;
  onContinueAfterFeedback: () => void;
}

const difficultyOptions = [
  {
    value: 'easy' as const,
    label: 'Easy',
    title: 'Guided Application',
    description: 'Straightforward scenarios with clear structure and guidance',
    details: 'Step-by-step approach with helpful hints and examples',
    timeEstimate: '10-15 min',
    icon: Brain,
    gradient: 'from-emerald-500 to-teal-600',
    bgGradient: 'from-emerald-50 to-teal-50',
    borderColor: 'border-emerald-200',
    textColor: 'text-emerald-800',
    iconBg: 'bg-emerald-100',
    iconColor: 'text-emerald-600',
    complexity: 'Low',
    features: ['Clear guidance', 'Structured approach', 'Helpful examples']
  },
  {
    value: 'medium' as const,
    label: 'Medium',
    title: 'Analytical Challenge',
    description: 'Balanced complexity requiring critical thinking and analysis',
    details: 'Real-world problems with moderate constraints and variables',
    timeEstimate: '15-20 min',
    icon: Target,
    gradient: 'from-purple-500 to-indigo-600',
    bgGradient: 'from-purple-50 to-indigo-50',
    borderColor: 'border-purple-200',
    textColor: 'text-purple-800',
    iconBg: 'bg-purple-100',
    iconColor: 'text-purple-600',
    complexity: 'Moderate',
    features: ['Critical thinking', 'Multiple factors', 'Practical constraints']
  },
  {
    value: 'hard' as const,
    label: 'Hard',
    title: 'Expert Application',
    description: 'Complex multi-faceted scenarios requiring advanced analysis',
    details: 'Professional-level challenges with multiple variables and trade-offs',
    timeEstimate: '20-30 min',
    icon: Zap,
    gradient: 'from-red-500 to-rose-600',
    bgGradient: 'from-red-50 to-rose-50',
    borderColor: 'border-red-200',
    textColor: 'text-red-800',
    iconBg: 'bg-red-100',
    iconColor: 'text-red-600',
    complexity: 'High',
    features: ['Advanced analysis', 'Multiple variables', 'Strategic thinking']
  }
];

export function Level3IntegratedInterface({
  currentAtom,
  currentQuestion,
  userAnswer,
  hasAnswered,
  feedback,
  showFeedback,
  isSubmitting,
  isSwappingQuestion,
  questionSwapCount,
  selectedDifficulty,
  showDifficultySelection,
  isLoading,
  onDifficultySelect,
  onAnswerChange,
  onSubmitAnswer,
  onSwapQuestion,
  onContinueAfterFeedback
}: Level3IntegratedInterfaceProps) {
  
  // Use difficulty from question if selectedDifficulty is not set but we have a question (resume scenario)
  // Priority: selectedDifficulty > question.difficultyLevel > null
  const effectiveDifficulty = selectedDifficulty || (currentQuestion?.difficultyLevel as 'easy' | 'medium' | 'hard' | null) || null;


  
  // Debug logging for pause/resume issue
  React.useEffect(() => {
    console.log('🎯 Level3IntegratedInterface state:', {
      selectedDifficulty,
      showDifficultySelection,
      hasCurrentQuestion: !!currentQuestion,
      questionId: currentQuestion?.questionId,
      questionDifficultyLevel: currentQuestion?.difficultyLevel,
      effectiveDifficulty,
      shouldShowFullDifficultySelection: (!selectedDifficulty && !currentQuestion),
      shouldShowSplitScreen: (selectedDifficulty || currentQuestion)
    });
  }, [selectedDifficulty, showDifficultySelection, currentQuestion, effectiveDifficulty]);



  // Render difficulty selection with unique stepped design - compact version for side-by-side display
  const renderDifficultySelection = (isCompact = false) => {
    // Compact version for side-by-side display
    if (isCompact) {
      return (
        <div className="bg-white p-4 rounded-2xl flex flex-col">
          <div className="mb-4">
            <h3 className="text-sm font-bold text-gray-800 flex items-center">
              <Target className="w-5 h-5 text-purple-600 mr-2" />
              Challenge Difficulty
            </h3>
            <p className="text-sm text-gray-600">Select complexity level</p>
          </div>

          {/* Horizontal Stepped Difficulty Selection */}
          <div className="relative mb-4 flex-shrink-0">
            {/* Progress Line Container */}
            <div className="absolute top-5 left-0 w-full h-0.5 flex items-center z-0">
              <div className="w-full flex items-center justify-between px-8">
                {/* Left section with number 1 */}
                <div className="w-[43%] flex items-center">
                  {/* Line between 1 and 2 */}
                  <div className={`w-full h-0.5 transition-colors duration-300 ${
                    effectiveDifficulty === 'easy' 
                      ? 'bg-gray-100' 
                      : effectiveDifficulty === 'medium' || effectiveDifficulty === 'hard'
                        ? 'bg-gradient-to-r from-emerald-200 to-purple-200'
                        : 'bg-gray-100'
                  }`}></div>
                </div>

                {/* Center gap for number 2 */}
                <div className="w-8"></div>

                {/* Right section with number 3 */}
                <div className="w-[43%] flex items-center">
                  {/* Line between 2 and 3 */}
                  <div className={`w-full h-0.5 transition-colors duration-300 ${
                    effectiveDifficulty === 'hard'
                      ? 'bg-gradient-to-r from-purple-200 to-red-200'
                      : effectiveDifficulty === 'medium'
                        ? 'bg-gray-100'
                        : 'bg-gray-100'
                  }`}></div>
                </div>
              </div>
            </div>

            {/* Difficulty Steps */}
            <div className="flex justify-between relative z-10 text-sm">
              {difficultyOptions.map((option, index) => {
                const isSelected = effectiveDifficulty === option.value;
                const isSwapLimitReached = (questionSwapCount || 0) >= 3;
                const isDisabled = isLoading || isSwappingQuestion || (isSwapLimitReached && !isSelected);

                return (
                  <div key={option.value} className="flex flex-col items-center">
                    <button
                      onClick={() => {
                        // Allow selection if: no question exists OR swap limit not reached
                        if (!currentQuestion || (questionSwapCount || 0) < 3) {
                          onDifficultySelect(option.value);
                        }
                      }}
                      disabled={isDisabled}
                      className={`w-8 h-8 rounded-full border-2 flex items-center justify-center text-xs mb-2 transition-all duration-300 ${
                        isSelected
                          ? `bg-gradient-to-r ${option.gradient} border-white text-white shadow-lg font-bold`
                          : isDisabled
                            ? 'bg-gray-200 border-gray-300 text-gray-400 cursor-not-allowed font-medium'
                            : 'bg-gray-100 border-gray-300 text-gray-500 hover:bg-gray-200 font-medium'
                      }`}
                    >
                      {index + 1}
                    </button>
                    <span className={`text-xs ${
                      isSelected
                        ? `${option.textColor} font-bold`
                        : isDisabled
                          ? 'text-gray-400 font-medium'
                          : 'text-gray-600 font-medium'
                    }`}>
                      {option.label}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Selected Difficulty Details */}
          {effectiveDifficulty && (
            <div className={`p-4 rounded-xl border flex-1 ${
              difficultyOptions.find(opt => opt.value === effectiveDifficulty)?.borderColor
            } ${difficultyOptions.find(opt => opt.value === effectiveDifficulty)?.bgGradient}`}>
              <div className="flex items-start space-x-3">
                <div className={`p-2 rounded-lg ${
                  difficultyOptions.find(opt => opt.value === effectiveDifficulty)?.iconBg
                } flex-shrink-0`}>
                  {React.createElement(
                    difficultyOptions.find(opt => opt.value === effectiveDifficulty)?.icon || Target,
                    { className: `w-4 h-4 ${difficultyOptions.find(opt => opt.value === effectiveDifficulty)?.iconColor}` }
                  )}
                </div>
                <div>
                  <h4 className={`font-semibold text-sm ${
                    difficultyOptions.find(opt => opt.value === effectiveDifficulty)?.textColor
                  }`}>
                    {difficultyOptions.find(opt => opt.value === effectiveDifficulty)?.title}
                  </h4>
                  <p className={`text-xs ${
                    difficultyOptions.find(opt => opt.value === effectiveDifficulty)?.textColor
                  } opacity-80 mb-2`}>
                    {difficultyOptions.find(opt => opt.value === effectiveDifficulty)?.description}
                  </p>
                  <div className="flex items-center space-x-2">
                    <Clock className={`w-3 h-3 ${
                      difficultyOptions.find(opt => opt.value === effectiveDifficulty)?.iconColor
                    }`} />
                    <span className={`text-xs ${
                      difficultyOptions.find(opt => opt.value === effectiveDifficulty)?.textColor
                    }`}>
                      {difficultyOptions.find(opt => opt.value === effectiveDifficulty)?.timeEstimate}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Question Swap Info */}
          {currentQuestion && (
            <div className={`mt-4 p-3 rounded-lg text-xs flex-shrink-0 ${
              (questionSwapCount || 0) >= 3 
                ? 'bg-red-50 border border-red-200' 
                : 'bg-white'
            }`}>
              <div className="flex justify-between items-center mb-1">
                <span className={`${(questionSwapCount || 0) >= 3 ? 'text-red-600' : 'text-gray-600'}`}>
                  Question swaps:
                </span>
                <span className={`font-medium ${
                  (questionSwapCount || 0) >= 3 
                    ? 'text-red-700' 
                    : 'text-purple-700'
                }`}>
                  {(questionSwapCount || 0) < 3 ? 3 - (questionSwapCount || 0) : 0} remaining
                </span>
              </div>
              <p className={`text-xs ${
                (questionSwapCount || 0) >= 3 
                  ? 'text-red-600' 
                  : 'text-gray-500'
              }`}>
                {(questionSwapCount || 0) >= 3 
                  ? 'You have reached the maximum number of swaps for this question.' 
                  : 'Not satisfied with this question? You can swap it for a new one.'
                }
              </p>
            </div>
          )}
        </div>
      );
    }

    // Full version for initial selection
    return (
      <div className="max-w-6xl mx-auto">
        {/* Header Section */}
        <div className="text-center mb-4">

          <div className="max-w-2xl mx-auto">
            <h2 className="text-lg font-semibold text-gray-800 mb-1">
              {currentAtom?.title || 'Application Topic'}
            </h2>
            <p className="text-sm text-gray-600">
              Choose your challenge complexity to begin applying concepts in practical scenarios
            </p>
          </div>
        </div>

        {/* Stepped Difficulty Selection */}
        <div className="relative">
          {/* Progress Line */}
          <div className="absolute top-12 left-1/2 transform -translate-x-1/2 w-full max-w-4xl h-0.5 bg-gradient-to-r from-emerald-200 via-purple-200 to-red-200 z-0"></div>

          {/* Difficulty Cards */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-1 relative z-10">
            {difficultyOptions.map((option, index) => {
              const IconComponent = option.icon;
              const isSelected = effectiveDifficulty === option.value;

              const isSwapLimitReached = (questionSwapCount || 0) >= 3;
              // Only disable non-selected options when swap limit is reached
              const isDisabled = isLoading || isSwappingQuestion || (isSwapLimitReached && !isSelected);

              return (
                <div
                  key={option.value}
                  className="relative"
                >
                  {/* Step Number */}
                  <div className="flex justify-center mb-2">
                    <div className={`w-8 h-8 rounded-full border-2 flex items-center justify-center text-sm transition-all duration-300 ${
                      isSelected
                        ? `bg-gradient-to-r ${option.gradient} border-white text-white shadow-lg font-bold`
                        : isDisabled
                          ? 'bg-gray-200 border-gray-300 text-gray-400 font-medium'
                          : 'bg-gray-100 border-gray-300 text-gray-600 font-medium hover:bg-gray-200'
                    }`}>
                      {index + 1}
                    </div>
                  </div>

                  {/* Main Card */}
                  <div className="flex justify-center">
                    <button
                      onClick={() => {
                        // Allow selection if: no question exists OR swap limit not reached
                        if (!currentQuestion || (questionSwapCount || 0) < 3) {
                          onDifficultySelect(option.value);
                        }
                      }}
                      disabled={isDisabled}
                      className={`w-3/4 p-4 rounded-2xl border-2 transition-all duration-300 transform bg-gradient-to-br ${
                        isDisabled 
                          ? 'bg-gray-100 border-gray-300 opacity-50 cursor-not-allowed' 
                          : `${option.bgGradient} ${option.borderColor} hover:scale-105`
                      }`}
                  >
                    {/* Icon and Title */}
                    <div className="text-center mb-3">
                      <div className={`inline-flex p-2 rounded-xl mb-2 transition-all duration-300 ${isDisabled ? 'bg-gray-100' : option.iconBg}`}>
                        <IconComponent className={`w-6 h-6 transition-all duration-300 ${isDisabled ? 'text-gray-400' : option.iconColor}`} />
                      </div>
                      <h3 className={`text-sm font-bold mb-2 transition-all duration-300 ${isDisabled ? 'text-gray-400' : option.textColor}`}>
                        {option.title}
                      </h3>
                      <p className={`text-xs font-medium mb-3 transition-all duration-300 ${isDisabled ? 'text-gray-400' : option.textColor}`}>
                        {option.label} • {option.complexity} Complexity
                      </p>
                    </div>

                    {/* Description */}
                    <div className="mb-4">
                      <p className={`text-xs leading-relaxed mb-3 transition-all duration-300 ${isDisabled ? 'text-gray-400' : option.textColor}`}>
                        {option.description}
                      </p>
                      <p className={`text-xs transition-all duration-300 ${isDisabled ? 'text-gray-400' : option.textColor} mb-2`}>
                        {option.details}
                      </p>
                    </div>

                    {/* Features */}
                    <div className="mb-4">
                      <ul className="space-y-2">
                        {option.features.map((feature, idx) => (
                          <li key={idx} className={`flex items-center space-x-2 text-xs transition-all duration-300 ${isDisabled ? 'text-gray-400' : option.textColor} py-1`}>
                            <CheckCircle2 className={`w-3 h-3 transition-all duration-300 ${isDisabled ? 'text-gray-400' : option.iconColor}`} />
                            <span>{feature}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    {/* Time and Action */}
                    <div className="flex items-center justify-between mt-3">
                      <div className={`flex items-center space-x-2 text-xs transition-all duration-300 ${isDisabled ? 'text-gray-400' : option.textColor}`}>
                        <Clock className="w-3 h-3" />
                        <span>{option.timeEstimate}</span>
                      </div>
                      <div className={`flex items-center space-x-2 text-xs font-semibold transition-all duration-300 ${isDisabled ? 'text-gray-400' : option.textColor}`}>
                        <span>{isDisabled ? 'No More Swaps' : 'Begin Challenge'}</span>
                        <ArrowRight className="w-3 h-3" />
                      </div>
                    </div>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    );
  };



  // Render feedback interface
  const renderFeedbackInterface = () => (
    <div className="h-full overflow-hidden">
      <div className="w-full h-full">
        <div className="bg-white overflow-hidden h-full flex flex-col">
          <div className="flex-1 overflow-y-auto">
            <Level3FeedbackDisplay
              feedback={feedback!}
              onNext={onContinueAfterFeedback}
              isLoading={isSubmitting}
              showActionButtons={false}
            />
          </div>
        </div>
      </div>
    </div>
  );

  // Main render logic - Combined interface showing both difficulty selection and question content
  return (
    <div className="h-screen overflow-hidden">
      {/* Show feedback in full screen when available */}
      {showFeedback && feedback ? (
        renderFeedbackInterface()
      ) : (
        <div className="h-full">

          {/* Main Content Area */}
          <div className="max-w-7xl mx-auto h-full">
            {/* Show initial full difficulty selection if no difficulty selected AND no current question */}
            {(!selectedDifficulty && !currentQuestion) ? (
              <div className="bg-white rounded-3xl h-full overflow-hidden flex flex-col">
                <div className="flex-1 p-4 overflow-y-auto">
                  {renderDifficultySelection(false)}
                  
                  {/* Bottom Info - moved inside main content */}
                  <div className="mt-4">
                    <div className="bg-white rounded-xl p-2 max-w-2xl mx-auto">
                      <div className="flex items-center justify-center space-x-2 mb-1">
                        <Play className="w-3 h-3 text-indigo-600" />
                        <h3 className="text-xs font-semibold text-gray-800">Ready to Apply Your Knowledge?</h3>
                      </div>
                      <p className="text-xs text-gray-600 mb-1 text-center">
                        Each difficulty level generates unique scenarios tailored to your chosen complexity.
                      </p>
                      <div className="flex items-center justify-center space-x-3 text-xs text-gray-500">
                        <span>• Adaptive generation</span>
                        <span>• Real-world applications</span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              /* Split-screen layout: Difficulty selection + Question content */
              /* Show this when we have selectedDifficulty OR when we have a currentQuestion (for resume scenarios) */
              <div className="grid grid-cols-1 lg:grid-cols-4 gap-6 h-full">
                {/* Left: Compact Difficulty Selection - Hide when loading */}
                {(!isLoading || isSubmitting) && (!isSwappingQuestion || isSubmitting) && (
                  <div className="lg:col-span-1 h-full">
                    <div className="h-full overflow-y-auto">
                      {renderDifficultySelection(true)}
                    </div>
                  </div>
                )}

                {/* Right: Question Content - Full width when loading */}
                <div className={`${(isLoading && !isSubmitting) || (isSwappingQuestion && !isSubmitting) ? 'lg:col-span-4' : 'lg:col-span-3'} h-full`}>
                  <div className="bg-white rounded-2xl overflow-hidden h-full flex flex-col">
                    {(isLoading && !isSubmitting) || (isSwappingQuestion && !isSubmitting) ? (
                      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
                        <div className="text-center max-w-md mx-auto">
                          <div className="w-20 h-20 bg-gradient-to-r from-purple-100 to-blue-100 rounded-full flex items-center justify-center mx-auto mb-6 animate-pulse">
                            <RefreshCw className="w-10 h-10 text-purple-600 animate-spin" />
                          </div>
                          <h3 className="text-lg font-semibold text-gray-800 mb-2">
                            {isSwappingQuestion ? 'Generating New Question...' : 'Creating Your Challenge...'}
                          </h3>
                          <p className="text-gray-600 text-sm mb-4">
                            {isSwappingQuestion
                              ? 'Crafting a unique interdisciplinary question with fresh perspectives'
                              : 'Analyzing content and creating an expert-level challenge that connects multiple domains'
                            }
                          </p>

                          {/* Enhanced loading progress indicator */}
                          <div className="w-full bg-gray-200 rounded-full h-2 mb-4">
                            <div className="bg-gradient-to-r from-purple-600 to-blue-600 h-2 rounded-full animate-pulse" style={{width: '70%'}}></div>
                          </div>

                          <div className="text-xs text-gray-500 space-y-1">
                            <p>✓ Analyzing content complexity and domain</p>
                            <p>✓ Connecting interdisciplinary concepts</p>
                            <p className="animate-pulse">⚡ Generating expert-level challenge...</p>
                          </div>
                        </div>
                      </div>
                    ) : currentQuestion ? (
                      <div className="flex-1 overflow-y-auto">
                        <div className="p-4">
                          <SimplifiedLevel3Display
                            question={currentQuestion}
                            userAnswer={userAnswer}
                            onAnswerChange={onAnswerChange}
                            onSubmit={onSubmitAnswer}
                            onSwapQuestion={onSwapQuestion}
                            isSubmitting={isSubmitting}
                            hasAnswered={hasAnswered}
                            isSwappingQuestion={isSwappingQuestion}
                            questionSwapCount={questionSwapCount}
                          />
                        </div>
                      </div>
                    ) : (
                      <div className="flex-1 flex items-center justify-center">
                        <div className="text-center">
                          <div className="w-12 h-12 bg-gray-100 rounded-2xl flex items-center justify-center mx-auto mb-3">
                            <Target className="w-6 h-6 text-gray-400" />
                          </div>
                          <h3 className="text-lg font-semibold text-gray-700 mb-2">Question Generation</h3>
                          <p className="text-gray-500 text-sm">
                            Your {effectiveDifficulty || 'medium'} difficulty question will appear here once generated.
                          </p>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

"use client";

import { useState, useEffect, useCallback, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  ArrowLeft,
  Brain,
  CheckCircle,
  XCircle,
  HelpCircle,
  ChevronRight,
  Target,
  MessageSquare,
  Star
} from 'lucide-react';

// API imports
import { API_URL } from '@/API/URIB';
import { getAuthHeaders, getCurrentUserId } from '@/utils/auth';

// Types matching the backend API response structure
interface AtomForLevelReview {
  atomId: string;
  title: string;
  content: string;
  type: string;
  tags: string[];
  masteryStatus: string;
  level1Status: string;
  level2Status: string;
  level3Status: string;
  currentLevel: number;
}

interface LevelQuestionData {
  level: number;
  atomId: string;
  question: string;
  questionType: string;
  options: string[];
  correctAnswer: string;
  guidance: string;
  hint: string;
  showHint: boolean;
  attemptNumber: number;
  maxAttempts: number;
  front?: string;
  back?: string;
  pairs?: Array<{ term: string; description: string }>;
}

// Backend API interfaces
interface StartLevel1ReviewSessionRequest {
  userId: string;
  sessionType: string;
  maxAtoms: number;
  shuffleOrder: boolean;
  showHints: boolean;
  preferredQuestionTypes: string[];
  disabledQuestionTypes: string[];
  questionType?: string; // Specific question type for first question
}

interface StartLevel1ReviewSessionResponse {
  sessionId: string;
  atomsToReview: AtomForLevelReview[];
  totalAtoms: number;
  estimatedTimeMinutes: number;
  currentAtomId: string;
  currentQuestion: LevelQuestionData;
  message: string;
  progress: Level1SessionProgress;
  settings: Level1SessionSettings;
}

interface SubmitLevel1ResponseRequest {
  sessionId: string;
  atomId: string;
  questionId?: string;
  userAnswer: string;
  selectedOption?: string;
  responseTimeMs: number;
  requestedHint: boolean;
  notes?: string;
}

interface SubmitLevel1ResponseResponse {
  isCorrect: boolean;
  feedback: string;
  score: number;
  correctAnswer: string;
  explanation: string;
  nextAction: string;
  hasNextQuestion: boolean;
  nextAtomId?: string;
  retryQuestion?: LevelQuestionData; // New question for retry attempts
  hasRetryQuestion: boolean; // Whether a retry question is available
  performance: Level1PerformanceMetrics;
  nextReviewDate?: string;
  reviewInterval?: string;
  progress: Level1SessionProgress;
}

interface Level1SessionProgress {
  currentAtomIndex: number;
  totalAtoms: number;
  completedAtoms: number;
  correctAnswers: number;
  totalAnswers: number;
  status?: string;
}

interface Level1SessionSettings {
  showHints: boolean;
  allowQuestionRegeneration: boolean;
  avoidRepeatingQuestionTypes: boolean;
  preferredQuestionTypes: string[];
  disabledQuestionTypes: string[];
  maxAttemptsPerAtom: number;
  timeoutPerQuestionMs: number;
  autoProgressOnCorrect: boolean;
  showExplanations: boolean;
}

interface Level1PerformanceMetrics {
  totalQuestions: number;
  correctAnswers: number;
  averageResponseTime: number;
}

interface RegenerateLevel1QuestionRequest {
  sessionId: string;
  atomId: string;
  currentQuestionId?: string;
  avoidQuestionType?: string;
  preferredQuestionTypes?: string[];
  reason?: string;
}

interface Level1QuestionResponse {
  atomId: string;
  questionType: string;
  questionText: string;
  correctAnswer: string;
  options: string[];
  hint: string;
  guidance: string;
  explanation: string;
  front?: string;
  back?: string;
  pairs?: Array<{ term: string; description: string }>;
  attemptNumber: number;
  maxAttempts: number;
  generatedAt: string;
  generationSource: string;
}

interface ApiResponse<T> {
  success: boolean;
  data?: T;
  error?: string;
  timestamp?: string;
}





// Question type definitions
type QuestionType = 'multiple_choice' | 'true_false' | 'fill_in_blank' | 'flashcard' | 'matching';

interface QuestionTypeOption {
  id: QuestionType;
  name: string;
  description: string;
  icon: string;
  color: string;
}

// Question type options with simplified, consistent design
const questionTypeOptions: QuestionTypeOption[] = [
  {
    id: 'multiple_choice',
    name: 'Multiple Choice',
    description: 'Select the best answer from four options',
    icon: 'CheckCircle',
    color: 'bg-[var(--primary)]'
  },
  {
    id: 'true_false',
    name: 'True/False',
    description: 'Determine if the statement is correct',
    icon: 'Target',
    color: 'bg-[var(--primary)]'
  },
  {
    id: 'fill_in_blank',
    name: 'Fill in Blank',
    description: 'Complete the sentence with the right word',
    icon: 'MessageSquare',
    color: 'bg-[var(--primary)]'
  },
  {
    id: 'flashcard',
    name: 'Flashcard',
    description: 'Test your memory with card review',
    icon: 'Brain',
    color: 'bg-[var(--primary)]'
  },
  {
    id: 'matching',
    name: 'Matching',
    description: 'Connect related terms and definitions',
    icon: 'Star',
    color: 'bg-[var(--primary)]'
  }
];

// API service functions
const level1ApiService = {
  async startSession(userId: string, preferences: { preferredQuestionTypes?: string[], disabledQuestionTypes?: string[], questionType?: string } = {}): Promise<StartLevel1ReviewSessionResponse> {
    const requestBody: StartLevel1ReviewSessionRequest = {
      userId,
      sessionType: "level1_focused",
      maxAtoms: 15,
      shuffleOrder: false,
      showHints: true,
      preferredQuestionTypes: preferences.preferredQuestionTypes || [],
      disabledQuestionTypes: preferences.disabledQuestionTypes || [],
      questionType: preferences.questionType
    };

    const response = await fetch(`${API_URL}/reviews/level1/sessions`, {
      method: 'POST',
      headers: {
        ...getAuthHeaders(),
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(requestBody)
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`Failed to start Level 1 session: ${response.status} - ${errorText}`);
    }

    const apiResponse: ApiResponse<StartLevel1ReviewSessionResponse> = await response.json();

    if (!apiResponse.success || !apiResponse.data) {
      throw new Error(apiResponse.error || 'Failed to start Level 1 session');
    }

    return apiResponse.data;
  },

  async submitResponse(sessionId: string, request: SubmitLevel1ResponseRequest): Promise<SubmitLevel1ResponseResponse> {
    const response = await fetch(`${API_URL}/reviews/level1/sessions/${sessionId}/responses`, {
      method: 'POST',
      headers: {
        ...getAuthHeaders(),
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(request)
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`Failed to submit Level 1 response: ${response.status} - ${errorText}`);
    }

    const apiResponse: ApiResponse<SubmitLevel1ResponseResponse> = await response.json();

    if (!apiResponse.success || !apiResponse.data) {
      throw new Error(apiResponse.error || 'Failed to submit Level 1 response');
    }

    return apiResponse.data;
  },

  async regenerateQuestion(sessionId: string, request: RegenerateLevel1QuestionRequest): Promise<LevelQuestionData> {
    const response = await fetch(`${API_URL}/reviews/level1/sessions/${sessionId}/questions/regenerate`, {
      method: 'POST',
      headers: {
        ...getAuthHeaders(),
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(request)
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`Failed to regenerate question: ${response.status} - ${errorText}`);
    }

    const apiResponse: ApiResponse<Level1QuestionResponse> = await response.json();

    if (!apiResponse.success || !apiResponse.data) {
      throw new Error(apiResponse.error || 'Failed to regenerate question');
    }

    // Convert Level1QuestionResponse to LevelQuestionData
    const level1Response = apiResponse.data;
    const questionData: LevelQuestionData = {
      level: 1,
      atomId: level1Response.atomId,
      question: level1Response.questionText,
      questionType: level1Response.questionType,
      options: level1Response.options || [],
      correctAnswer: level1Response.correctAnswer,
      guidance: level1Response.guidance || '',
      hint: level1Response.hint || '',
      showHint: false,
      attemptNumber: level1Response.attemptNumber || 1,
      maxAttempts: level1Response.maxAttempts || 3,
      front: level1Response.front,
      back: level1Response.back,
      pairs: level1Response.pairs
    };

    return questionData;
  }
};



function Level1SessionPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();

  // Session state
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [sessionData, setSessionData] = useState<StartLevel1ReviewSessionResponse | null>(null);
  const [currentAtom, setCurrentAtom] = useState<AtomForLevelReview | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Question state
  const [selectedQuestionType, setSelectedQuestionType] = useState<QuestionType | null>(null);
  const [currentQuestion, setCurrentQuestion] = useState<LevelQuestionData | null>(null);
  const [selectedAnswer, setSelectedAnswer] = useState<string>('');
  const [showFlashcardBack, setShowFlashcardBack] = useState(false);
  const [showHint, setShowHint] = useState(false);
  const [hasAnswered, setHasAnswered] = useState(false);
  const [feedback, setFeedback] = useState<{ isCorrect: boolean; message: string; explanation?: string } | null>(null);
  const [questionStartTime, setQuestionStartTime] = useState<number>(Date.now());

  // Progress state
  const [currentAttempt, setCurrentAttempt] = useState<number>(1);
  const [maxAttempts] = useState<number>(3);

  // Sidebar state
  const [sidebarWidth] = useState(350); // Fixed width in pixels

  const initializeSession = useCallback(async () => {
    try {
      setIsLoading(true);
      setError(null);

      // Check if we have an existing session from URL parameters
      const existingSessionId = searchParams.get('sessionId');
      // const atomId = searchParams.get('atomId'); // TODO: Use this when implementing session restoration

      if (existingSessionId) {
        console.log('Using existing session from URL:', existingSessionId);
        setSessionId(existingSessionId);

        // For now, we'll start a new session since we don't have a "get session status" endpoint yet
        // In the future, we could call an endpoint to get the current session state
        // For now, just proceed with starting a new session
      }

      const userId = getCurrentUserId();
      if (!userId) {
        throw new Error('User not authenticated');
      }

      console.log('Starting Level 1 session for user:', userId);
      // Start session WITHOUT question type - user will choose first
      const sessionResponse = await level1ApiService.startSession(userId);

      setSessionId(sessionResponse.sessionId);
      setSessionData(sessionResponse);

      if (sessionResponse.atomsToReview.length > 0) {
        setCurrentAtom(sessionResponse.atomsToReview[0]);
      }

      // Note: currentQuestion will be null initially - user needs to choose question type
      if (sessionResponse.currentQuestion) {
        setCurrentQuestion(sessionResponse.currentQuestion);
      } else {
        console.log('No initial question - user will choose question type first');
      }

      console.log('Level 1 session initialized:', sessionResponse);
    } catch (err) {
      console.error('Failed to initialize Level 1 session:', err);
      setError(err instanceof Error ? err.message : 'Failed to start session');
    } finally {
      setIsLoading(false);
    }
  }, [searchParams]);

  // Initialize session on component mount
  useEffect(() => {
    initializeSession();
  }, [initializeSession]);

  // Strategy 3: Generate question with specific type selected by user
  const generateQuestionWithType = async (questionType: QuestionType): Promise<void> => {
    if (!sessionData || !currentAtom || !sessionId) {
      console.error('No session data, current atom, or session ID available for question generation');
      return;
    }

    try {
      setIsLoading(true);
      console.log('Generating question for specific type:', questionType);

      // Use regenerate endpoint to generate question with specific type
      const regenerateRequest: RegenerateLevel1QuestionRequest = {
        sessionId,
        atomId: currentAtom.atomId,
        preferredQuestionTypes: [questionType],
        reason: 'prefer_different_type'
      };

      const newQuestion = await level1ApiService.regenerateQuestion(sessionId, regenerateRequest);

      // newQuestion is already in LevelQuestionData format from the API service
      setCurrentQuestion(newQuestion);
      setQuestionStartTime(Date.now());
      console.log('Generated new question for type:', questionType, newQuestion);
    } catch (err) {
      console.error('Failed to generate question for type:', questionType, err);
      setError(err instanceof Error ? err.message : 'Failed to generate question');
    } finally {
      setIsLoading(false);
    }
  };

  // Event handlers
  const handleBackToReview = () => {
    router.push('/review');
  };

  const handleQuestionTypeSelect = async (questionType: QuestionType) => {
    setSelectedQuestionType(questionType);
    setSelectedAnswer('');
    setShowFlashcardBack(false);
    setShowHint(false);
    setHasAnswered(false);
    setFeedback(null);

    // Strategy 3: Generate a new question with the specific question type selected by user
    await generateQuestionWithType(questionType);
  };

  const handleSubmitAnswer = async () => {
    if (hasAnswered || !selectedAnswer || !currentQuestion || !sessionId || !currentAtom) return;

    try {
      setIsLoading(true);

      const responseTimeMs = Date.now() - questionStartTime;

      const submitRequest: SubmitLevel1ResponseRequest = {
        sessionId,
        atomId: currentAtom.atomId,
        userAnswer: selectedAnswer,
        selectedOption: selectedAnswer,
        responseTimeMs,
        requestedHint: showHint,
        notes: ""
      };

      console.log('Submitting Level 1 response:', submitRequest);
      const response = await level1ApiService.submitResponse(sessionId, submitRequest);

      setHasAnswered(true);
      setFeedback({
        isCorrect: response.isCorrect,
        message: response.feedback,
        explanation: response.explanation
      });

      // Update session progress if available
      if (response.progress) {
        setSessionData(prev => prev ? { ...prev, progress: response.progress } : null);
      }

      // Handle incorrect answers - return to question type selection for manual retry
      if (!response.isCorrect && response.nextAction === 'retry') {
        console.log(`Incorrect answer - attempt ${currentAttempt}/${maxAttempts}. User will choose question type for retry`);
        // Increment attempt count
        setCurrentAttempt(prev => prev + 1);
        // Clear current question to show question type selection screen
        setCurrentQuestion(null);
        setSelectedQuestionType(null);
        // Reset answer state
        setSelectedAnswer('');
        setShowFlashcardBack(false);
        setShowHint(false);
        setHasAnswered(false);
        // Keep the feedback visible briefly, then clear it
        setTimeout(() => {
          setFeedback(null);
        }, 3000);
      }

      // Handle correct answers or max attempts reached - move to next atom
      if (response.isCorrect || response.nextAction === 'continue' || response.nextAction === 'complete') {
        // Reset attempt count for next atom
        setCurrentAttempt(1);
      }

      console.log('Level 1 response submitted:', response);
    } catch (err) {
      console.error('Failed to submit answer:', err);
      setError(err instanceof Error ? err.message : 'Failed to submit answer');
    } finally {
      setIsLoading(false);
    }
  };

  const handleFlashcardAnswer = async (remembered: boolean) => {
    if (hasAnswered || !sessionId || !currentAtom) return;

    try {
      setIsLoading(true);

      const responseTimeMs = Date.now() - questionStartTime;

      const submitRequest: SubmitLevel1ResponseRequest = {
        sessionId,
        atomId: currentAtom.atomId,
        userAnswer: remembered ? "remembered" : "forgot",
        responseTimeMs,
        requestedHint: showHint,
        notes: remembered ? "User remembered correctly" : "User didn't remember"
      };

      console.log('Submitting flashcard response:', submitRequest);
      const response = await level1ApiService.submitResponse(sessionId, submitRequest);

      setHasAnswered(true);
      setFeedback({
        isCorrect: response.isCorrect,
        message: response.feedback,
        explanation: response.explanation
      });

      // Update session progress if available
      if (response.progress) {
        setSessionData(prev => prev ? { ...prev, progress: response.progress } : null);
      }

      console.log('Flashcard response submitted:', response);
    } catch (err) {
      console.error('Failed to submit flashcard answer:', err);
      setError(err instanceof Error ? err.message : 'Failed to submit answer');
    } finally {
      setIsLoading(false);
    }
  };

  const handleNextLevel = () => {
    // Navigate to Level 2 with session and atom context
    router.push(`/review/session/level2?sessionId=${sessionId}&atomId=${currentAtom?.atomId}`);
  };



  const handleRequestHint = () => {
    setShowHint(true);
  };

  // Render question content based on type
  const renderQuestionContent = () => {
    if (!currentQuestion) return null;

    switch (currentQuestion.questionType) {
      case 'multiple_choice':
        return (
          <div className="space-y-4">
            {currentQuestion.options.map((option, index) => (
              <button
                key={index}
                onClick={() => setSelectedAnswer(option)}
                disabled={hasAnswered}
                className={`w-full p-4 text-left rounded-lg border-2 transition-all duration-200 ${
                  selectedAnswer === option
                    ? 'border-[var(--primary)] bg-[var(--primary)]/10'
                    : 'border-[var(--border)] hover:border-[var(--primary)]/50'
                } ${hasAnswered ? 'opacity-60 cursor-not-allowed' : 'cursor-pointer'}`}
              >
                <div className="flex items-center space-x-3">
                  <div className={`w-4 h-4 rounded-full border-2 ${
                    selectedAnswer === option
                      ? 'border-[var(--primary)] bg-[var(--primary)]'
                      : 'border-[var(--border)]'
                  }`}>
                    {selectedAnswer === option && (
                      <div className="w-2 h-2 bg-white rounded-full m-0.5" />
                    )}
                  </div>
                  <span className="text-[var(--foreground)]">{option}</span>
                </div>
              </button>
            ))}
          </div>
        );

      case 'true_false':
        return (
          <div className="space-y-4">
            {['True', 'False'].map((option) => (
              <button
                key={option}
                onClick={() => setSelectedAnswer(option.toLowerCase())}
                disabled={hasAnswered}
                className={`w-full p-4 text-center rounded-lg border-2 transition-all duration-200 ${
                  selectedAnswer === option.toLowerCase()
                    ? 'border-[var(--primary)] bg-[var(--primary)]/10'
                    : 'border-[var(--border)] hover:border-[var(--primary)]/50'
                } ${hasAnswered ? 'opacity-60 cursor-not-allowed' : 'cursor-pointer'}`}
              >
                <span className="text-lg font-medium text-[var(--foreground)]">{option}</span>
              </button>
            ))}
          </div>
        );

      case 'fill_in_blank':
        return (
          <div className="space-y-4">
            <input
              type="text"
              value={selectedAnswer}
              onChange={(e) => setSelectedAnswer(e.target.value)}
              disabled={hasAnswered}
              placeholder="Type your answer here..."
              className="w-full p-4 border-2 border-[var(--border)] rounded-lg focus:border-[var(--primary)] focus:outline-none text-[var(--foreground)] bg-[var(--background)]"
            />
          </div>
        );

      case 'flashcard':
        return (
          <div className="space-y-6">
            <div className="bg-white rounded-xl shadow-lg border-2 border-[var(--border)] p-8 min-h-[200px] flex items-center justify-center">
              {!showFlashcardBack ? (
                <div className="text-center">
                  <h3 className="text-xl font-semibold text-[var(--foreground)] mb-4">
                    {currentQuestion.front || currentQuestion.question}
                  </h3>
                  <button
                    onClick={() => setShowFlashcardBack(true)}
                    className="flex items-center space-x-2 mx-auto text-[var(--primary)] hover:text-[var(--primary)]/80 transition-colors"
                  >
                    <span>Show Answer</span>
                  </button>
                </div>
              ) : (
                <div className="text-center">
                  <h3 className="text-xl font-semibold text-[var(--foreground)] mb-6">
                    {currentQuestion.back || currentQuestion.correctAnswer}
                  </h3>
                  <div className="flex space-x-4 justify-center">
                    <button
                      onClick={() => handleFlashcardAnswer(false)}
                      disabled={hasAnswered}
                      className="px-6 py-3 bg-red-500 text-white rounded-lg hover:bg-red-600 transition-colors disabled:opacity-50"
                    >
                      Didn&apos;t Remember
                    </button>
                    <button
                      onClick={() => handleFlashcardAnswer(true)}
                      disabled={hasAnswered}
                      className="px-6 py-3 bg-green-500 text-white rounded-lg hover:bg-green-600 transition-colors disabled:opacity-50"
                    >
                      Remembered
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
                onClick={() => handleFlashcardAnswer(true)}
                disabled={hasAnswered}
                className="mt-4 px-6 py-3 bg-green-500 text-white rounded-lg hover:bg-green-600 transition-colors disabled:opacity-50"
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
  };

  // Helper function to get icon component
  const getIconComponent = (iconName: string) => {
    const icons = {
      CheckCircle,
      Target,
      MessageSquare,
      Brain,
      Star
    };
    return icons[iconName as keyof typeof icons] || CheckCircle;
  };

  // Loading state
  if (isLoading) {
    return (
      <div className="h-screen bg-[var(--background)] flex items-center justify-center">
        <div className="text-center">
          <div className="relative mx-auto w-16 h-16 mb-4">
            <div className="absolute inset-0 bg-gradient-to-r from-purple-400 via-pink-500 to-purple-600 rounded-full animate-spin opacity-20"></div>
            <div className="absolute inset-1 bg-[var(--card)] rounded-full flex items-center justify-center shadow-lg">
              <Brain className="w-8 h-8 text-[var(--primary)] animate-pulse" />
            </div>
          </div>
          <p className="text-[var(--foreground-secondary)]">Starting your Level 1 session...</p>
        </div>
      </div>
    );
  }

  // Error state
  if (error) {
    return (
      <div className="h-screen bg-[var(--background)] flex items-center justify-center">
        <div className="text-center max-w-md mx-auto p-6">
          <XCircle className="w-16 h-16 text-[var(--error)] mx-auto mb-4" />
          <h2 className="text-xl font-bold text-[var(--foreground)] mb-2">Session Error</h2>
          <p className="text-[var(--foreground-secondary)] mb-4">{error}</p>
          <button
            onClick={initializeSession}
            className="bg-gradient-to-r from-purple-500 to-pink-500 text-white px-6 py-3 rounded-lg hover:from-purple-600 hover:to-pink-600 transition-all duration-200 font-semibold"
          >
            Try Again
          </button>
        </div>
      </div>
    );
  }

  // No session data
  if (!sessionData || !currentAtom) {
    return (
      <div className="h-screen bg-[var(--background)] flex items-center justify-center">
        <div className="text-center">
          <Brain className="w-16 h-16 text-[var(--muted)] mx-auto mb-4" />
          <p className="text-[var(--foreground-secondary)]">No atoms available for review</p>
          <button
            onClick={handleBackToReview}
            className="mt-4 px-4 py-2 border border-[var(--border)] rounded-lg hover:bg-[var(--accent)] transition-colors"
          >
            Back to Review
          </button>
        </div>
      </div>
    );
  }

  // Main render - New clean design with sidebar
  return (
    <div className="h-screen bg-[var(--background)] flex overflow-hidden">
      {/* Main Layout */}
      <div className="flex w-full">

        {/* Main Content Area */}
        <div className="flex-1 flex flex-col h-screen overflow-hidden">
          {/* Top Section - Aligned Elements */}
          <div className="bg-[var(--background)] py-4 px-6">
            <div className="flex items-center justify-between">
              {/* Left: Header Section (no padding) */}
              <div className="flex items-center space-x-3">
                <button
                  onClick={handleBackToReview}
                  className="p-2 rounded-lg border border-[var(--border)] hover:bg-[var(--accent)] transition-colors"
                >
                  <ArrowLeft className="w-4 h-4 text-[var(--foreground-secondary)]" />
                </button>
                <div className="flex items-center space-x-2">
                  <div className="w-8 h-8 bg-gradient-to-br from-[var(--primary)] to-[var(--secondary)] rounded-lg flex items-center justify-center">
                    <Brain className="w-5 h-5 text-white" />
                  </div>
                  <div>
                    <h1 className="text-lg font-bold text-[var(--foreground)]">Level 1: Recognition</h1>
                    <p className="text-xs text-[var(--muted)]">{currentAtom?.title || 'Loading...'}</p>
                  </div>
                </div>
              </div>

              {/* Right: Progress Section (same size as header) */}
              <div className="flex flex-col items-end space-y-0">
                {/* Level Indicators */}
                <div className="flex items-center space-x-1">
                  {[1, 2, 3].map((level) => (
                    <div
                      key={level}
                      className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-medium ${
                        level === 1
                          ? 'bg-[var(--primary)] text-white'
                          : level < 1
                          ? 'bg-[var(--success)] text-white'
                          : 'bg-[var(--muted-light)] text-[var(--muted)]'
                      }`}
                    >
                      {level}
                    </div>
                  ))}
                </div>
                {/* Atom Count - same style as "Machine Learning Algorithms" */}
                <div className="text-xs text-[var(--muted)]">
                  {sessionData?.progress.completedAtoms || 0}/{sessionData?.progress.totalAtoms || 0} atom completed
                </div>
              </div>
            </div>
          </div>

          {!selectedQuestionType ? (
            // No question type selected - show welcome message
            <div className="flex-1 flex items-center justify-center p-8">
              <div className="text-center max-w-md">
                <div className="relative mx-auto w-20 h-20 mb-6">
                  <div className="absolute inset-0 bg-gradient-to-r from-purple-400 via-pink-500 to-purple-600 rounded-full animate-spin opacity-30"></div>
                  <div className="absolute inset-2 bg-[var(--card)] rounded-full flex items-center justify-center shadow-xl">
                    <Brain className="w-10 h-10 text-[var(--primary)]" />
                  </div>
                </div>
                <h2 className="text-2xl font-bold text-[var(--foreground)] mb-3">Ready to Learn?</h2>
                <p className="text-[var(--foreground-secondary)] mb-6">
                  Choose a question type from the sidebar to get started with your review session.
                </p>
              </div>
            </div>
          ) : isLoading && !currentQuestion ? (
            // Loading question
            <div className="flex-1 flex items-center justify-center">
              <div className="text-center">
                <div className="relative mx-auto w-16 h-16 mb-4">
                  <div className="absolute inset-0 bg-gradient-to-r from-purple-400 via-pink-500 to-purple-600 rounded-full animate-spin opacity-30"></div>
                  <div className="absolute inset-2 bg-[var(--card)] rounded-full flex items-center justify-center shadow-xl">
                    <Brain className="w-8 h-8 text-[var(--primary)] animate-pulse" />
                  </div>
                </div>
                <h3 className="text-lg font-semibold text-[var(--foreground)] mb-2">Generating Question...</h3>
                <p className="text-[var(--foreground-secondary)]">
                  Creating your {questionTypeOptions.find(q => q.id === selectedQuestionType)?.name.toLowerCase()} question
                </p>
              </div>
            </div>
          ) : currentQuestion ? (
            // Show question content
            <div className="flex-1 flex items-center justify-center p-8 overflow-y-auto">
              <div className="w-full max-w-4xl">
                <div className="bg-[var(--card)] rounded-2xl shadow-xl border border-[var(--border)] p-8">
                  {/* Question Type Badge */}
                  <div className="flex items-center justify-between mb-6">
                    <div className="flex items-center space-x-3">
                      <div className={`w-10 h-10 rounded-lg ${questionTypeOptions.find(q => q.id === selectedQuestionType)?.color} flex items-center justify-center text-white`}>
                        {(() => {
                          const IconComponent = getIconComponent(questionTypeOptions.find(q => q.id === selectedQuestionType)?.icon || 'CheckCircle');
                          return <IconComponent className="w-5 h-5" />;
                        })()}
                      </div>
                      <div>
                        <h3 className="font-semibold text-[var(--primary)] text-sm">
                          {questionTypeOptions.find(q => q.id === selectedQuestionType)?.name}
                        </h3>
                        <p className="text-xs text-[var(--muted)]">
                          {questionTypeOptions.find(q => q.id === selectedQuestionType)?.description}
                        </p>
                      </div>
                    </div>
                    <button
                      onClick={() => selectedQuestionType && handleQuestionTypeSelect(selectedQuestionType)}
                      disabled={isLoading}
                      className="px-4 py-2 bg-[var(--primary)] text-white rounded-lg hover:bg-[var(--primary-hover)] transition-colors text-sm font-medium disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      {isLoading ? 'Loading...' : 'Refresh'}
                    </button>
                  </div>

                  {/* Question Content - Simplified for now */}
                  <div className="space-y-6">
                    <div className="text-center">
                      <h2 className="text-xl font-bold text-[var(--foreground)] mb-4 leading-relaxed">
                        {currentQuestion.question}
                      </h2>
                      <p className="text-base text-[var(--foreground-secondary)]">{currentQuestion.guidance}</p>
                    </div>

                    {/* Question content rendered based on type */}
                    {renderQuestionContent()}
                  </div>

                  {/* Feedback Section */}
                  {feedback && (
                    <div className={`mt-6 p-4 rounded-xl border-2 ${
                      feedback.isCorrect
                        ? 'bg-gradient-to-r from-green-50 to-emerald-50 border-green-300'
                        : 'bg-gradient-to-r from-red-50 to-pink-50 border-red-300'
                    }`}>
                      <div className="flex items-start space-x-3">
                        {feedback.isCorrect ? (
                          <CheckCircle className="w-6 h-6 text-green-600 mt-1" />
                        ) : (
                          <XCircle className="w-6 h-6 text-red-600 mt-1" />
                        )}
                        <div>
                          <p className={`font-semibold mb-2 ${
                            feedback.isCorrect ? 'text-green-700' : 'text-red-700'
                          }`}>
                            {feedback.message}
                          </p>
                          {feedback.explanation && (
                            <p className={`text-sm ${
                              feedback.isCorrect ? 'text-green-600' : 'text-red-600'
                            }`}>
                              {feedback.explanation}
                            </p>
                          )}
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Action Buttons */}
                  <div className="flex justify-between items-center mt-6">
                    <div className="flex space-x-2">
                      {!showHint && currentQuestion.hint && !hasAnswered && (
                        <button
                          onClick={handleRequestHint}
                          className="flex items-center space-x-2 px-3 py-2 text-[var(--foreground-secondary)] hover:text-[var(--foreground)] transition-colors border border-[var(--border)] rounded-lg hover:bg-[var(--accent)] text-sm font-medium"
                        >
                          <HelpCircle className="w-4 h-4" />
                          <span>Hint</span>
                        </button>
                      )}
                    </div>

                    <div className="flex space-x-3">
                      {!hasAnswered && selectedAnswer && currentQuestion.questionType !== 'flashcard' && (
                        <button
                          onClick={handleSubmitAnswer}
                          disabled={isLoading}
                          className="bg-gradient-to-r from-blue-500 to-purple-500 text-white px-6 py-3 rounded-xl hover:from-blue-600 hover:to-purple-600 transition-all duration-200 font-semibold disabled:opacity-50"
                        >
                          {isLoading ? 'Submitting...' : 'Submit Answer'}
                        </button>
                      )}

                      {hasAnswered && (
                        <button
                          onClick={handleNextLevel}
                          className="bg-gradient-to-r from-purple-500 to-pink-500 text-white px-6 py-3 rounded-xl hover:from-purple-600 hover:to-pink-600 transition-all duration-200 font-semibold flex items-center space-x-2"
                        >
                          <span>Continue to Level 2</span>
                          <ChevronRight className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            // No question available
            <div className="flex-1 flex items-center justify-center">
              <div className="text-center">
                <Brain className="w-16 h-16 text-[var(--muted)] mx-auto mb-4" />
                <p className="text-[var(--foreground-secondary)]">No question available</p>
              </div>
            </div>
          )}
        </div>

        {/* Sidebar - Question Types (Right Side) */}
        <div
          className="bg-[var(--card)] flex-shrink-0 h-screen overflow-hidden"
          style={{ width: `${sidebarWidth}px` }}
        >
          {/* Sidebar Header */}
          <div className="p-4 border-b border-[var(--border)]">
            <h2 className="text-lg font-bold text-[var(--foreground)] mb-1">Question Types</h2>
            <p className="text-xs text-[var(--muted)]">Choose your preferred learning format</p>
          </div>

          {/* Question Type Cards */}
          <div className="p-3 space-y-2 overflow-y-auto h-full pb-3">
            {questionTypeOptions.map((option) => {
              const IconComponent = getIconComponent(option.icon);
              const isSelected = selectedQuestionType === option.id;
              return (
                <button
                  key={option.id}
                  onClick={() => handleQuestionTypeSelect(option.id)}
                  className={`w-full p-3 rounded-xl border-2 transition-all duration-200 text-left group ${
                    isSelected
                      ? 'border-[var(--primary)] bg-[var(--primary-light)] shadow-lg'
                      : 'border-[var(--border)] hover:border-[var(--primary)] hover:shadow-md hover:bg-[var(--accent)]'
                  }`}
                >
                  <div className="flex items-center space-x-3">
                    <div className={`w-10 h-10 rounded-lg ${option.color} flex items-center justify-center text-white flex-shrink-0`}>
                      <IconComponent className="w-5 h-5" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <h3 className="font-semibold text-[var(--foreground)] text-sm mb-1">{option.name}</h3>
                      <p className="text-xs text-[var(--muted)] leading-tight">{option.description}</p>
                    </div>
                  </div>
                </button>
              );
            })}

            {/* Attempt indicator */}
            {currentAttempt > 1 && (
              <div className="mt-3 p-3 bg-gradient-to-r from-orange-50 to-amber-50 border border-orange-200 rounded-xl">
                <div className="flex items-center space-x-2">
                  <div className="w-6 h-6 bg-orange-500 rounded-full flex items-center justify-center">
                    <span className="text-white text-xs font-bold">{currentAttempt}</span>
                  </div>
                  <div>
                    <p className="text-orange-700 font-semibold text-xs">Retry Attempt</p>
                    <p className="text-orange-600 text-xs">Attempt {currentAttempt} of {maxAttempts}</p>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );


}

export default function Level1SessionPage() {
  return (
    <Suspense fallback={
      <div className="h-screen bg-[var(--background)] flex items-center justify-center">
        <div className="text-center">
          <div className="relative mx-auto w-16 h-16 mb-4">
            <div className="absolute inset-0 bg-gradient-to-r from-purple-400 via-pink-500 to-purple-600 rounded-full animate-spin opacity-20"></div>
            <div className="absolute inset-1 bg-[var(--card)] rounded-full flex items-center justify-center shadow-lg">
              <Brain className="w-8 h-8 text-[var(--primary)] animate-pulse" />
            </div>
          </div>
          <p className="text-[var(--foreground-secondary)]">Loading Level 1 session...</p>
        </div>
      </div>
    }>
      <Level1SessionPageContent />
    </Suspense>
  );
}

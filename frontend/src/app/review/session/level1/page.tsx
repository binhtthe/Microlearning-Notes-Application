"use client";

import { useState, useEffect, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  ArrowLeft,
  Brain,
  CheckCircle,
  XCircle,
  Lightbulb,
  RotateCcw,
  Eye,
  HelpCircle,
  ChevronRight,
  Target,
  MessageSquare,
  Star,
  Sparkles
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

// Question type options using app's consistent color scheme
const questionTypeOptions: QuestionTypeOption[] = [
  {
    id: 'multiple_choice',
    name: 'Multiple Choice',
    description: 'Choose from 4 options (A, B, C, D)',
    icon: 'CheckCircle',
    color: 'from-purple-400 to-purple-500'
  },
  {
    id: 'true_false',
    name: 'True/False',
    description: 'Simple true or false questions',
    icon: 'Target',
    color: 'from-purple-500 to-pink-500'
  },
  {
    id: 'fill_in_blank',
    name: 'Fill in Blank',
    description: 'Complete the missing word',
    icon: 'MessageSquare',
    color: 'from-pink-400 to-purple-500'
  },
  {
    id: 'flashcard',
    name: 'Flashcard',
    description: 'Front and back card review',
    icon: 'Brain',
    color: 'from-purple-400 to-pink-400'
  },
  {
    id: 'matching',
    name: 'Matching',
    description: 'Match terms with definitions',
    icon: 'Star',
    color: 'from-pink-500 to-purple-600'
  }
];

// API service functions
const level1ApiService = {
  async startSession(userId: string, preferences: { preferredQuestionTypes?: string[], disabledQuestionTypes?: string[] } = {}): Promise<StartLevel1ReviewSessionResponse> {
    const requestBody: StartLevel1ReviewSessionRequest = {
      userId,
      sessionType: "level1_focused",
      maxAtoms: 15,
      shuffleOrder: false,
      showHints: true,
      preferredQuestionTypes: preferences.preferredQuestionTypes || [],
      disabledQuestionTypes: preferences.disabledQuestionTypes || []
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

  async getNextQuestion(sessionId: string, preferredQuestionType?: string): Promise<LevelQuestionData> {
    const requestBody = {
      sessionId,
      currentAtomId: "",
      skipCurrent: false,
      preferredQuestionType: preferredQuestionType || ""
    };

    const response = await fetch(`${API_URL}/reviews/level1/sessions/${sessionId}/questions/next`, {
      method: 'POST',
      headers: {
        ...getAuthHeaders(),
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(requestBody)
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`Failed to get next question: ${response.status} - ${errorText}`);
    }

    const apiResponse: ApiResponse<LevelQuestionData> = await response.json();

    if (!apiResponse.success || !apiResponse.data) {
      throw new Error(apiResponse.error || 'Failed to get next question');
    }

    return apiResponse.data;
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
  const [currentLevel, setCurrentLevel] = useState(1);

  // Initialize session on component mount
  useEffect(() => {
    initializeSession();
  }, []);

  const initializeSession = async () => {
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
      const sessionResponse = await level1ApiService.startSession(userId);

      setSessionId(sessionResponse.sessionId);
      setSessionData(sessionResponse);

      if (sessionResponse.atomsToReview.length > 0) {
        setCurrentAtom(sessionResponse.atomsToReview[0]);
      }

      if (sessionResponse.currentQuestion) {
        setCurrentQuestion(sessionResponse.currentQuestion);
      }

      console.log('Level 1 session initialized:', sessionResponse);
    } catch (err) {
      console.error('Failed to initialize Level 1 session:', err);
      setError(err instanceof Error ? err.message : 'Failed to start session');
    } finally {
      setIsLoading(false);
    }
  };

  // Generate question using API
  const generateQuestion = async (questionType: QuestionType): Promise<void> => {
    if (!sessionId) {
      console.error('No session ID available for question generation');
      return;
    }

    try {
      setIsLoading(true);
      console.log('Generating question of type:', questionType);

      const question = await level1ApiService.getNextQuestion(sessionId, questionType);
      setCurrentQuestion(question);
      setQuestionStartTime(Date.now());

      console.log('Generated question:', question);
    } catch (err) {
      console.error('Failed to generate question:', err);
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

    await generateQuestion(questionType);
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
    if (currentLevel < 3) {
      // Progress to next level
      const nextLevel = currentLevel + 1;
      setCurrentLevel(nextLevel);
      setSelectedQuestionType(null);
      setCurrentQuestion(null);
      setSelectedAnswer('');
      setShowFlashcardBack(false);
      setShowHint(false);
      setHasAnswered(false);
      setFeedback(null);

      // Level completed - progress tracking can be added here
    } else {
      // All levels completed, go to next atom or finish
      router.push('/review');
    }
  };

  const handleTryAgain = () => {
    setSelectedAnswer('');
    setShowFlashcardBack(false);
    setShowHint(false);
    setHasAnswered(false);
    setFeedback(null);
  };

  const handleRequestHint = () => {
    setShowHint(true);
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

  // Main render - No scrolling design (100vh)
  if (!selectedQuestionType) {
    // Question type selection screen
    return (
      <div className="h-screen bg-[var(--background)] flex flex-col overflow-hidden">
        {/* Compact Header */}
        <div className="bg-[var(--card)] border-b border-[var(--border)] px-4 py-3 flex-shrink-0">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-3">
              <button
                onClick={handleBackToReview}
                className="p-2 rounded-lg border border-[var(--border)] hover:bg-[var(--accent)] transition-colors"
              >
                <ArrowLeft className="w-4 h-4 text-[var(--foreground-secondary)]" />
              </button>
              <div>
                <h1 className="text-lg font-bold text-[var(--foreground)]">Level {currentLevel}: Recognition</h1>
                <p className="text-xs text-[var(--muted)]">{currentAtom.title}</p>
              </div>
            </div>

            {/* Session Progress */}
            <div className="flex items-center space-x-2">
              <div className="text-xs text-[var(--muted)]">
                {sessionData.progress.completedAtoms}/{sessionData.progress.totalAtoms} atoms
              </div>
              <div className="flex items-center space-x-1">
                {[1, 2, 3].map((level) => (
                  <div
                    key={level}
                    className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-medium ${
                      level === currentLevel
                        ? 'bg-[var(--primary)] text-white'
                        : level < currentLevel
                        ? 'bg-[var(--success)] text-white'
                        : 'bg-[var(--muted-light)] text-[var(--muted)]'
                    }`}
                  >
                    {level}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Main Content - Optimized for no scrolling */}
        <div className="flex-1 flex items-center justify-center p-4 min-h-0">
          <div className="max-w-4xl w-full">
            {/* Compact Header Section */}
            <div className="text-center mb-6">
              <div className="relative mx-auto w-16 h-16 mb-3">
                <div className="absolute inset-0 bg-gradient-to-r from-purple-400 via-pink-500 to-purple-600 rounded-full animate-spin-slow opacity-20"></div>
                <div className="absolute inset-1 bg-[var(--card)] rounded-full flex items-center justify-center shadow-lg">
                  <Brain className="w-8 h-8 text-[var(--primary)]" />
                </div>
                <div className="absolute -top-1 -right-1 w-4 h-4 bg-[var(--pink)] rounded-full flex items-center justify-center">
                  <Sparkles className="w-2 h-2 text-white" />
                </div>
              </div>
              <h2 className="text-xl font-bold bg-gradient-to-r from-purple-600 to-pink-600 bg-clip-text text-transparent mb-2">
                Choose Your Question Type
              </h2>
              <p className="text-sm text-[var(--foreground-secondary)]">Select the format that works best for your learning style</p>
            </div>

            {/* Compact Grid */}
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3">
              {questionTypeOptions.map((option) => {
                const IconComponent = getIconComponent(option.icon);
                return (
                  <button
                    key={option.id}
                    onClick={() => handleQuestionTypeSelect(option.id)}
                    className="group p-4 rounded-xl border-2 border-transparent bg-[var(--card)] hover:border-[var(--primary)] hover:shadow-md transition-all duration-200"
                  >
                    <div className={`w-10 h-10 rounded-lg bg-gradient-to-r ${option.color} flex items-center justify-center text-white mb-3 mx-auto group-hover:scale-110 transition-transform`}>
                      <IconComponent className="w-5 h-5" />
                    </div>
                    <h3 className="font-semibold text-[var(--foreground)] text-sm mb-1">{option.name}</h3>
                    <p className="text-xs text-[var(--muted)] leading-tight">{option.description}</p>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Question display screen
  return (
    <div className="h-screen bg-[var(--background)] flex flex-col overflow-hidden">
      {/* Compact Header */}
      <div className="bg-[var(--card)] border-b border-[var(--border)] px-4 py-3 flex-shrink-0">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <button
              onClick={() => setSelectedQuestionType(null)}
              className="p-2 rounded-lg border border-[var(--border)] hover:bg-[var(--accent)] transition-colors"
            >
              <ArrowLeft className="w-4 h-4 text-[var(--foreground-secondary)]" />
            </button>
            <div>
              <h1 className="text-lg font-bold text-[var(--foreground)]">Level {currentLevel}: Recognition</h1>
              <p className="text-xs text-[var(--muted)]">{currentAtom.title}</p>
            </div>
          </div>

          {/* Session Progress */}
          <div className="flex items-center space-x-2">
            <div className="text-xs text-[var(--muted)]">
              {sessionData.progress.completedAtoms}/{sessionData.progress.totalAtoms} atoms
            </div>
            <div className="flex items-center space-x-1">
              {[1, 2, 3].map((level) => (
                <div
                  key={level}
                  className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-medium ${
                    level === currentLevel
                      ? 'bg-[var(--primary)] text-white'
                      : level < currentLevel
                      ? 'bg-[var(--success)] text-white'
                      : 'bg-[var(--muted-light)] text-[var(--muted)]'
                  }`}
                >
                  {level}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Question Type Badge - Compact */}
      <div className="bg-[var(--primary-light)] border-b border-[var(--border)] px-4 py-2 flex-shrink-0">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <div className={`w-8 h-8 rounded-lg bg-gradient-to-r ${questionTypeOptions.find(q => q.id === selectedQuestionType)?.color} flex items-center justify-center text-white`}>
              {(() => {
                const IconComponent = getIconComponent(questionTypeOptions.find(q => q.id === selectedQuestionType)?.icon || 'CheckCircle');
                return <IconComponent className="w-4 h-4" />;
              })()}
            </div>
            <div>
              <h3 className="font-semibold text-[var(--primary)] text-sm">
                {questionTypeOptions.find(q => q.id === selectedQuestionType)?.name}
              </h3>
              <p className="text-xs text-[var(--primary)]">
                {questionTypeOptions.find(q => q.id === selectedQuestionType)?.description}
              </p>
            </div>
          </div>

          <button
            onClick={() => selectedQuestionType && handleQuestionTypeSelect(selectedQuestionType)}
            disabled={isLoading}
            className="px-3 py-1 bg-[var(--primary)] text-white rounded-lg hover:bg-[var(--primary-hover)] transition-colors text-xs font-medium disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {isLoading ? 'Generating...' : 'New Question'}
          </button>
        </div>
      </div>

      {/* Main Content Area - Optimized for no scrolling */}
      <div className="flex-1 flex items-center justify-center p-4 min-h-0">
        <div className="max-w-4xl w-full h-full flex items-center justify-center">
          {currentQuestion && (
            <div className="bg-[var(--card)] rounded-xl shadow-lg border border-[var(--border)] p-6 w-full max-h-full overflow-hidden">
              {/* Question Content */}
              {currentQuestion.questionType === 'multiple_choice' && (
                <div className="space-y-4">
                  <div className="text-center">
                    <h2 className="text-xl font-bold text-[var(--foreground)] mb-3">
                      {currentQuestion.question}
                    </h2>
                    <p className="text-sm text-[var(--foreground-secondary)]">{currentQuestion.guidance}</p>
                  </div>

                  <div className="space-y-2">
                    {currentQuestion.options.map((option, index) => {
                      const labels = ['A', 'B', 'C', 'D'];
                      return (
                        <button
                          key={index}
                          onClick={() => setSelectedAnswer(option)}
                          disabled={hasAnswered}
                          className={`w-full p-3 text-left rounded-lg border-2 transition-all duration-200 ${
                            selectedAnswer === option
                              ? 'border-[var(--primary)] bg-[var(--primary-light)]'
                              : 'border-[var(--border)] hover:border-[var(--primary)]'
                          } ${hasAnswered ? 'opacity-60 cursor-not-allowed' : 'cursor-pointer'}`}
                        >
                          <div className="flex items-center space-x-3">
                            <div className={`w-7 h-7 rounded-full border-2 flex items-center justify-center font-bold text-sm ${
                              selectedAnswer === option
                                ? 'border-[var(--primary)] bg-[var(--primary)] text-white'
                                : 'border-[var(--border)] text-[var(--muted)]'
                            }`}>
                              {labels[index]}
                            </div>
                            <span className="text-[var(--foreground)] font-medium text-sm">{option}</span>
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  {selectedAnswer && !hasAnswered && (
                    <button
                      onClick={handleSubmitAnswer}
                      disabled={isLoading}
                      className="w-full bg-gradient-to-r from-purple-500 to-pink-500 text-white py-3 px-6 rounded-lg hover:from-purple-600 hover:to-pink-600 transition-all duration-200 font-semibold disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      {isLoading ? 'Submitting...' : 'Submit Answer'}
                    </button>
                  )}
                </div>
              )}

              {currentQuestion.questionType === 'true_false' && (
                <div className="space-y-4">
                  <div className="text-center">
                    <h2 className="text-xl font-bold text-[var(--foreground)] mb-3">
                      {currentQuestion.question}
                    </h2>
                    <p className="text-sm text-[var(--foreground-secondary)]">{currentQuestion.guidance}</p>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <button
                      onClick={() => setSelectedAnswer('true')}
                      disabled={hasAnswered}
                      className={`p-6 rounded-lg border-2 transition-all duration-200 ${
                        selectedAnswer === 'true'
                          ? 'border-[var(--success)] bg-[var(--success-light)]'
                          : 'border-[var(--border)] hover:border-[var(--success)]'
                      } ${hasAnswered ? 'opacity-60 cursor-not-allowed' : 'cursor-pointer'}`}
                    >
                      <div className="text-center">
                        <CheckCircle className="w-10 h-10 mx-auto mb-2 text-[var(--success)]" />
                        <span className="text-lg font-bold text-[var(--foreground)]">True</span>
                      </div>
                    </button>

                    <button
                      onClick={() => setSelectedAnswer('false')}
                      disabled={hasAnswered}
                      className={`p-6 rounded-lg border-2 transition-all duration-200 ${
                        selectedAnswer === 'false'
                          ? 'border-[var(--error)] bg-[var(--error-light)]'
                          : 'border-[var(--border)] hover:border-[var(--error)]'
                      } ${hasAnswered ? 'opacity-60 cursor-not-allowed' : 'cursor-pointer'}`}
                    >
                      <div className="text-center">
                        <XCircle className="w-10 h-10 mx-auto mb-2 text-[var(--error)]" />
                        <span className="text-lg font-bold text-[var(--foreground)]">False</span>
                      </div>
                    </button>
                  </div>

                  {selectedAnswer && !hasAnswered && (
                    <button
                      onClick={handleSubmitAnswer}
                      disabled={isLoading}
                      className="w-full bg-gradient-to-r from-purple-500 to-pink-500 text-white py-3 px-6 rounded-lg hover:from-purple-600 hover:to-pink-600 transition-all duration-200 font-semibold disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      {isLoading ? 'Submitting...' : 'Submit Answer'}
                    </button>
                  )}
                </div>
              )}

              {currentQuestion.questionType === 'fill_in_blank' && (
                <div className="space-y-4">
                  <div className="text-center">
                    <h2 className="text-xl font-bold text-[var(--foreground)] mb-3">
                      {currentQuestion.question}
                    </h2>
                    <p className="text-sm text-[var(--foreground-secondary)]">{currentQuestion.guidance}</p>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    {currentQuestion.options.map((option, index) => (
                      <button
                        key={index}
                        onClick={() => setSelectedAnswer(option)}
                        disabled={hasAnswered}
                        className={`p-3 text-center rounded-lg border-2 transition-all duration-200 ${
                          selectedAnswer === option
                            ? 'border-[var(--secondary)] bg-[var(--secondary-light)]'
                            : 'border-[var(--border)] hover:border-[var(--secondary)]'
                        } ${hasAnswered ? 'opacity-60 cursor-not-allowed' : 'cursor-pointer'}`}
                      >
                        <span className="font-semibold text-[var(--foreground)]">{option}</span>
                      </button>
                    ))}
                  </div>

                  {selectedAnswer && !hasAnswered && (
                    <button
                      onClick={handleSubmitAnswer}
                      disabled={isLoading}
                      className="w-full bg-gradient-to-r from-purple-500 to-pink-500 text-white py-3 px-6 rounded-lg hover:from-purple-600 hover:to-pink-600 transition-all duration-200 font-semibold disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      {isLoading ? 'Submitting...' : 'Submit Answer'}
                    </button>
                  )}
                </div>
              )}

              {currentQuestion.questionType === 'flashcard' && (
                <div className="space-y-4">
                  <div className="bg-gradient-to-br from-purple-50 to-pink-50 rounded-xl p-6 min-h-[250px] flex items-center justify-center border-2 border-[var(--primary-light)]">
                    {!showFlashcardBack ? (
                      <div className="text-center">
                        <h2 className="text-xl font-bold text-[var(--foreground)] mb-6">
                          {currentQuestion.front || currentQuestion.question}
                        </h2>
                        <button
                          onClick={() => setShowFlashcardBack(true)}
                          className="bg-gradient-to-r from-purple-500 to-pink-500 text-white px-6 py-3 rounded-lg hover:from-purple-600 hover:to-pink-600 transition-all duration-200 font-semibold flex items-center space-x-2 mx-auto"
                        >
                          <Eye className="w-4 h-4" />
                          <span>Show Answer</span>
                        </button>
                      </div>
                    ) : (
                      <div className="text-center">
                        <h3 className="text-lg font-semibold text-[var(--foreground)] mb-6">
                          {currentQuestion.back || currentQuestion.correctAnswer}
                        </h3>

                        {!hasAnswered && (
                          <div className="grid grid-cols-2 gap-3">
                            <button
                              onClick={() => handleFlashcardAnswer(false)}
                              className="bg-gradient-to-r from-red-500 to-red-600 text-white py-2 px-4 rounded-lg hover:from-red-600 hover:to-red-700 transition-all duration-200 font-semibold text-sm"
                            >
                              Didn&apos;t Remember
                            </button>
                            <button
                              onClick={() => handleFlashcardAnswer(true)}
                              className="bg-gradient-to-r from-green-500 to-green-600 text-white py-2 px-4 rounded-lg hover:from-green-600 hover:to-green-700 transition-all duration-200 font-semibold text-sm"
                            >
                              Remembered!
                            </button>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {currentQuestion.questionType === 'matching' && (
                <div className="space-y-4">
                  <div className="text-center">
                    <h2 className="text-xl font-bold text-[var(--foreground)] mb-3">
                      {currentQuestion.question}
                    </h2>
                    <p className="text-sm text-[var(--foreground-secondary)]">Click on matching pairs</p>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <h3 className="font-semibold text-[var(--foreground)] text-center text-sm">Terms</h3>
                      {currentQuestion.pairs?.map((pair, index) => (
                        <button
                          key={`term-${index}`}
                          className="w-full p-3 bg-[var(--pink-light)] border-2 border-[var(--pink)] rounded-lg hover:border-[var(--pink-hover)] transition-colors"
                        >
                          <span className="font-medium text-[var(--foreground)] text-sm">{pair.term}</span>
                        </button>
                      ))}
                    </div>

                    <div className="space-y-2">
                      <h3 className="font-semibold text-[var(--foreground)] text-center text-sm">Descriptions</h3>
                      {currentQuestion.pairs?.map((pair, index) => (
                        <button
                          key={`desc-${index}`}
                          className="w-full p-3 bg-[var(--secondary-light)] border-2 border-[var(--secondary)] rounded-lg hover:border-[var(--secondary-hover)] transition-colors"
                        >
                          <span className="font-medium text-[var(--foreground)] text-sm">{pair.description}</span>
                        </button>
                      ))}
                    </div>
                  </div>

                  <button
                    onClick={handleSubmitAnswer}
                    disabled={isLoading}
                    className="w-full bg-gradient-to-r from-purple-500 to-pink-500 text-white py-3 px-6 rounded-lg hover:from-purple-600 hover:to-pink-600 transition-all duration-200 font-semibold disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {isLoading ? 'Checking...' : 'Check Matches'}
                  </button>
                </div>
              )}

              {/* Compact Feedback Section */}
              {feedback && (
                <div className={`mt-4 p-4 rounded-lg border-2 ${
                  feedback.isCorrect
                    ? 'bg-[var(--success-light)] border-[var(--success)]'
                    : 'bg-[var(--error-light)] border-[var(--error)]'
                }`}>
                  <div className="flex items-start space-x-2">
                    {feedback.isCorrect ? (
                      <CheckCircle className="w-5 h-5 text-[var(--success)] mt-0.5" />
                    ) : (
                      <XCircle className="w-5 h-5 text-[var(--error)] mt-0.5" />
                    )}
                    <div>
                      <p className={`font-semibold text-sm mb-1 ${
                        feedback.isCorrect ? 'text-[var(--success)]' : 'text-[var(--error)]'
                      }`}>
                        {feedback.message}
                      </p>
                      {feedback.explanation && (
                        <p className={`text-xs ${
                          feedback.isCorrect ? 'text-[var(--success)]' : 'text-[var(--error)]'
                        }`}>
                          {feedback.explanation}
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* Compact Hint Section */}
              {showHint && currentQuestion.hint && (
                <div className="mt-4 p-3 bg-[var(--warning-light)] border-2 border-[var(--warning)] rounded-lg">
                  <div className="flex items-start space-x-2">
                    <Lightbulb className="w-4 h-4 text-[var(--warning)] mt-0.5" />
                    <div>
                      <p className="font-medium text-[var(--warning)] text-xs mb-1">Hint:</p>
                      <p className="text-[var(--warning)] text-xs">{currentQuestion.hint}</p>
                    </div>
                  </div>
                </div>
              )}

              {/* Compact Action Buttons */}
              <div className="flex justify-between items-center mt-4">
                <div className="flex space-x-2">
                  {!showHint && currentQuestion.hint && !hasAnswered && (
                    <button
                      onClick={handleRequestHint}
                      className="flex items-center space-x-1 px-3 py-2 text-[var(--foreground-secondary)] hover:text-[var(--foreground)] transition-colors border border-[var(--border)] rounded-lg hover:bg-[var(--accent)] text-xs"
                    >
                      <HelpCircle className="w-3 h-3" />
                      <span>Hint</span>
                    </button>
                  )}

                  {!hasAnswered && (
                    <button
                      onClick={handleTryAgain}
                      className="flex items-center space-x-1 px-3 py-2 text-[var(--foreground-secondary)] hover:text-[var(--foreground)] transition-colors border border-[var(--border)] rounded-lg hover:bg-[var(--accent)] text-xs"
                    >
                      <RotateCcw className="w-3 h-3" />
                      <span>Reset</span>
                    </button>
                  )}
                </div>

                {hasAnswered && (
                  <button
                    onClick={handleNextLevel}
                    className="bg-gradient-to-r from-purple-500 to-pink-500 text-white px-6 py-2 rounded-lg hover:from-purple-600 hover:to-pink-600 transition-all duration-200 font-semibold flex items-center space-x-2 text-sm"
                  >
                    <span>{currentLevel < 3 ? `Continue to Level ${currentLevel + 1}` : 'Complete Atom'}</span>
                    <ChevronRight className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>
          )}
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

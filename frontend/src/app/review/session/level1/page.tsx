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

import {
  formatErrorMessage,
  formatFlashcardMessage,
  AUTO_CLEAR_TIMEOUT,
  questionTypeOptions,
  getNotificationStyle
} from '@/utils/level1Utils';
import { getAuthHeaders, getCurrentUserId } from '@/utils/auth';
import { API_URL } from '@/API/URIB';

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
  remainingAttempts?: number; // New: remaining attempts for this atom
  showContinueChoice?: boolean; // New: whether to show continue/schedule choice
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



interface Level1ContinueChoiceRequest {
  sessionId: string;
  atomId: string;
  choice: string; // "continue_later" or "schedule_review"
  scheduledDate?: string; // ISO string, only used when choice is "schedule_review"
}

interface Level1ContinueChoiceResponse {
  success: boolean;
  message: string;
  nextAction: string; // "continue_to_next", "scheduled", "error"
  nextReviewDate?: string;
  remainingAttempts?: number;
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





// Question type imports from utils
type QuestionType = 'multiple_choice' | 'true_false' | 'fill_in_blank' | 'flashcard' | 'matching';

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

  async generateQuestion(sessionId: string, atomId: string, questionType?: string, preferences: { preferredQuestionTypes?: string[], disabledQuestionTypes?: string[] } = {}): Promise<Level1QuestionResponse> {
    const requestBody = {
      sessionId,
      atomId,
      questionType,
      preferredQuestionTypes: preferences.preferredQuestionTypes || [],
      disabledQuestionTypes: preferences.disabledQuestionTypes || [],
      showHints: true,
      avoidLastQuestionType: true
    };

    console.log('🔍 Frontend: Sending question generation request:', requestBody);
    console.log('🎯 Frontend: Requested question type:', questionType);
    console.log('📋 Frontend: Preferred question types:', preferences.preferredQuestionTypes);

    const response = await fetch(`${API_URL}/reviews/level1/sessions/${sessionId}/questions`, {
      method: 'POST',
      headers: {
        ...getAuthHeaders(),
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(requestBody)
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error('❌ Frontend: Question generation failed:', response.status, errorText);
      throw new Error(`Failed to generate Level 1 question: ${response.status} - ${errorText}`);
    }

    const apiResponse: ApiResponse<Level1QuestionResponse> = await response.json();
    console.log('✅ Frontend: Received question generation response:', apiResponse);

    if (apiResponse.data) {
      console.log('📝 Frontend: Generated question type:', apiResponse.data.questionType);
      console.log('🎯 Frontend: Question text:', apiResponse.data.questionText);
    }

    if (!apiResponse.success || !apiResponse.data) {
      throw new Error(apiResponse.error || 'Failed to generate Level 1 question');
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

  async submitContinueChoice(sessionId: string, request: Level1ContinueChoiceRequest): Promise<Level1ContinueChoiceResponse> {
    const response = await fetch(`${API_URL}/reviews/level1/sessions/${sessionId}/continue-choice`, {
      method: 'POST',
      headers: {
        ...getAuthHeaders(),
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(request)
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`Failed to submit continue choice: ${response.status} - ${errorText}`);
    }

    const apiResponse: ApiResponse<Level1ContinueChoiceResponse> = await response.json();

    if (!apiResponse.success || !apiResponse.data) {
      throw new Error(apiResponse.error || 'Failed to submit continue choice');
    }

    return apiResponse.data;
  },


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
  const [questionTypesLocked, setQuestionTypesLocked] = useState(false);

  // Progress state
  const [currentAttempt, setCurrentAttempt] = useState<number>(1);
  const [maxAttempts] = useState<number>(3);
  const [, setAttemptedQuestionTypes] = useState<Set<QuestionType>>(new Set());
  const [hasCorrectAnswer, setHasCorrectAnswer] = useState<boolean>(false);

  // Continue choice state (for Strategy 3)
  const [showContinueChoice, setShowContinueChoice] = useState(false);
  const [remainingAttempts, setRemainingAttempts] = useState<number | null>(null);
  const [currentAtomForChoice, setCurrentAtomForChoice] = useState<string | null>(null);

  // Refresh button state
  const [showRefreshButton, setShowRefreshButton] = useState(false);
  const [showMaxAttemptsChoice, setShowMaxAttemptsChoice] = useState(false);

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
      // Start session WITHOUT question generation - user will choose question type first
      const sessionResponse = await level1ApiService.startSession(userId);

      setSessionId(sessionResponse.sessionId);
      setSessionData(sessionResponse);

      if (sessionResponse.atomsToReview.length > 0) {
        setCurrentAtom(sessionResponse.atomsToReview[0]);
        // Reset state for new atom
        setCurrentAttempt(1);
        setAttemptedQuestionTypes(new Set());
        setHasCorrectAnswer(false);
      }

      // Note: currentQuestion will be null initially since session start no longer generates questions
      // User needs to choose question type first, then we'll call the separate question generation endpoint
      console.log('Session started successfully - user will choose question type to generate first question');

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
      console.log('🚀 Frontend: Generating question for specific type:', questionType);
      console.log('📋 Frontend: Session ID:', sessionId);
      console.log('🔬 Frontend: Atom ID:', currentAtom.atomId);

      // Use new generate question endpoint with specific type
      const questionResponse = await level1ApiService.generateQuestion(
        sessionId,
        currentAtom.atomId,
        questionType,
        { preferredQuestionTypes: [questionType] }
      );

      console.log('✅ Frontend: Received question response:', questionResponse);
      console.log('🎯 Frontend: Response question type:', questionResponse.questionType);
      console.log('📝 Frontend: Response question text:', questionResponse.questionText);

      // Convert Level1QuestionResponse to LevelQuestionData format
      const newQuestion: LevelQuestionData = {
        level: 1,
        atomId: questionResponse.atomId,
        question: questionResponse.questionText,
        questionType: questionResponse.questionType,
        options: questionResponse.options || [],
        correctAnswer: questionResponse.correctAnswer,
        guidance: questionResponse.guidance || '',
        hint: questionResponse.hint || '',
        showHint: false,
        attemptNumber: questionResponse.attemptNumber || 1,
        maxAttempts: questionResponse.maxAttempts || 3,
        front: questionResponse.front,
        back: questionResponse.back,
        pairs: questionResponse.pairs
      };

      setCurrentQuestion(newQuestion);
      setQuestionStartTime(Date.now());
      console.log('🎉 Frontend: Set current question:', newQuestion);
      console.log('🔍 Frontend: Final question type in state:', newQuestion.questionType);
    } catch (err) {
      console.error('❌ Frontend: Failed to generate question for type:', questionType, err);
      setError(err instanceof Error ? err.message : 'Failed to generate question');
    } finally {
      setIsLoading(false);
    }
  };

  // Event handlers
  const handleBackToReview = () => {
    // Check if current atom has remaining attempts before exiting
    if (currentAtom && currentAtomForChoice === currentAtom.atomId && remainingAttempts && remainingAttempts > 0) {
      // Show continue choice modal
      setShowContinueChoice(true);
      return; // Don't exit yet
    }

    // No remaining attempts - proceed with exit
    router.push('/review');
  };

  const handleQuestionTypeSelect = async (questionType: QuestionType) => {
    console.log('🎯 Frontend: User selected question type:', questionType);

    setSelectedQuestionType(questionType);
    setSelectedAnswer('');
    setShowFlashcardBack(false);
    setShowHint(false);
    setHasAnswered(false);
    setFeedback(null);
    setQuestionTypesLocked(true); // Lock other question types
    setShowRefreshButton(false); // Clear refresh button when user selects a question type

    console.log('📋 Frontend: Updated selectedQuestionType state to:', questionType);

    // Track that this question type has been attempted
    setAttemptedQuestionTypes(prev => new Set(prev).add(questionType));

    // Strategy 3: Generate a new question with the specific question type selected by user
    console.log('🚀 Frontend: About to generate question with type:', questionType);
    await generateQuestionWithType(questionType);
  };

  const handleSubmitAnswer = async () => {
    if (hasAnswered || !selectedAnswer || !currentQuestion || !sessionId || !currentAtom || currentAttempt > maxAttempts) return;

    try {
      setIsLoading(true);
      setError(null); // Clear any previous errors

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

      // Track if user got a correct answer (needed for Level 2 access)
      if (response.isCorrect) {
        setHasCorrectAnswer(true);
        // Clear remaining attempts tracking when answer is correct
        setRemainingAttempts(null);
        setCurrentAtomForChoice(null);
      } else if (response.remainingAttempts) {
        // For incorrect answers with remaining attempts, track them for potential exit choice
        setRemainingAttempts(response.remainingAttempts);
        setCurrentAtomForChoice(currentAtom.atomId);
      }

      // Handle incorrect answers - check if max attempts reached
      if (!response.isCorrect && response.nextAction === 'retry') {
        console.log(`Incorrect answer - attempt ${currentAttempt}/${maxAttempts}. User will choose question type for retry`);

        // Check if this was the last attempt
        if (currentAttempt >= maxAttempts) {
          // Max attempts reached - lock everything and show choice modal
          setQuestionTypesLocked(true);
          setShowRefreshButton(false);
          setFeedback(prevFeedback => prevFeedback ? {
            ...prevFeedback,
            message: `Maximum attempts reached. You've used all ${maxAttempts} attempts without getting a correct answer.`
          } : prevFeedback);

          setTimeout(() => {
            setShowMaxAttemptsChoice(true);
          }, 1000);
          return;
        }

        // Increment attempt count
        setCurrentAttempt(prev => {
          const newAttempt = prev + 1;
          // Update feedback message with correct remaining attempts
          const remainingAttempts = maxAttempts - newAttempt;
          setFeedback(prevFeedback => prevFeedback ? {
            ...prevFeedback,
            message: `Not quite right. You have ${remainingAttempts} attempt(s) left. Try again or choose a different question type!`
          } : prevFeedback);
          return newAttempt;
        });

        // Show refresh button after incorrect answer
        setShowRefreshButton(true);

        // Don't auto-clear - keep question and feedback visible until user takes action
        // User must click Refresh or select a new question type to proceed
        setQuestionTypesLocked(false); // Unlock question types for retry
      }

      // Handle correct answers or max attempts reached
      if (response.isCorrect || response.nextAction === 'continue' || response.nextAction === 'skip' || response.nextAction === 'complete') {
        if (response.isCorrect) {
          // Show success message and option to continue
          setTimeout(() => {
            // Auto-redirect to next level or show completion screen
            if (response.nextAction === 'complete') {
              setError('🎉 Congratulations! You\'ve completed this review session!');
            } else {
              setError('✅ Correct! Moving to the next level...');
            }
          }, 2000);
        } else if ((response.nextAction === 'continue' || response.nextAction === 'skip') && !hasCorrectAnswer) {
          // Max attempts reached without any correct answer - show choice modal
          setTimeout(() => {
            setShowMaxAttemptsChoice(true);
          }, 1000);

          // Don't proceed further - user will choose what to do next
          return;
        }

        // Reset for next atom only if moving forward
        setCurrentAttempt(1);
        setAttemptedQuestionTypes(new Set());
      }

      console.log('Level 1 response submitted:', response);
    } catch (err) {
      console.error('Failed to submit answer:', err);
      const errorMessage = formatErrorMessage(err);
      setError(errorMessage);
      
      // Auto-clear error after timeout
      setTimeout(() => setError(null), AUTO_CLEAR_TIMEOUT);
    } finally {
      setIsLoading(false);
    }
  };

  const handleFlashcardAnswer = async (remembered: boolean) => {
    if (hasAnswered || !sessionId || !currentAtom || currentAttempt > maxAttempts) return;

    try {
      setIsLoading(true);
      setError(null); // Clear any previous errors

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

      // Track if user got a correct answer (needed for Level 2 access)
      if (response.isCorrect) {
        setHasCorrectAnswer(true);
        // Clear remaining attempts tracking when answer is correct
        setRemainingAttempts(null);
        setCurrentAtomForChoice(null);
      } else if (response.remainingAttempts) {
        // For incorrect answers with remaining attempts, track them for potential exit choice
        setRemainingAttempts(response.remainingAttempts);
        setCurrentAtomForChoice(currentAtom.atomId);
      }

      // Handle the response based on correctness
      if (!response.isCorrect && response.nextAction === 'retry') {
        console.log(`Flashcard not remembered - attempt ${currentAttempt}/${maxAttempts}. User will choose question type for retry`);

        // Check if this was the last attempt
        if (currentAttempt >= maxAttempts) {
          // Max attempts reached - lock everything and show choice modal
          setQuestionTypesLocked(true);
          setShowRefreshButton(false);
          setFeedback(prevFeedback => prevFeedback ? {
            ...prevFeedback,
            message: `Maximum attempts reached. You've used all ${maxAttempts} attempts without getting a correct answer.`
          } : prevFeedback);

          setTimeout(() => {
            setShowMaxAttemptsChoice(true);
          }, 1000);
          return;
        }

        setCurrentAttempt(prev => {
          const newAttempt = prev + 1;
          // Update feedback message with correct remaining attempts
          const remainingAttempts = maxAttempts - newAttempt;
          setFeedback(prevFeedback => prevFeedback ? {
            ...prevFeedback,
            message: `Not quite right. You have ${remainingAttempts} attempt(s) left. Try again or choose a different question type!`
          } : prevFeedback);
          return newAttempt;
        });

        // Show refresh button after incorrect answer
        setShowRefreshButton(true);

        // Don't auto-clear - keep question and feedback visible until user takes action
        // User must click Refresh or select a new question type to proceed
        setQuestionTypesLocked(false); // Unlock question types for retry
      } else if (response.isCorrect) {
        setTimeout(() => {
          const successMessage = formatFlashcardMessage(true, currentAttempt, maxAttempts);
          setError(successMessage);
        }, 1000);
      }

      console.log('Flashcard response submitted:', response);
    } catch (err) {
      console.error('Failed to submit flashcard answer:', err);
      const errorMessage = formatErrorMessage(err);
      setError(errorMessage);
      
      // Auto-clear error after timeout
      setTimeout(() => setError(null), AUTO_CLEAR_TIMEOUT);
    } finally {
      setIsLoading(false);
    }
  };

  const handleNextLevel = () => {
    // Navigate to Level 2 with session and atom context
    router.push(`/review/session/level2?sessionId=${sessionId}&atomId=${currentAtom?.atomId}`);
  };

  const handleContinueChoice = async (choice: 'continue_later' | 'schedule_review', scheduledDate?: Date) => {
    if (!sessionId || !currentAtomForChoice) return;

    try {
      setIsLoading(true);
      setError(null);

      const request: Level1ContinueChoiceRequest = {
        sessionId,
        atomId: currentAtomForChoice,
        choice,
        scheduledDate: scheduledDate?.toISOString()
      };

      const response = await level1ApiService.submitContinueChoice(sessionId, request);

      if (response.success) {
        if (choice === 'continue_later') {
          // Save remaining attempts for next time user accesses review system
          setShowContinueChoice(false);
          setRemainingAttempts(null);
          setCurrentAtomForChoice(null);
          setError(`💾 Remaining ${response.remainingAttempts} attempt(s) saved for next review session. Exiting...`);

          // Exit to review page after a short delay
          setTimeout(() => {
            router.push('/review');
          }, 2000);
        } else {
          // Scheduled for later - exit session
          setShowContinueChoice(false);
          setRemainingAttempts(null);
          setCurrentAtomForChoice(null);
          setError(`📅 Scheduled for review at ${new Date(response.nextReviewDate!).toLocaleString()}. Exiting...`);

          // Exit to review page after a short delay
          setTimeout(() => {
            router.push('/review');
          }, 2000);
        }
      } else {
        setError(response.message || 'Failed to process choice');
      }
    } catch (err) {
      console.error('Failed to submit continue choice:', err);
      setError('Failed to process your choice. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleRequestHint = () => {
    setShowHint(true);
  };

  const handleMaxAttemptsChoice = (choice: 'continue' | 'back_to_review') => {
    setShowMaxAttemptsChoice(false);

    if (choice === 'continue') {
      // Continue to next atom (if available) or complete session
      // For now, just show a message and go back to review
      setError('Moving to next atom...');
      setTimeout(() => {
        router.push('/review');
      }, 1500);
    } else {
      // Go back to atom due review page
      router.push('/review/atomDueReview');
    }
  };

  // Render question content based on type
  const renderQuestionContent = () => {
    if (!currentQuestion) return null;

    console.log('🎨 Frontend: Rendering question content for type:', currentQuestion.questionType);
    console.log('📝 Frontend: Current question object:', currentQuestion);

    switch (currentQuestion.questionType) {
      case 'multiple_choice':
        return (
          <div className="space-y-3">
            <div className="bg-blue-100 border border-blue-300 rounded p-2 text-xs text-blue-800 font-bold">
              🔵 RENDERING: MULTIPLE CHOICE
            </div>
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
            <div className="bg-green-100 border border-green-300 rounded p-2 text-xs text-green-800 font-bold">
              🟢 RENDERING: TRUE/FALSE
            </div>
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
            <div className="bg-yellow-100 border border-yellow-300 rounded p-2 text-xs text-yellow-800 font-bold">
              🟡 RENDERING: FILL IN BLANK
            </div>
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
            <div className="bg-purple-100 border border-purple-300 rounded p-2 text-xs text-purple-800 font-bold">
              🟣 RENDERING: FLASHCARD
            </div>
            <div className="bg-white rounded-xl shadow-lg border-2 border-[var(--border)] p-8 min-h-[200px] flex items-center justify-center">
              {!showFlashcardBack ? (
                <div className="text-center">
                  <h3 className="text-xl font-semibold text-[var(--foreground)] mb-4">
                    {currentQuestion.front || currentQuestion.question}
                  </h3>
                  <button
                    onClick={() => setShowFlashcardBack(true)}
                    className="flex items-center space-x-2 mx-auto text-amber-500 hover:text-amber-600 transition-colors font-medium px-4 py-2 rounded-lg border-2 border-amber-200 hover:border-amber-300 hover:bg-amber-50"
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
                      disabled={hasAnswered || currentAttempt > maxAttempts}
                      className="px-6 py-3 bg-red-500 text-white rounded-xl hover:bg-red-600 transition-colors disabled:opacity-50 shadow-sm"
                    >
                      Didn&apos;t Remember
                    </button>
                    <button
                      onClick={() => handleFlashcardAnswer(true)}
                      disabled={hasAnswered || currentAttempt > maxAttempts}
                      className="px-6 py-3 bg-emerald-500 text-white rounded-xl hover:bg-emerald-600 transition-colors disabled:opacity-50 shadow-sm"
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
            <div className="bg-orange-100 border border-orange-300 rounded p-2 text-xs text-orange-800 font-bold">
              🟠 RENDERING: MATCHING
            </div>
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
      {/* Error Notification */}
      {error && (
        <div className="fixed top-20 left-1/2 transform -translate-x-1/2 z-50 max-w-md w-full mx-4">
          <div className={`p-4 rounded-lg shadow-lg border-l-4 animate-slide-down ${getNotificationStyle(error)}`}>
            <div className="flex items-center justify-between">
              <p className="text-sm font-medium">{error}</p>
              <button
                onClick={() => setError(null)}
                className="ml-3 text-gray-400 hover:text-gray-600 transition-colors"
              >
                ×
              </button>
            </div>
          </div>
        </div>
      )}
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
            // No question type selected - show welcome message or notification
            <div className="flex-1 flex items-center justify-center p-8">
              <div className="text-center max-w-md">
                {/* Show welcome message */}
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
            <div className="flex-1 flex items-center justify-center p-4 relative">
              <div className="w-full max-w-4xl max-h-full overflow-hidden">
                <div className="bg-yellow-50 rounded-2xl shadow-xl border border-yellow-200 p-6 relative max-h-full overflow-hidden">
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

                    {/* DEBUG: Show current question type prominently */}
                    <div className="bg-red-100 border-2 border-red-300 rounded-lg p-2 text-xs">
                      <div className="font-bold text-red-800">DEBUG INFO:</div>
                      <div className="text-red-700">Selected: {selectedQuestionType}</div>
                      <div className="text-red-700">Current: {currentQuestion?.questionType}</div>
                      <div className="text-red-700">Rendering: {currentQuestion?.questionType}</div>
                      <div className="text-red-700">Locked: {questionTypesLocked ? 'YES' : 'NO'}</div>
                      <div className="text-red-700">Loading: {isLoading ? 'YES' : 'NO'}</div>
                    </div>
                    {/* Refresh Button - appears when user answers incorrectly */}
                    {showRefreshButton && (
                      <button
                        onClick={() => selectedQuestionType && handleQuestionTypeSelect(selectedQuestionType)}
                        disabled={isLoading}
                        className="px-4 py-2 bg-orange-500 text-white rounded-lg text-sm font-medium disabled:opacity-50 disabled:cursor-not-allowed shadow-md hover:bg-orange-600 transition-colors"
                      >
                        Refresh
                      </button>
                    )}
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

                  {/* Feedback Section - Always show feedback when available to preserve user's answer context */}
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
                          className="flex items-center space-x-2 px-3 py-2 text-orange-600 hover:text-orange-700 transition-colors border border-orange-300 rounded-lg hover:bg-orange-50 text-sm font-medium"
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
                          className="bg-indigo-500 text-white px-6 py-3 rounded-xl hover:bg-indigo-600 transition-all duration-200 font-semibold disabled:opacity-50 shadow-sm"
                        >
                          {isLoading ? 'Submitting...' : 'Submit Answer'}
                        </button>
                      )}

                      {hasAnswered && hasCorrectAnswer && (
                        <button
                          onClick={handleNextLevel}
                          className="bg-gradient-to-r from-purple-500 to-violet-500 text-white px-6 py-3 rounded-xl hover:from-purple-600 hover:to-violet-600 transition-all duration-200 font-semibold flex items-center space-x-2 shadow-sm"
                        >
                          <span>Continue to Level 2</span>
                          <ChevronRight className="w-4 h-4" />
                        </button>
                      )}
                      {hasAnswered && !hasCorrectAnswer && currentAttempt > maxAttempts && (
                        <button
                          onClick={() => router.push('/review')}
                          className="bg-gray-500 text-white px-6 py-3 rounded-xl hover:bg-gray-600 transition-all duration-200 font-semibold flex items-center space-x-2 shadow-sm"
                        >
                          <span>Back to Review</span>
                          <ArrowLeft className="w-4 h-4" />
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
            {currentAttempt > maxAttempts ? (
              <p className="text-xs text-red-600 font-medium">Maximum attempts reached. Please choose an option below.</p>
            ) : currentAttempt > 1 ? (
              <p className="text-xs text-orange-600 font-medium">Choose a question type to retry, or use Refresh for the same type</p>
            ) : (
              <p className="text-xs text-[var(--muted)]">Choose your preferred learning format</p>
            )}
          </div>

          {/* Question Type Cards */}
          <div className="p-3 space-y-2 overflow-y-auto h-full pb-3">
            {questionTypeOptions.map((option) => {
              const IconComponent = getIconComponent(option.icon);
              const isSelected = selectedQuestionType === option.id;
              const isLocked = questionTypesLocked && !isSelected;
              return (
                <button
                  key={option.id}
                  onClick={() => {
                    console.log('🔘 Frontend: Button clicked for question type:', option.id);
                    console.log('🔒 Frontend: isLocked:', isLocked);
                    console.log('🔒 Frontend: questionTypesLocked:', questionTypesLocked);
                    console.log('🔒 Frontend: isSelected:', isSelected);

                    if (!isLocked) {
                      console.log('✅ Frontend: Calling handleQuestionTypeSelect for:', option.id);
                      handleQuestionTypeSelect(option.id);
                    } else {
                      console.log('❌ Frontend: Button is locked, not calling handleQuestionTypeSelect');
                    }
                  }}
                  disabled={isLocked}
                  className={`w-full p-3 rounded-xl border-2 transition-all duration-200 text-left group ${
                    isSelected
                      ? 'border-[var(--primary)] bg-[var(--primary-light)] shadow-lg'
                      : isLocked
                      ? 'border-gray-200 bg-gray-50 cursor-not-allowed'
                      : 'border-[var(--border)] hover:border-[var(--primary)] hover:shadow-md hover:bg-[var(--accent)]'
                  } ${isLocked ? 'opacity-40' : ''}`}
                >
                  <div className="flex items-center space-x-3">
                    <div className={`w-10 h-10 rounded-lg ${isLocked ? 'bg-gray-400' : option.color} flex items-center justify-center text-white flex-shrink-0`}>
                      <IconComponent className="w-5 h-5" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <h3 className={`font-semibold text-sm mb-1 ${
                        isLocked ? 'text-gray-400' : 'text-[var(--foreground)]'
                      }`}>
                        {option.name}
                      </h3>
                      <p className={`text-xs leading-tight ${
                        isLocked ? 'text-gray-400' : 'text-[var(--muted)]'
                      }`}>
                        {option.description}
                      </p>
                    </div>
                  </div>
                </button>
              );
            })}

            {/* Attempt indicator */}
            {currentAttempt > 1 && (
              <div className={`mt-3 p-3 rounded-xl ${
                currentAttempt > maxAttempts
                  ? 'bg-gradient-to-r from-red-50 to-pink-50 border border-red-200'
                  : 'bg-gradient-to-r from-orange-50 to-amber-50 border border-orange-200'
              }`}>
                <div className="flex items-center space-x-2">
                  <div className={`w-6 h-6 rounded-full flex items-center justify-center ${
                    currentAttempt > maxAttempts ? 'bg-red-500' : 'bg-orange-500'
                  }`}>
                    <span className="text-white text-xs font-bold">{Math.min(currentAttempt, maxAttempts)}</span>
                  </div>
                  <div>
                    <p className={`font-semibold text-xs ${
                      currentAttempt > maxAttempts ? 'text-red-700' : 'text-orange-700'
                    }`}>
                      {currentAttempt > maxAttempts ? 'Max Attempts Reached' : 'Retry Attempt'}
                    </p>
                    <p className={`text-xs ${
                      currentAttempt > maxAttempts ? 'text-red-600' : 'text-orange-600'
                    }`}>
                      {currentAttempt > maxAttempts
                        ? `Used all ${maxAttempts} attempts`
                        : `Attempt ${currentAttempt} of ${maxAttempts}`
                      }
                    </p>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Continue Choice Modal */}
      {showContinueChoice && (
        <div className="fixed inset-0 bg-black bg-opacity-30 backdrop-blur-sm flex items-center justify-center z-50">
          <div className="bg-white rounded-xl shadow-2xl max-w-md w-full mx-4 p-6">
            <div className="text-center mb-6">
              <div className="w-16 h-16 bg-orange-100 rounded-full flex items-center justify-center mx-auto mb-4">
                <Brain className="w-8 h-8 text-orange-500" />
              </div>
              <h3 className="text-xl font-bold text-gray-900 mb-2">Wait! You have attempts left</h3>
              <p className="text-gray-600 mb-4">
                You have <span className="font-semibold text-orange-600">{remainingAttempts} attempt(s)</span> left for this atom.
              </p>
              <p className="text-sm text-gray-500">
                What would you like to do with your remaining attempts before leaving?
              </p>
            </div>

            <div className="space-y-3">
              <button
                onClick={() => handleContinueChoice('continue_later')}
                disabled={isLoading}
                className="w-full p-4 bg-blue-500 text-white rounded-lg hover:bg-blue-600 transition-colors disabled:opacity-50 font-medium"
              >
                Save Attempts & Exit
              </button>

              <button
                onClick={() => handleContinueChoice('schedule_review')}
                disabled={isLoading}
                className="w-full p-4 bg-gray-500 text-white rounded-lg hover:bg-gray-600 transition-colors disabled:opacity-50 font-medium"
              >
                Schedule Review & Exit
              </button>
            </div>

            <p className="text-xs text-gray-500 text-center mt-4">
              <strong>Save Attempts:</strong> Keep your remaining attempts for next time you review this atom.<br/>
              <strong>Schedule Review:</strong> Schedule this atom for review in 12 hours and lose remaining attempts.
            </p>
          </div>
        </div>
      )}

      {/* Max Attempts Reached Choice Modal */}
      {showMaxAttemptsChoice && (
        <div className="fixed inset-0 bg-black bg-opacity-30 backdrop-blur-sm flex items-center justify-center z-50">
          <div className="bg-white rounded-xl shadow-2xl max-w-md w-full mx-4 p-6">
            <div className="text-center mb-6">
              <div className="w-16 h-16 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-4">
                <XCircle className="w-8 h-8 text-red-500" />
              </div>
              <h3 className="text-xl font-bold text-gray-900 mb-2">Maximum Attempts Reached</h3>
              <p className="text-gray-600 mb-4">
                You&apos;ve used all 3 attempts for this atom without getting a correct answer.
              </p>
              <p className="text-sm text-gray-500 mb-4">
                This atom has been scheduled for review in 12 hours. What would you like to do next?
              </p>
            </div>

            <div className="space-y-3">
              <button
                onClick={() => handleMaxAttemptsChoice('continue')}
                disabled={isLoading}
                className="w-full p-4 bg-blue-500 text-white rounded-lg hover:bg-blue-600 transition-colors disabled:opacity-50 font-medium"
              >
                Continue Reviewing Other Atoms
              </button>

              <button
                onClick={() => handleMaxAttemptsChoice('back_to_review')}
                disabled={isLoading}
                className="w-full p-4 bg-gray-500 text-white rounded-lg hover:bg-gray-600 transition-colors disabled:opacity-50 font-medium"
              >
                Back to Atom Due Review
              </button>
            </div>

            <p className="text-xs text-gray-500 text-center mt-4">
              <strong>Continue:</strong> Move on to review other atoms in your session.<br/>
              <strong>Back to Review:</strong> Return to the atom due review page to see all pending atoms.
            </p>
          </div>
        </div>
      )}

      {/* Custom Animations Styles */}
      <style jsx>{`
        @keyframes slide-down {
          from { opacity: 0; transform: translateY(-20px); }
          to { opacity: 1; transform: translateY(0); }
        }
        
        .animate-slide-down { 
          animation: slide-down 0.4s ease-out; 
        }
      `}</style>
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

import { API_URL } from '@/API/URIB';
import { getAuthHeaders } from '@/utils/auth';

// Level 2 API Types
export interface StartLevel2SessionRequest {
  userId: string;
  sessionType: string;
  maxAtoms: number;
  shuffleOrder: boolean;
  showHints: boolean;
}

export interface StartLevel2SessionResponse {
  sessionId: string;
  atomsToReview: AtomForLevel2Review[];
  totalAtoms: number;
  estimatedTimeMinutes: number;
  currentAtomId: string;
  currentQuestion: Level2QuestionResponse | null;
  message: string;
  progress: Level2SessionProgress;
  settings: Level2SessionSettings;
}

export interface AtomForLevel2Review {
  atomId: string;
  title: string;
  content: string;
  level2Status: string;
  level2AttemptCount: number;
  level2CorrectCount: number;
  lastLevel2Date?: string;
  currentLevel: number;
  maxLevel: number;
  keyConcepts: string[];
}

export interface Level2SessionProgress {
  currentAtomIndex: number;
  totalAtoms: number;
  completedAtoms: number;
  correctAnswers: number;
  partialAnswers: number;
  incorrectAnswers: number;
  totalAnswers: number;
  atomsUnlockedForLevel3: number;
}

export interface Level2SessionSettings {
  showHints: boolean;
  maxCharacters: number;
  minWords: number;
  useAIEvaluation: boolean;
}

export interface SubmitLevel2ResponseRequest {
  sessionId: string;
  atomId: string;
  questionId: string;
  userAnswer: string;
  responseTimeMs: number;
  requestedHint: boolean;
  notes?: string;
}

export interface SubmitLevel2ResponseResponse {
  isCorrect: boolean;
  feedback: string;
  score: number;
  correctAnswer: string;
  explanation: string;
  semanticSimilarity: number;
  conceptCoverage: number;
  identifiedConcepts: string[];
  missingConcepts: string[];
  detailedFeedback: string;
  evaluationLevel: string;
  nextAction: string;
  hasNextQuestion: boolean;
  shouldUnlockLevel3: boolean;
  performance: Level2PerformanceMetrics;
}

export interface Level2PerformanceMetrics {
  averageScore: number;
  averageResponseTime: number;
  conceptMasteryRate: number;
  improvementTrend: string;
}

export interface NextLevel2QuestionRequest {
  sessionId: string;
  currentAtomId: string;
  skipCurrent: boolean;
}

export interface Level2QuestionResponse {
  atomId: string;
  questionId: string;
  noteParagraph: string;
  keyConcepts: string[];
  instructions: string;
  maxCharacters: number;
  minWords: number;
  timeLimit?: number;
  hint?: string;
}

export interface ApiResponse<T> {
  success: boolean;
  data?: T;
  error?: string;
  message?: string;
}

// API service functions for Level 2 sessions
export const level2ApiService = {
  async startSession(userId: string): Promise<StartLevel2SessionResponse> {
    console.log('🚀 Starting Level 2 session for user:', userId);

    const sessionRequest: StartLevel2SessionRequest = {
      userId,
      sessionType: 'level2_focused',
      maxAtoms: 15,
      shuffleOrder: false,
      showHints: true
    };

    console.log('📤 Frontend: Creating Level 2 session:', sessionRequest);

    const response = await fetch(`${API_URL}/reviews/level2/sessions`, {
      method: 'POST',
      headers: {
        ...getAuthHeaders(),
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(sessionRequest)
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error('❌ Frontend: Level 2 session creation failed:', response.status, errorText);
      throw new Error(`Failed to create Level 2 session: ${response.status} - ${errorText}`);
    }

    const apiResponse: ApiResponse<StartLevel2SessionResponse> = await response.json();

    if (!apiResponse.success || !apiResponse.data) {
      throw new Error(apiResponse.error || 'Failed to create Level 2 session');
    }

    console.log('✅ Frontend: Level 2 session created successfully:', apiResponse.data);
    return apiResponse.data;
  },

  async getSession(sessionId: string): Promise<StartLevel2SessionResponse> {
    console.log('🔄 Getting Level 2 session status for unified session:', sessionId);

    // For unified sessions, we get Level 2 status from the same session
    const response = await fetch(`${API_URL}/reviews/level2/sessions/${sessionId}`, {
      method: 'GET',
      headers: {
        ...getAuthHeaders(),
        'Content-Type': 'application/json'
      }
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error('❌ Frontend: Get Level 2 session status failed:', response.status, errorText);
      throw new Error(`Failed to get Level 2 session status: ${response.status} - ${errorText}`);
    }

    const apiResponse: ApiResponse<StartLevel2SessionResponse> = await response.json();

    if (!apiResponse.success || !apiResponse.data) {
      throw new Error(apiResponse.error || 'Failed to get Level 2 session status');
    }

    console.log('✅ Frontend: Level 2 session status retrieved for unified session:', apiResponse.data);
    return apiResponse.data;
  },

  async getNextQuestion(sessionId: string, request: NextLevel2QuestionRequest): Promise<Level2QuestionResponse> {
    console.log('🔍 Frontend: Getting next Level 2 question for unified session:', request);

    // For unified sessions, we generate Level 2 questions using the same session
    // but with Level 2 specific endpoints
    const response = await fetch(`${API_URL}/reviews/level2/sessions/${sessionId}/questions/next`, {
      method: 'POST',
      headers: {
        ...getAuthHeaders(),
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(request)
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error('❌ Frontend: Level 2 question generation failed:', response.status, errorText);
      throw new Error(`Failed to get Level 2 question: ${response.status} - ${errorText}`);
    }

    const apiResponse: ApiResponse<Level2QuestionResponse> = await response.json();

    if (!apiResponse.success || !apiResponse.data) {
      throw new Error(apiResponse.error || 'Failed to get Level 2 question');
    }

    console.log('✅ Frontend: Level 2 question generated for unified session:', apiResponse.data);
    return apiResponse.data;
  },

  async submitResponse(sessionId: string, request: SubmitLevel2ResponseRequest): Promise<SubmitLevel2ResponseResponse> {
    console.log('📤 Frontend: Submitting Level 2 response:', request);

    const response = await fetch(`${API_URL}/reviews/level2/sessions/${sessionId}/responses`, {
      method: 'POST',
      headers: {
        ...getAuthHeaders(),
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(request)
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error('❌ Frontend: Level 2 response submission failed:', response.status, errorText);
      throw new Error(`Failed to submit Level 2 response: ${response.status} - ${errorText}`);
    }

    const apiResponse: ApiResponse<SubmitLevel2ResponseResponse> = await response.json();

    if (!apiResponse.success || !apiResponse.data) {
      throw new Error(apiResponse.error || 'Failed to submit Level 2 response');
    }

    console.log('✅ Frontend: Level 2 response submitted successfully:', apiResponse.data);
    return apiResponse.data;
  },

  async endSession(sessionId: string): Promise<{ success: boolean; message: string }> {
    const response = await fetch(`${API_URL}/reviews/level2/sessions/${sessionId}/end`, {
      method: 'POST',
      headers: {
        ...getAuthHeaders(),
        'Content-Type': 'application/json'
      }
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`Failed to end Level 2 session: ${response.status} - ${errorText}`);
    }

    const apiResponse: ApiResponse<{ success: boolean; message: string }> = await response.json();

    if (!apiResponse.success || !apiResponse.data) {
      throw new Error(apiResponse.error || 'Failed to end Level 2 session');
    }

    return apiResponse.data;
  }
};

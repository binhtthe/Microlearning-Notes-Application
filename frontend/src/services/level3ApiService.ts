import { API_URL } from '@/API/URIB';
import { getAuthHeaders, getCurrentUserId } from '@/utils/auth';

// Level 3 API Types
export interface StartLevel3SessionRequest {
  userId: string;
  sessionType: string;
  maxAtoms: number;
  shuffleOrder: boolean;
  showHints: boolean;
  useRAGContext: boolean;
  preferredQuestionType: string;
  disabledQuestionTypes: string[];
  difficultyLevel: string;
}

export interface StartLevel3SessionResponse {
  sessionId: string;
  atomsToReview: AtomForLevel3Review[];
  totalAtoms: number;
  estimatedTimeMinutes: number;
  currentAtomId: string;
  currentQuestion: Level3QuestionResponse | null;
  message: string;
  progress: Level3SessionProgress;
  settings: Level3SessionSettings;
}

export interface AtomForLevel3Review {
  atomId: string;
  title: string;
  content: string;
  level3Status: string;
  lastLevel3Date?: string;
  currentLevel: number;
  maxLevel: number;
  keyConcepts: string[];
  lastLevel3Score?: number;
  level3CompletionDate?: string;
  // Level 3 is single-attempt only - no attempt counting needed
}

export interface Level3SessionProgress {
  currentAtomIndex: number;
  totalAtoms: number;
  completedAtoms: number;
  totalAnswers: number;
  averageScore: number;
  highScoreCount: number;
  mediumScoreCount: number;
  lowScoreCount: number;
  atomsAchievingMastery: number;
}

export interface Level3SessionSettings {
  showHints: boolean;
  useRAGContext: boolean;
  maxCharacters: number;
  minWords: number;
  useAIEvaluation: boolean;
  preferredQuestionType: string;
  disabledQuestionTypes: string[];
}

export interface Level3QuestionData {
  questionId: string;
  atomId: string;
  questionType: string;
  scenario: string;
  task: string;
  constraints: string[];
  expectedOutput: string;
  evaluationCriteria: EvaluationCriterion[];
  difficultyLevel: string;
  estimatedTimeMinutes: number;
  hints: string[];
  usedContext?: RAGContextResult;
}

export interface EvaluationCriterion {
  criterion: string;
  description: string;
  maxPoints: number;
  weight: number;
}

export interface RAGContextResult {
  combinedContext: string;
  sources: string[];
  relevanceScore: number;
}

export interface Level3QuestionResponse {
  question: Level3QuestionData;
  atomId: string;
  atomTitle: string;
  atomContent: string;
  context: RAGContextResult;
  showHint: boolean;
  guidance: string;
  metadata: Record<string, unknown>;
  // Level 3 is single-attempt only - no attempt tracking needed
}

export interface SubmitLevel3ResponseRequest {
  sessionId: string;
  atomId: string;
  questionId: string;
  userResponse: string;
  timeSpent: number;
  // Level 3 is single-attempt only - no attempt number needed
}

export interface Level3FeedbackData {
  isCorrect: boolean;
  score: number;
  feedback: string;
  detailedFeedback: string;
  evaluationLevel: string;
  criterionScores: CriterionScore[];
  nextAction: string;
  hasAchievedMastery: boolean;
  conceptualUnderstanding: number;
  applicationSkill: number;
  practicalRelevance: number;
  confidenceScore: number;
  performance: Level3PerformanceMetrics;
  reviewIntervalDescription: string;
}

export interface CriterionScore {
  criterionName: string;
  score: number;
  maxScore: number;
  feedback: string;
}

export interface Level3PerformanceMetrics {
  overallAccuracy: number;
  averageScore: number;
  totalTimeSpent: number;
  averageTimePerQuestion: number;
  conceptualMastery: number;
  applicationSkill: number;
  practicalRelevance: number;
}

export interface GetLevel3QuestionRequest {
  sessionId: string;
  atomId: string;
  questionType?: string;
}

export interface GetLevel3QuestionResponse {
  question: Level3QuestionData;
  atomId: string;
  atomTitle: string;
  atomContent: string;
  usedContext: RAGContextResult;
  isGenerated: boolean;
  message: string;
  metadata: Record<string, unknown>;
}

export interface EndLevel3SessionRequest {
  sessionId: string;
  userId: string;
  reason: string;
  finalMetrics: Record<string, unknown>;
}

export interface EndLevel3SessionResponse {
  sessionId: string;
  finalProgress: Level3SessionProgress;
  finalMetrics: Level3PerformanceMetrics;
  sessionSummary: string;
  achievements: string[];
  areasForImprovement: string[];
  nextRecommendedSession: string;
  nextLevelReadiness: string;
  atomMasteryResults: AtomMasteryResult[];
}

export interface AtomMasteryResult {
  atomId: string;
  hasMastery: boolean;
  masteryScore: number;
  conceptualUnderstanding: number;
  applicationSkill: number;
  practicalRelevance: number;
}

export interface ApiResponse<T> {
  success: boolean;
  data: T;
  message: string;
  timestamp: string;
}

// API service functions for Level 3 sessions
export const level3ApiService = {
  async startSession(userId: string, preferences: {
    preferredQuestionType?: string,
    disabledQuestionTypes?: string[],
    difficultyLevel?: string,
    maxAtoms?: number
  } = {}): Promise<StartLevel3SessionResponse> {
    console.log('🚀 Starting Level 3 session for user:', userId);

    const sessionRequest: StartLevel3SessionRequest = {
      userId,
      sessionType: 'level3_focused',
      maxAtoms: preferences.maxAtoms || 5, // Fewer atoms for Level 3 due to complexity
      shuffleOrder: false,
      showHints: true,
      useRAGContext: true,
      preferredQuestionType: preferences.preferredQuestionType || 'scenario',
      disabledQuestionTypes: preferences.disabledQuestionTypes || [],
      difficultyLevel: preferences.difficultyLevel || 'intermediate'
    };

    console.log('📤 Frontend: Creating Level 3 session:', sessionRequest);

    const response = await fetch(`${API_URL}/reviews/level3/sessions`, {
      method: 'POST',
      headers: {
        ...getAuthHeaders(),
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(sessionRequest)
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error('❌ Frontend: Level 3 session creation failed:', response.status, errorText);
      throw new Error(`Failed to create Level 3 session: ${response.status} - ${errorText}`);
    }

    const apiResponse: ApiResponse<StartLevel3SessionResponse> = await response.json();
    console.log('✅ Frontend: Received Level 3 session creation response:', apiResponse);

    if (!apiResponse.success) {
      throw new Error(apiResponse.message || 'Failed to create Level 3 session');
    }

    return apiResponse.data;
  },

  async getSession(sessionId: string): Promise<StartLevel3SessionResponse> {
    console.log('🔄 Getting Level 3 session:', sessionId);

    const response = await fetch(`${API_URL}/reviews/level3/sessions/${sessionId}`, {
      method: 'GET',
      headers: getAuthHeaders()
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error('❌ Frontend: Failed to get Level 3 session:', response.status, errorText);
      throw new Error(`Failed to get Level 3 session: ${response.status} - ${errorText}`);
    }

    const apiResponse: ApiResponse<StartLevel3SessionResponse> = await response.json();
    console.log('✅ Frontend: Received Level 3 session data:', apiResponse);

    if (!apiResponse.success) {
      throw new Error(apiResponse.message || 'Failed to get Level 3 session');
    }

    return apiResponse.data;
  },

  async getQuestion(sessionId: string, atomId: string, questionType?: string): Promise<GetLevel3QuestionResponse> {
    console.log('📝 Getting Level 3 question for atom:', atomId);

    const requestData = {
      atomId,
      questionType,
      userId: getCurrentUserId() // Include userId in request body as fallback
    };

    // Use session-based URL pattern like Level 1 and Level 2
    const response = await fetch(`${API_URL}/reviews/level3/sessions/${sessionId}/questions`, {
      method: 'POST',
      headers: {
        ...getAuthHeaders(),
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(requestData)
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error('❌ Frontend: Failed to get Level 3 question:', response.status, errorText);
      throw new Error(`Failed to get Level 3 question: ${response.status} - ${errorText}`);
    }

    const apiResponse: ApiResponse<GetLevel3QuestionResponse> = await response.json();
    console.log('✅ Frontend: Received Level 3 question:', apiResponse);

    if (!apiResponse.success) {
      throw new Error(apiResponse.message || 'Failed to get Level 3 question');
    }

    return apiResponse.data;
  },

  async submitResponse(request: SubmitLevel3ResponseRequest): Promise<Level3FeedbackData> {
    console.log('📤 Submitting Level 3 response:', request);

    const response = await fetch(`${API_URL}/reviews/level3/responses`, {
      method: 'POST',
      headers: {
        ...getAuthHeaders(),
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(request)
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error('❌ Frontend: Failed to submit Level 3 response:', response.status, errorText);
      throw new Error(`Failed to submit Level 3 response: ${response.status} - ${errorText}`);
    }

    const apiResponse: ApiResponse<Level3FeedbackData> = await response.json();
    console.log('✅ Frontend: Received Level 3 feedback:', apiResponse);

    if (!apiResponse.success) {
      throw new Error(apiResponse.message || 'Failed to submit Level 3 response');
    }

    return apiResponse.data;
  },

  async endSession(sessionId: string, userId: string, reason: string = 'completed'): Promise<EndLevel3SessionResponse> {
    console.log('🏁 Ending Level 3 session:', sessionId);

    const requestData: EndLevel3SessionRequest = {
      sessionId,
      userId,
      reason,
      finalMetrics: {}
    };

    const response = await fetch(`${API_URL}/reviews/level3/sessions/${sessionId}/end`, {
      method: 'POST',
      headers: {
        ...getAuthHeaders(),
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(requestData)
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error('❌ Frontend: Failed to end Level 3 session:', response.status, errorText);
      throw new Error(`Failed to end Level 3 session: ${response.status} - ${errorText}`);
    }

    const apiResponse: ApiResponse<EndLevel3SessionResponse> = await response.json();
    console.log('✅ Frontend: Level 3 session ended:', apiResponse);

    if (!apiResponse.success) {
      throw new Error(apiResponse.message || 'Failed to end Level 3 session');
    }

    return apiResponse.data;
  }
};

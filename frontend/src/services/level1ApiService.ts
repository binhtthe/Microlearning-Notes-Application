import { API_URL } from '@/API/URIB';
import { getAuthHeaders } from '@/utils/auth';
import {
  StartLevel1ReviewSessionRequest,
  StartLevel1ReviewSessionResponse,
  SubmitLevel1ResponseRequest,
  SubmitLevel1ResponseResponse,
  Level1ContinueChoiceRequest,
  Level1ContinueChoiceResponse,
  Level1QuestionResponse,
  EndLevel1SessionResponse,
  ApiResponse
} from '@/types/level1Session';

// API service functions for Level 1 sessions
export const level1ApiService = {
  async startSession(userId: string, preferences: { 
    preferredQuestionTypes?: string[], 
    disabledQuestionTypes?: string[], 
    questionType?: string 
  } = {}): Promise<StartLevel1ReviewSessionResponse> {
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

  async generateQuestion(
    sessionId: string, 
    atomId: string, 
    questionType?: string, 
    preferences: { 
      preferredQuestionTypes?: string[], 
      disabledQuestionTypes?: string[] 
    } = {}
  ): Promise<Level1QuestionResponse> {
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

  async skipAtom(sessionId: string, atomId: string): Promise<SubmitLevel1ResponseResponse> {
    const requestBody: SubmitLevel1ResponseRequest = {
      sessionId,
      atomId,
      questionType: 'skip',
      userAnswer: 'SKIP_ATOM',
      isCorrect: false,
      responseTimeMs: 0,
      gaveUp: true,
      skipAtom: true
    };

    console.log('⏭️ Frontend: Skipping atom:', requestBody);

    const response = await fetch(`${API_URL}/reviews/level1/sessions/${sessionId}/responses`, {
      method: 'POST',
      headers: {
        ...getAuthHeaders(),
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(requestBody)
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error('❌ Frontend: Skip atom failed:', response.status, errorText);
      throw new Error(`Failed to skip atom: ${response.status} - ${errorText}`);
    }

    const apiResponse: ApiResponse<SubmitLevel1ResponseResponse> = await response.json();

    if (!apiResponse.success || !apiResponse.data) {
      throw new Error(apiResponse.error || 'Failed to skip atom');
    }

    console.log('✅ Frontend: Atom skipped successfully:', apiResponse.data);
    return apiResponse.data;
  },

  async endSession(sessionId: string): Promise<EndLevel1SessionResponse> {
    const response = await fetch(`${API_URL}/reviews/level1/sessions/${sessionId}/end`, {
      method: 'POST',
      headers: {
        ...getAuthHeaders(),
        'Content-Type': 'application/json'
      }
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`Failed to end Level 1 session: ${response.status} - ${errorText}`);
    }

    const apiResponse: ApiResponse<EndLevel1SessionResponse> = await response.json();

    if (!apiResponse.success || !apiResponse.data) {
      throw new Error(apiResponse.error || 'Failed to end Level 1 session');
    }

    return apiResponse.data;
  }
};

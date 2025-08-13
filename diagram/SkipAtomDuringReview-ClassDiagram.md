# Class Diagram for Skip Atom During Review Use Case

## Mermaid Class Diagram

```mermaid
classDiagram
    %% Handler Classes - Skip functionality is handled through existing handlers
    class SubmitUnifiedAnswerHandler {
        -IUnifiedReviewOrchestrationService _unifiedReviewService
        -HttpClient _httpClient
        +SubmitUnifiedAnswerHandler(IUnifiedReviewOrchestrationService, HttpClient)
        +HandleAsync(APIGatewayHttpApiV2ProxyRequest, ILambdaContext) Task~APIGatewayHttpApiV2ProxyResponse~
        -ParseSubmitAnswerRequest(string, string, ILambdaContext) SubmitUnifiedAnswerRequest
        -CreateErrorResponse(int, string, ILambdaContext) APIGatewayHttpApiV2ProxyResponse
    }

    class GetUnifiedSessionHandler {
        -IUnifiedReviewOrchestrationService _unifiedReviewService
        +GetUnifiedSessionHandler(IUnifiedReviewOrchestrationService)
        +HandleAsync(APIGatewayHttpApiV2ProxyRequest, ILambdaContext) Task~APIGatewayHttpApiV2ProxyResponse~
        -ExtractUserIdFromQueryParameters(APIGatewayHttpApiV2ProxyRequest, ILambdaContext) string
        -CreateErrorResponse(int, string, ILambdaContext) APIGatewayHttpApiV2ProxyResponse
    }

    %% Service Interface - Methods used for skip functionality
    class IUnifiedReviewOrchestrationService {
        <<interface>>
        +SubmitUnifiedAnswerAsync(SubmitUnifiedAnswerRequest, ILambdaContext) Task~UnifiedSessionResponse~
        +GetUnifiedSessionStateAsync(string, ILambdaContext) Task~UnifiedSessionResponse~
        +DetermineProgressionActionAsync(UnifiedAtomProgress, UnifiedEvaluationResult, ILambdaContext) Task~string~
    }

    %% Request Models - Used for skip functionality
    class SubmitUnifiedAnswerRequest {
        +string UserId
        +string SessionId
        +string AtomId
        +int Level
        +string UserAnswer
        +int ResponseTimeMs
        +Dictionary~string,object~ AdditionalData
    }

    class SubmitAnswerRequestBody {
        +string UserId
        +string AtomId
        +int Level
        +string UserAnswer
        +int ResponseTimeMs
        +string QuestionId
        +string QuestionType
        +int AttemptNumber
    }

    %% Response Models - Contains skip-related NextAction
    class UnifiedSessionResponse {
        +string SessionId
        +string Status
        +string NextAction
        +bool IsSessionComplete
        +string SessionType
        +string NoteId
        +UnifiedQuestionData CurrentQuestion
        +UnifiedSessionProgress Progress
    }

    class UnifiedSessionProgress {
        +int TotalAtoms
        +int CompletedAtoms
        +int SkippedAtoms
        +int CurrentAtomIndex
        +double CompletionPercentage
        +List~string~ RemainingAtomIds
    }

    class UnifiedQuestionData {
        +string QuestionId
        +string AtomId
        +int Level
        +string QuestionText
        +string QuestionType
        +List~string~ Options
        +string CorrectAnswer
    }

    %% Progression and Evaluation Models
    class UnifiedAtomProgress {
        +string AtomId
        +string UserId
        +int CurrentLevel
        +int AttemptsAtCurrentLevel
        +bool IsCompleted
        +bool IsSkipped
        +DateTime LastAttemptTime
        +string ProgressionStatus
    }

    class UnifiedEvaluationResult {
        +bool IsCorrect
        +double ConfidenceScore
        +string Feedback
        +string NextAction
        +int RecommendedLevel
        +bool ShouldSkip
    }

    %% API Response Wrapper
    class ApiResponse~T~ {
        +bool Success
        +T Data
        +string Message
        +DateTime Timestamp
    }

    %% AWS Lambda Types
    class APIGatewayHttpApiV2ProxyRequest {
        +Dictionary~string,string~ PathParameters
        +Dictionary~string,string~ QueryStringParameters
        +string Body
        +string RawPath
    }

    class APIGatewayHttpApiV2ProxyResponse {
        +int StatusCode
        +string Body
        +Dictionary~string,string~ Headers
    }

    class ILambdaContext {
        <<interface>>
        +ILambdaLogger Logger
    }

    %% Relationships
    SubmitUnifiedAnswerHandler --> IUnifiedReviewOrchestrationService : dependency
    GetUnifiedSessionHandler --> IUnifiedReviewOrchestrationService : dependency
    SubmitUnifiedAnswerHandler --> SubmitUnifiedAnswerRequest : dependency
    SubmitUnifiedAnswerHandler --> UnifiedSessionResponse : dependency
    GetUnifiedSessionHandler --> UnifiedSessionResponse : dependency

    IUnifiedReviewOrchestrationService --> UnifiedSessionResponse : dependency
    IUnifiedReviewOrchestrationService --> UnifiedAtomProgress : dependency
    IUnifiedReviewOrchestrationService --> UnifiedEvaluationResult : dependency

    UnifiedSessionResponse --> UnifiedSessionProgress : composition
    UnifiedSessionResponse --> UnifiedQuestionData : composition
    UnifiedSessionProgress --> UnifiedAtomProgress : aggregation
    UnifiedEvaluationResult --> UnifiedAtomProgress : dependency

    SubmitUnifiedAnswerHandler ..> SubmitAnswerRequestBody : uses
    SubmitUnifiedAnswerHandler ..> ApiResponse : creates
    GetUnifiedSessionHandler ..> ApiResponse : creates
```

## Relationship Explanations

### 1. **Dependency Relationships** (solid arrows `-->`)
- **Handlers → Service**: Both handlers depend on the unified review orchestration service
- **Handlers → Request/Response Models**: Handlers depend on models for processing skip functionality
- **Service → Models**: Service interface depends on progression and evaluation models

### 2. **Composition Relationships** (diamond arrows)
- **UnifiedSessionResponse → UnifiedSessionProgress**: Session response contains progress information including skip counts
- **UnifiedSessionResponse → UnifiedQuestionData**: Session response contains current question data

### 3. **Usage Relationships** (dashed arrows `..>`)
- **Handlers → Models**: Handlers create and use various model objects for skip processing

## Key Classes and Their Roles in Skip Functionality

### **Handler Classes:**
1. **SubmitUnifiedAnswerHandler**: Processes answer submissions that can result in skip actions
2. **GetUnifiedSessionHandler**: Retrieves session state including skip status and next actions

### **Service Interface:**
3. **IUnifiedReviewOrchestrationService**: Core service with methods for skip functionality:
   - `SubmitUnifiedAnswerAsync()` - Can result in skip decisions based on evaluation
   - `GetUnifiedSessionStateAsync()` - Returns session state with skip information
   - `DetermineProgressionActionAsync()` - Determines if atom should be skipped

### **Request/Response Models:**
4. **SubmitUnifiedAnswerRequest**: Contains answer data that may trigger skip logic
5. **UnifiedSessionResponse**: Contains `NextAction` field indicating skip decisions
6. **UnifiedSessionProgress**: Tracks `SkippedAtoms` count and remaining atoms

### **Skip-Related Models:**
7. **UnifiedAtomProgress**: Contains `IsSkipped` flag and progression status
8. **UnifiedEvaluationResult**: Contains `ShouldSkip` flag and `NextAction` recommendations

## Skip Functionality Implementation

### **Skip Triggers:**
1. **User-Initiated Skip**: User chooses to skip current atom (via frontend action)
2. **System-Determined Skip**: Evaluation service determines atom should be skipped based on:
   - Multiple failed attempts at current level
   - Atom difficulty vs user performance
   - Time constraints or session limits

### **Skip Processing Flow:**
1. **Skip Request**: Submitted through existing answer submission endpoint with skip indicator
2. **Evaluation**: Service evaluates whether skip is appropriate
3. **Progression Update**: Atom marked as skipped in progression tracking
4. **Session Update**: Session progress updated with skip count
5. **Next Action**: Response indicates next atom to review or session completion

### **Skip Data Tracking:**
- **Session Level**: `UnifiedSessionProgress.SkippedAtoms` tracks total skips in session
- **Atom Level**: `UnifiedAtomProgress.IsSkipped` marks individual atoms as skipped
- **Response Level**: `NextAction` field guides frontend on next steps after skip

### **Skip Impact on Session:**
- **Progress Calculation**: Skipped atoms count toward completion percentage
- **Remaining Atoms**: Skip removes atom from current session queue
- **Session Completion**: Session can complete with skipped atoms
- **Future Review**: Skipped atoms may appear in future review sessions with adjusted priority

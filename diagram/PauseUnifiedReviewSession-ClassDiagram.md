# Class Diagram for Pause Unified Review Session Use Case

## Mermaid Class Diagram

```mermaid
classDiagram
    %% Main Function Handler - Contains pause endpoint
    class Function {
        -IUnifiedReviewOrchestrationService _unifiedReviewOrchestrationService
        +Function()
        +FunctionHandler(APIGatewayHttpApiV2ProxyRequest, ILambdaContext) Task~APIGatewayHttpApiV2ProxyResponse~
        -HandlePauseSessionAsync(APIGatewayHttpApiV2ProxyRequest, ILambdaContext) Task~APIGatewayHttpApiV2ProxyResponse~
    }

    %% Service Interface - Pause method
    class IUnifiedReviewOrchestrationService {
        <<interface>>
        +PauseSessionAsync(string, ILambdaContext) Task~UnifiedSessionResponse~
    }

    %% Service Implementation - Pause logic
    class UnifiedReviewOrchestrationService {
        -IUnifiedSessionDataService _sessionDataService
        +PauseSessionAsync(string, ILambdaContext) Task~UnifiedSessionResponse~
    }

    %% Session Data Service - Database operations
    class IUnifiedSessionDataService {
        <<interface>>
        +LoadUnifiedSessionAsync(string, ILambdaContext) Task~UnifiedReviewSession~
        +UpdateUnifiedSessionAsync(UnifiedReviewSession, ILambdaContext) Task
    }

    %% Session Model - Updated during pause
    class UnifiedReviewSession {
        +string SessionId
        +string UserId
        +string Status
        +DateTime StartTime
        +DateTime LastActivityTime
        +int CurrentAtomIndex
        +List~UnifiedAtomProgress~ AtomProgresses
        +UnifiedSessionMetrics Metrics
        +string SessionType
        +string NoteId
    }

    %% Atom Progress Model - Current atom state
    class UnifiedAtomProgress {
        +string AtomId
        +string UserId
        +int CurrentLevel
        +int AttemptsAtCurrentLevel
        +bool IsCompleted
        +string CompletionStatus
        +UnifiedQuestionData CurrentQuestion
        +List~UnifiedAttempt~ Level3Attempts
        +DateTime LastAttemptTime
    }

    %% Response Model - Returned after pause
    class UnifiedSessionResponse {
        +string SessionId
        +string Status
        +UnifiedAtomProgress CurrentAtom
        +UnifiedQuestionData CurrentQuestion
        +UnifiedSessionMetrics Metrics
        +bool IsSessionComplete
        +string NextAction
        +List~string~ Messages
        +string SessionType
        +string NoteId
    }

    %% Session Metrics - Performance tracking
    class UnifiedSessionMetrics {
        +int TotalAtoms
        +int CompletedAtoms
        +int CorrectAnswers
        +int TotalAnswers
        +double AccuracyRate
        +TimeSpan TotalTime
        +DateTime StartTime
        +DateTime EndTime
    }

    %% Question Data - Current question state
    class UnifiedQuestionData {
        +string QuestionId
        +string AtomId
        +int Level
        +string QuestionText
        +string QuestionType
        +List~string~ Options
        +string CorrectAnswer
        +DateTime GeneratedAt
    }

    %% AWS Lambda Types
    class APIGatewayHttpApiV2ProxyRequest {
        +APIGatewayHttpApiV2ProxyRequestContext RequestContext
        +Dictionary~string,string~ PathParameters
        +string Body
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

    %% JSON Serializer - Used for response serialization
    class JsonSerializer {
        <<static>>
        +Serialize(object) string
    }

    %% Relationships
    Function --> IUnifiedReviewOrchestrationService : dependency
    Function --> APIGatewayHttpApiV2ProxyRequest : dependency
    Function --> APIGatewayHttpApiV2ProxyResponse : dependency
    Function --> ILambdaContext : dependency
    Function --> JsonSerializer : dependency

    IUnifiedReviewOrchestrationService <|-- UnifiedReviewOrchestrationService : implements
    UnifiedReviewOrchestrationService --> IUnifiedSessionDataService : dependency
    UnifiedReviewOrchestrationService --> UnifiedReviewSession : dependency
    UnifiedReviewOrchestrationService --> UnifiedSessionResponse : dependency

    IUnifiedSessionDataService --> UnifiedReviewSession : dependency

    UnifiedReviewSession --> UnifiedAtomProgress : composition
    UnifiedReviewSession --> UnifiedSessionMetrics : composition
    UnifiedSessionResponse --> UnifiedAtomProgress : composition
    UnifiedSessionResponse --> UnifiedQuestionData : composition
    UnifiedSessionResponse --> UnifiedSessionMetrics : composition
    UnifiedAtomProgress --> UnifiedQuestionData : composition

    Function ..> UnifiedSessionResponse : creates
    UnifiedReviewOrchestrationService ..> UnifiedSessionResponse : creates
```

## Relationship Explanations

### 1. **Dependency Relationships** (solid arrows `-->`)
- **Function → Services**: Main function depends on orchestration service for pause logic
- **Function → AWS Types**: Function depends on Lambda request/response types for HTTP handling
- **Service → Data Service**: Orchestration service depends on session data service for database operations
- **Services → Models**: Services depend on session and response models

### 2. **Implementation Relationships** (hollow triangle `<|--`)
- **UnifiedReviewOrchestrationService implements IUnifiedReviewOrchestrationService**: Concrete implementation of service interface

### 3. **Composition Relationships** (diamond arrows)
- **UnifiedReviewSession → UnifiedAtomProgress**: Session contains list of atom progress objects
- **UnifiedReviewSession → UnifiedSessionMetrics**: Session contains metrics object
- **UnifiedSessionResponse → Models**: Response contains current atom, question, and metrics data

### 4. **Usage Relationships** (dashed arrows `..>`)
- **Function → UnifiedSessionResponse**: Function creates response objects
- **Service → UnifiedSessionResponse**: Service creates response objects for pause operation

## Key Classes and Their Roles in Pause Functionality

### **Handler Layer:**
1. **Function**: Main Lambda function with dedicated pause endpoint handler
   - `HandlePauseSessionAsync()` - Processes pause requests from `/reviews/unified/sessions/{sessionId}/pause`
   - Extracts session ID from path parameters
   - Calls orchestration service and returns formatted response

### **Service Layer:**
2. **IUnifiedReviewOrchestrationService**: Service interface with pause method
   - `PauseSessionAsync()` - Core pause logic implementation
3. **UnifiedReviewOrchestrationService**: Concrete implementation handling pause logic
4. **IUnifiedSessionDataService**: Data access interface for session persistence
   - `LoadUnifiedSessionAsync()` - Load session from database
   - `UpdateUnifiedSessionAsync()` - Save paused session state

### **Data Models:**
5. **UnifiedReviewSession**: Core session model updated during pause
   - `Status` - Changed from "active" to "paused"
   - `LastActivityTime` - Updated to current timestamp
   - Contains current atom progress and session state
6. **UnifiedAtomProgress**: Current atom state with cleanup logic
   - `CompletionStatus` - Reset from temporary states during pause
   - `Level3Attempts` - Cleared if in temporary feedback state
7. **UnifiedSessionResponse**: Response model returned after pause
   - `Status` - Set to "paused"
   - `NextAction` - Set to "session_paused"
   - `Messages` - Contains pause confirmation message

## Pause Functionality Implementation

### **Pause Endpoint:**
- **URL Pattern**: `POST /reviews/unified/sessions/{sessionId}/pause`
- **Path Extraction**: Session ID extracted from URL path position 4
- **No Request Body**: Simple POST request with no additional parameters

### **Pause Processing:**
1. **Session Validation**: Load session from database and verify it exists
2. **Status Update**: Change session status from "active" to "paused"
3. **Timestamp Update**: Update `LastActivityTime` to current UTC time
4. **State Cleanup**: Clean up temporary Level 3 feedback states
5. **Database Persistence**: Save updated session state to database

### **State Cleanup During Pause:**
- **Level 3 Feedback Cleanup**: If atom is in "showing_level3_feedback" state:
  - Clear temporary `Level3Attempts` list
  - Reset `CompletionStatus` to "not_started"
  - Ensures clean state when session is resumed

### **Response Generation:**
- **Success Response**: HTTP 200 with session data and pause confirmation
- **Error Response**: HTTP 500 for unexpected errors (e.g., session not found)
- **CORS Headers**: Full CORS support for web client integration
- **JSON Format**: Standardized API response format with success flag and timestamp

### **Session State After Pause:**
- **Status**: "paused" (allows for resumption)
- **Current Position**: Maintained at current atom index
- **Progress**: All completed atoms remain marked as complete
- **Metrics**: Session metrics preserved for resumption
- **Question State**: Current question preserved (if any)

### **Integration Points:**
- **Resume Capability**: Paused sessions can be resumed through existing session handlers
- **Session Discovery**: Paused sessions are included in active session queries
- **Progress Tracking**: Pause/resume events can be tracked for analytics
- **User Experience**: Seamless pause/resume workflow with state preservation

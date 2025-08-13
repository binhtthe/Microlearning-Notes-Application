# Class Diagram for StartUnifiedSessionHandler Use Case

## Mermaid Class Diagram

```mermaid
classDiagram
    %% Handler Class
    class StartUnifiedSessionHandler {
        -IUnifiedReviewOrchestrationService _unifiedReviewService
        +StartUnifiedSessionHandler(IUnifiedReviewOrchestrationService)
        +HandleAsync(APIGatewayHttpApiV2ProxyRequest, ILambdaContext) Task~APIGatewayHttpApiV2ProxyResponse~
        -ParseStartSessionRequest(string, ILambdaContext) StartUnifiedSessionRequest
        -CreateSuccessResponse(UnifiedSessionResponse, string, ILambdaContext) APIGatewayHttpApiV2ProxyResponse
        -CreateErrorResponse(int, string, ILambdaContext) APIGatewayHttpApiV2ProxyResponse
    }

    %% Service Interface - Only methods used in this use case
    class IUnifiedReviewOrchestrationService {
        <<interface>>
        +StartUnifiedSessionAsync(StartUnifiedSessionRequest, ILambdaContext) Task~UnifiedSessionResponse~
        +StartNoteSpecificSessionAsync(StartUnifiedSessionRequest, ILambdaContext) Task~UnifiedSessionResponse~
        +RestartNoteSpecificSessionAsync(StartUnifiedSessionRequest, ILambdaContext) Task~UnifiedSessionResponse~
    }

    %% Request Model - Only attributes used in this use case
    class StartUnifiedSessionRequest {
        +string UserId
        +int? MaxAtoms
        +UnifiedSessionSettings? Settings
        +string? NoteId
        +string? RestartSessionId
    }

    %% Settings Model - Only attributes parsed in this use case
    class UnifiedSessionSettings {
        +bool ShowHints
        +int MaxAttemptsPerAtom
        +bool AutoProgressOnCorrect
        +bool UseAIEvaluation
        +int MinWordCount
        +int MaxCharacters
        +bool UseRAGContext
        +string PreferredDifficultyLevel
        +bool EnableDetailedFeedback
        +bool TrackResponseTime
    }

    %% Response Model - Used in success response
    class UnifiedSessionResponse {
        +string SessionId
        +string Status
        +string NextAction
        +bool IsSessionComplete
        +string SessionType
        +string NoteId
    }

    %% API Response Wrapper - Used in CreateSuccessResponse
    class ApiResponse~T~ {
        +bool Success
        +T Data
        +string Message
        +DateTime Timestamp
    }

    %% AWS Lambda Types - Used in HandleAsync
    class APIGatewayHttpApiV2ProxyRequest {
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

    %% Relationships
    StartUnifiedSessionHandler --> IUnifiedReviewOrchestrationService : dependency
    StartUnifiedSessionHandler --> APIGatewayHttpApiV2ProxyRequest : dependency
    StartUnifiedSessionHandler --> APIGatewayHttpApiV2ProxyResponse : dependency
    StartUnifiedSessionHandler --> ILambdaContext : dependency
    StartUnifiedSessionHandler --> StartUnifiedSessionRequest : dependency
    StartUnifiedSessionHandler --> UnifiedSessionResponse : dependency
    StartUnifiedSessionHandler --> ApiResponse : dependency

    IUnifiedReviewOrchestrationService --> StartUnifiedSessionRequest : dependency
    IUnifiedReviewOrchestrationService --> UnifiedSessionResponse : dependency

    StartUnifiedSessionRequest *-- UnifiedSessionSettings : composition

    StartUnifiedSessionHandler ..> StartUnifiedSessionRequest : creates
    StartUnifiedSessionHandler ..> UnifiedSessionResponse : uses
```

## Relationship Explanations

### 1. **Dependency Relationships** (solid arrows `-->`)
- `StartUnifiedSessionHandler --> IUnifiedReviewOrchestrationService`: Handler depends on the service interface for business logic
- `StartUnifiedSessionHandler --> APIGatewayHttpApiV2ProxyRequest/Response`: Handler depends on AWS Lambda types for HTTP handling
- `StartUnifiedSessionHandler --> ILambdaContext`: Handler depends on Lambda context for logging
- `IUnifiedReviewOrchestrationService --> StartUnifiedSessionRequest/UnifiedSessionResponse`: Service interface depends on request/response models

### 2. **Composition Relationships** (solid line with filled diamond `*--`)
- `StartUnifiedSessionRequest *-- UnifiedSessionSettings`: Request contains settings that are part of its structure

### 3. **Usage Relationships** (dashed arrows `..>`)
- `StartUnifiedSessionHandler ..> StartUnifiedSessionRequest`: Handler creates request objects from JSON
- `StartUnifiedSessionHandler ..> UnifiedSessionResponse`: Handler uses response objects from service

## Key Classes and Their Roles

1. **StartUnifiedSessionHandler**: Main handler class that processes HTTP requests to start unified review sessions
2. **IUnifiedReviewOrchestrationService**: Service interface with 3 methods used in this use case
3. **StartUnifiedSessionRequest**: Request model containing userId, maxAtoms, settings, noteId, and restartSessionId
4. **UnifiedSessionSettings**: Settings for review levels parsed from JSON request
5. **UnifiedSessionResponse**: Response model containing session state and basic session information
6. **ApiResponse<T>**: Generic wrapper for API responses with success status and message
7. **AWS Lambda Types**: Request/Response/Context types for Lambda function integration

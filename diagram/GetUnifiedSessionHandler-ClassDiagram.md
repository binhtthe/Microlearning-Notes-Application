# Class Diagram for GetUnifiedSessionHandler Use Case

## Mermaid Class Diagram

```mermaid
classDiagram
    %% Handler Class
    class GetUnifiedSessionHandler {
        -IUnifiedReviewOrchestrationService _unifiedReviewService
        +GetUnifiedSessionHandler(IUnifiedReviewOrchestrationService)
        +HandleAsync(APIGatewayHttpApiV2ProxyRequest, ILambdaContext) Task~APIGatewayHttpApiV2ProxyResponse~
        -HandleCheckExistingSessionAsync(string, string, ILambdaContext) Task~APIGatewayHttpApiV2ProxyResponse~
        -ExtractSessionIdFromRequest(APIGatewayHttpApiV2ProxyRequest, ILambdaContext) string
        -ExtractUserIdFromQueryParameters(APIGatewayHttpApiV2ProxyRequest, ILambdaContext) string
        -ExtractNoteIdFromQueryParameters(APIGatewayHttpApiV2ProxyRequest, ILambdaContext) string
        -CreateErrorResponse(int, string, ILambdaContext) APIGatewayHttpApiV2ProxyResponse
    }

    %% Service Interface - Only methods used in this use case
    class IUnifiedReviewOrchestrationService {
        <<interface>>
        +GetUnifiedSessionStateAsync(string, ILambdaContext) Task~UnifiedSessionResponse~
        +FindTodaysActiveSessionAsync(string, ILambdaContext) Task~UnifiedSessionResponse~
        +FindActiveNoteSpecificSessionAsync(string, string, ILambdaContext) Task~UnifiedSessionResponse~
    }

    %% Response Model - Used in service calls
    class UnifiedSessionResponse {
        +string SessionId
        +string Status
        +string NextAction
        +bool IsSessionComplete
        +string SessionType
        +string NoteId
    }

    %% API Response Wrapper - Used in CreateErrorResponse and success responses
    class ApiResponse~T~ {
        +bool Success
        +T Data
        +string Message
        +DateTime Timestamp
    }

    %% AWS Lambda Types - Used in HandleAsync
    class APIGatewayHttpApiV2ProxyRequest {
        +Dictionary~string,string~ PathParameters
        +Dictionary~string,string~ QueryStringParameters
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
    GetUnifiedSessionHandler --> IUnifiedReviewOrchestrationService : dependency
    GetUnifiedSessionHandler --> APIGatewayHttpApiV2ProxyRequest : dependency
    GetUnifiedSessionHandler --> APIGatewayHttpApiV2ProxyResponse : dependency
    GetUnifiedSessionHandler --> ILambdaContext : dependency
    GetUnifiedSessionHandler --> UnifiedSessionResponse : dependency
    GetUnifiedSessionHandler --> ApiResponse : dependency

    IUnifiedReviewOrchestrationService --> UnifiedSessionResponse : dependency

    GetUnifiedSessionHandler ..> UnifiedSessionResponse : uses
    GetUnifiedSessionHandler ..> ApiResponse : creates
```

## Relationship Explanations

### 1. **Dependency Relationships** (solid arrows `-->`)
- `GetUnifiedSessionHandler --> IUnifiedReviewOrchestrationService`: Handler depends on the service interface for business logic
- `GetUnifiedSessionHandler --> APIGatewayHttpApiV2ProxyRequest/Response`: Handler depends on AWS Lambda types for HTTP handling
- `GetUnifiedSessionHandler --> ILambdaContext`: Handler depends on Lambda context for logging
- `IUnifiedReviewOrchestrationService --> UnifiedSessionResponse`: Service interface depends on response model

### 2. **Usage Relationships** (dashed arrows `..>`)
- `GetUnifiedSessionHandler ..> UnifiedSessionResponse`: Handler uses response objects from service
- `GetUnifiedSessionHandler ..> ApiResponse`: Handler creates API response wrapper objects

## Key Classes and Their Roles

1. **GetUnifiedSessionHandler**: Main handler class that processes HTTP requests to get unified session state
2. **IUnifiedReviewOrchestrationService**: Service interface with 3 methods used in this use case:
   - `GetUnifiedSessionStateAsync()` - Get session state by session ID
   - `FindTodaysActiveSessionAsync()` - Find current active session for user
   - `FindActiveNoteSpecificSessionAsync()` - Check for existing note-specific session
3. **UnifiedSessionResponse**: Response model containing session state and basic session information
4. **ApiResponse<T>**: Generic wrapper for API responses with success status and message
5. **AWS Lambda Types**: Request/Response/Context types for Lambda function integration with specific attributes used:
   - **Request**: `PathParameters`, `QueryStringParameters`, `RawPath`
   - **Response**: `StatusCode`, `Body`, `Headers`
   - **Context**: `Logger` for logging operations

## Use Case Functionality

The handler supports three main operations:
1. **Get Session State**: Retrieve session state by session ID from path parameters
2. **Find Current Session**: Use "current" or "today" as session ID to find user's active session
3. **Check Existing Session**: Use noteId query parameter to check for existing note-specific sessions

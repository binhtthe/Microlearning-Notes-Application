# Class Diagram for SubmitUnifiedAnswerHandler Use Case

## Mermaid Class Diagram

```mermaid
classDiagram
    %% Handler Class
    class SubmitUnifiedAnswerHandler {
        -IUnifiedReviewOrchestrationService _unifiedReviewService
        -HttpClient _httpClient
        +SubmitUnifiedAnswerHandler(IUnifiedReviewOrchestrationService, HttpClient)
        +HandleAsync(APIGatewayHttpApiV2ProxyRequest, ILambdaContext) Task~APIGatewayHttpApiV2ProxyResponse~
        -ExtractSessionIdFromRequest(APIGatewayHttpApiV2ProxyRequest, ILambdaContext) string
        -ParseSubmitAnswerRequest(string, string, ILambdaContext) SubmitUnifiedAnswerRequest
        -CreateErrorResponse(int, string, ILambdaContext) APIGatewayHttpApiV2ProxyResponse
    }

    %% Service Interface - Only method used in this use case
    class IUnifiedReviewOrchestrationService {
        <<interface>>
        +SubmitUnifiedAnswerAsync(SubmitUnifiedAnswerRequest, ILambdaContext) Task~UnifiedSessionResponse~
    }

    %% Request Models - Used in request parsing and service call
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

    %% Response Model - Used in service response
    class UnifiedSessionResponse {
        +string SessionId
        +string Status
        +string NextAction
        +bool IsSessionComplete
        +string SessionType
        +string NoteId
    }

    %% API Response Wrapper - Used in success and error responses
    class ApiResponse~T~ {
        +bool Success
        +T Data
        +string Message
        +DateTime Timestamp
    }

    %% Achievement Service - Used for async achievement tracking
    class AchievementTrackingService {
        +AchievementTrackingService(AmazonDynamoDBClient, HttpClient, ILambdaLogger)
        +CheckAndCreateAchievementNotificationsAsync(string, string) Task
    }

    %% AWS Lambda Types - Used in HandleAsync
    class APIGatewayHttpApiV2ProxyRequest {
        +Dictionary~string,string~ PathParameters
        +string Body
        +string RawPath
        +APIGatewayHttpApiV2ProxyRequestContext RequestContext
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

    %% Helper Classes
    class JsonHelper {
        <<static>>
        +Serialize(object) string
        +Deserialize~T~(string) T
    }

    class HttpClient {
        <<external>>
    }

    %% Relationships
    SubmitUnifiedAnswerHandler --> IUnifiedReviewOrchestrationService : dependency
    SubmitUnifiedAnswerHandler --> HttpClient : dependency
    SubmitUnifiedAnswerHandler --> APIGatewayHttpApiV2ProxyRequest : dependency
    SubmitUnifiedAnswerHandler --> APIGatewayHttpApiV2ProxyResponse : dependency
    SubmitUnifiedAnswerHandler --> ILambdaContext : dependency
    SubmitUnifiedAnswerHandler --> SubmitUnifiedAnswerRequest : dependency
    SubmitUnifiedAnswerHandler --> UnifiedSessionResponse : dependency
    SubmitUnifiedAnswerHandler --> ApiResponse : dependency
    SubmitUnifiedAnswerHandler --> AchievementTrackingService : dependency
    SubmitUnifiedAnswerHandler --> JsonHelper : dependency

    IUnifiedReviewOrchestrationService --> UnifiedSessionResponse : dependency
    IUnifiedReviewOrchestrationService --> SubmitUnifiedAnswerRequest : dependency

    SubmitUnifiedAnswerHandler ..> SubmitUnifiedAnswerRequest : creates
    SubmitUnifiedAnswerHandler ..> SubmitAnswerRequestBody : uses
    SubmitUnifiedAnswerHandler ..> UnifiedSessionResponse : uses
    SubmitUnifiedAnswerHandler ..> ApiResponse : creates
    SubmitUnifiedAnswerHandler ..> AchievementTrackingService : creates
```

## Relationship Explanations

### 1. **Dependency Relationships** (solid arrows `-->`)
- `SubmitUnifiedAnswerHandler --> IUnifiedReviewOrchestrationService`: Handler depends on the service interface for answer submission
- `SubmitUnifiedAnswerHandler --> HttpClient`: Handler depends on HttpClient for achievement service initialization
- `SubmitUnifiedAnswerHandler --> APIGatewayHttpApiV2ProxyRequest/Response`: Handler depends on AWS Lambda types for HTTP handling
- `SubmitUnifiedAnswerHandler --> ILambdaContext`: Handler depends on Lambda context for logging
- `IUnifiedReviewOrchestrationService --> UnifiedSessionResponse/SubmitUnifiedAnswerRequest`: Service interface depends on request/response models

### 2. **Usage Relationships** (dashed arrows `..>`)
- `SubmitUnifiedAnswerHandler ..> SubmitUnifiedAnswerRequest`: Handler creates request objects from parsed JSON
- `SubmitUnifiedAnswerHandler ..> SubmitAnswerRequestBody`: Handler uses request body model for JSON deserialization
- `SubmitUnifiedAnswerHandler ..> UnifiedSessionResponse`: Handler uses response objects from service
- `SubmitUnifiedAnswerHandler ..> ApiResponse`: Handler creates API response wrapper objects
- `SubmitUnifiedAnswerHandler ..> AchievementTrackingService`: Handler creates achievement service for async tracking

## Key Classes and Their Roles

1. **SubmitUnifiedAnswerHandler**: Main handler class that processes HTTP requests to submit answers in unified review sessions
2. **IUnifiedReviewOrchestrationService**: Service interface with 1 method used in this use case:
   - `SubmitUnifiedAnswerAsync()` - Submit answer and handle progression logic (Level 1→2→3)
3. **SubmitUnifiedAnswerRequest**: Internal request model with answer data and metadata
4. **SubmitAnswerRequestBody**: JSON request body model for deserialization from HTTP request
5. **UnifiedSessionResponse**: Response model containing updated session state after answer submission
6. **AchievementTrackingService**: Service for async achievement notification checking
7. **ApiResponse<T>**: Generic wrapper for API responses with success status and message
8. **JsonHelper**: Static utility class for JSON serialization/deserialization
9. **AWS Lambda Types**: Request/Response/Context types for Lambda function integration with specific attributes used:
   - **Request**: `PathParameters`, `Body`, `RawPath`, `RequestContext` for session ID and request data extraction
   - **Response**: `StatusCode`, `Body`, `Headers` for HTTP response creation
   - **Context**: `Logger` for logging operations

## Use Case Functionality

The handler supports comprehensive answer submission with advanced features:
1. **Session ID Extraction**: Extract session ID from path parameters with fallback to raw path parsing
2. **Request Parsing**: Parse JSON request body with validation of required fields (UserId, AtomId, UserAnswer)
3. **Answer Submission**: Call service to submit answer and handle automatic progression logic
4. **Achievement Tracking**: Async achievement notification checking (fire-and-forget pattern)
5. **Advanced Error Handling**: Specific error handling for different scenarios:
   - **404**: Session not found
   - **400**: No question available, atom/level mismatch, missing fields
   - **500**: Internal server errors
6. **Response Data**: Support for additional metadata in request:
   - `ResponseTimeMs` - Time taken to answer
   - `QuestionId`, `QuestionType` - Question context
   - `AttemptNumber` - Retry tracking
7. **CORS Support**: Full CORS headers for web client integration

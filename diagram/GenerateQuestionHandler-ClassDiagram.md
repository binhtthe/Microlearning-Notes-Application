# Class Diagram for GenerateQuestionHandler Use Case

## Mermaid Class Diagram

```mermaid
classDiagram
    %% Handler Class
    class GenerateQuestionHandler {
        -IUnifiedReviewOrchestrationService _unifiedReviewService
        +GenerateQuestionHandler(IUnifiedReviewOrchestrationService)
        +HandleAsync(APIGatewayHttpApiV2ProxyRequest, ILambdaContext) Task~APIGatewayHttpApiV2ProxyResponse~
        -ExtractSessionId(APIGatewayHttpApiV2ProxyRequest, ILambdaContext) string
        -ParseRequestBody(APIGatewayHttpApiV2ProxyRequest, ILambdaContext) GenerateQuestionRequest
        -CreateErrorResponse(int, string, ILambdaContext) APIGatewayHttpApiV2ProxyResponse
    }

    %% Service Interface - Only method used in this use case
    class IUnifiedReviewOrchestrationService {
        <<interface>>
        +GenerateAndStoreQuestionAsync(string, string, int, string, string, ILambdaContext, string, bool, string) Task~UnifiedSessionResponse~
    }

    %% Request Models - Used in request parsing
    class GenerateQuestionRequest {
        +string UserId
        +string AtomId
        +int Level
        +string QuestionType
        +string Difficulty
        +string PreviousQuestion
        +bool ForceUnique
        +string VariationSeed
    }

    class GenerateQuestionRequestBody {
        +string UserId
        +string AtomId
        +int Level
        +string QuestionType
        +string Difficulty
        +string PreviousQuestion
        +bool ForceUnique
        +string VariationSeed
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

    %% AWS Lambda Types - Used in HandleAsync
    class APIGatewayHttpApiV2ProxyRequest {
        +Dictionary~string,string~ PathParameters
        +string Body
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

    %% Relationships
    GenerateQuestionHandler --> IUnifiedReviewOrchestrationService : dependency
    GenerateQuestionHandler --> APIGatewayHttpApiV2ProxyRequest : dependency
    GenerateQuestionHandler --> APIGatewayHttpApiV2ProxyResponse : dependency
    GenerateQuestionHandler --> ILambdaContext : dependency
    GenerateQuestionHandler --> GenerateQuestionRequest : dependency
    GenerateQuestionHandler --> UnifiedSessionResponse : dependency
    GenerateQuestionHandler --> ApiResponse : dependency

    IUnifiedReviewOrchestrationService --> UnifiedSessionResponse : dependency

    GenerateQuestionHandler ..> GenerateQuestionRequest : creates
    GenerateQuestionHandler ..> GenerateQuestionRequestBody : uses
    GenerateQuestionHandler ..> UnifiedSessionResponse : uses
    GenerateQuestionHandler ..> ApiResponse : creates
```

## Relationship Explanations

### 1. **Dependency Relationships** (solid arrows `-->`)
- `GenerateQuestionHandler --> IUnifiedReviewOrchestrationService`: Handler depends on the service interface for question generation
- `GenerateQuestionHandler --> APIGatewayHttpApiV2ProxyRequest/Response`: Handler depends on AWS Lambda types for HTTP handling
- `GenerateQuestionHandler --> ILambdaContext`: Handler depends on Lambda context for logging
- `IUnifiedReviewOrchestrationService --> UnifiedSessionResponse`: Service interface depends on response model

### 2. **Usage Relationships** (dashed arrows `..>`)
- `GenerateQuestionHandler ..> GenerateQuestionRequest`: Handler creates request objects from parsed JSON
- `GenerateQuestionHandler ..> GenerateQuestionRequestBody`: Handler uses request body model for JSON deserialization
- `GenerateQuestionHandler ..> UnifiedSessionResponse`: Handler uses response objects from service
- `GenerateQuestionHandler ..> ApiResponse`: Handler creates API response wrapper objects

## Key Classes and Their Roles

1. **GenerateQuestionHandler**: Main handler class that processes HTTP requests to generate questions in unified review sessions
2. **IUnifiedReviewOrchestrationService**: Service interface with 1 method used in this use case:
   - `GenerateAndStoreQuestionAsync()` - Generate question and update session state with uniqueness support
3. **GenerateQuestionRequest**: Internal request model with all parameters for question generation
4. **GenerateQuestionRequestBody**: JSON request body model for deserialization from HTTP request
5. **UnifiedSessionResponse**: Response model containing updated session state after question generation
6. **ApiResponse<T>**: Generic wrapper for API responses with success status and message
7. **AWS Lambda Types**: Request/Response/Context types for Lambda function integration with specific attributes used:
   - **Request**: `PathParameters`, `Body`, `RequestContext` for session ID and request data extraction
   - **Response**: `StatusCode`, `Body`, `Headers` for HTTP response creation
   - **Context**: `Logger` for logging operations

## Use Case Functionality

The handler supports question generation with advanced features:
1. **Session ID Extraction**: Extract session ID from path parameters with fallback parsing
2. **Request Parsing**: Parse JSON request body with validation of required fields
3. **Question Generation**: Call service to generate questions with uniqueness support
4. **Uniqueness Features**: Support for preventing duplicate questions using:
   - `PreviousQuestion` - Avoid generating similar questions
   - `ForceUnique` - Force generation of unique question variations
   - `VariationSeed` - Control question variation generation
5. **Error Handling**: Comprehensive error handling with detailed logging and user-friendly messages

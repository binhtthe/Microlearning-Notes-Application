# Sequence Diagram for GenerateQuestionHandler Use Case

## Mermaid Sequence Diagram

```mermaid
sequenceDiagram
    participant User as User
    participant Frontend as Frontend
    participant Handler as GenerateQuestionHandler
    participant Service as UnifiedReviewOrchestrationService

    User->>Frontend: Request new question
    Frontend->>+Handler: HandleAsync(request, context)
    
    Handler->>Handler: ExtractSessionId(request, context)
    
    alt SessionId is missing
        Handler->>Handler: CreateErrorResponse(400, "Session ID is required")
        Handler-->>Frontend: APIGatewayHttpApiV2ProxyResponse (400)
        Frontend-->>User: Error: Session ID is required
    else SessionId is valid
        Handler->>Handler: ParseRequestBody(request, context)
        
        alt Invalid request body
            Handler->>Handler: CreateErrorResponse(400, "Invalid request body")
            Handler-->>Frontend: APIGatewayHttpApiV2ProxyResponse (400)
            Frontend-->>User: Error: Invalid request body
        else Valid request body
            alt Missing required fields (UserId, AtomId, Level)
                Handler->>Handler: CreateErrorResponse(400, "Missing required fields")
                Handler-->>Frontend: APIGatewayHttpApiV2ProxyResponse (400)
                Frontend-->>User: Error: Missing required fields
            else All required fields present
                Handler->>+Service: GenerateAndStoreQuestionAsync(sessionId, atomId, level, questionType, difficulty, context, previousQuestion, forceUnique, variationSeed)
                Service-->>-Handler: UnifiedSessionResponse
                
                Handler->>Handler: Create ApiResponse<UnifiedSessionResponse>
                Handler-->>Frontend: APIGatewayHttpApiV2ProxyResponse (200)
                Frontend-->>User: New question generated successfully
            end
        end
    end
    
    Handler-->>-Frontend: Response completed
    
    alt Exception occurs
        Handler->>Handler: CreateErrorResponse(500, "Internal server error")
        Handler-->>Frontend: APIGatewayHttpApiV2ProxyResponse (500)
        Frontend-->>User: Error: Internal server error
    end
```

## Flow Description

### 1. **Request Initiation**
- User requests a new question from the Frontend (typically during a review session)
- Frontend calls `GenerateQuestionHandler.HandleAsync()` with POST request containing question generation parameters

### 2. **Session ID Extraction**
- Handler extracts `sessionId` from path parameters using two methods:
  - **Primary**: From `request.PathParameters["sessionId"]`
  - **Fallback**: Parse from `request.RequestContext.Http.Path` with format `/reviews/unified/sessions/{sessionId}/questions`
- If session ID is missing, returns HTTP 400 Bad Request

### 3. **Request Body Parsing**
- Handler parses JSON request body into `GenerateQuestionRequestBody` object
- Uses `JsonSerializer.Deserialize()` with camelCase naming policy
- Validates request body is not empty and can be deserialized

### 4. **Field Validation**
- Handler validates required fields are present and valid:
  - **UserId**: Must be non-empty string
  - **AtomId**: Must be non-empty string  
  - **Level**: Must be greater than 0
- If validation fails, returns HTTP 400 Bad Request with specific error message

### 5. **Request Object Creation**
- Handler creates `GenerateQuestionRequest` object from parsed body data
- Maps all fields including uniqueness parameters:
  - **Basic**: `UserId`, `AtomId`, `Level`, `QuestionType`
  - **Optional**: `Difficulty` (defaults to "medium")
  - **Uniqueness**: `PreviousQuestion`, `ForceUnique`, `VariationSeed`

### 6. **Service Layer Call**
- Handler calls `GenerateAndStoreQuestionAsync()` with all parameters
- Service generates question using AI/algorithms and stores it in session
- Service returns `UnifiedSessionResponse` with updated session state and new question

### 7. **Response Generation**
- Handler wraps service response in `ApiResponse<UnifiedSessionResponse>`
- Creates HTTP response with:
  - Status code 200 for success
  - JSON serialized response body with camelCase formatting
  - CORS headers for web client access
  - Extended CORS headers for additional security tokens

### 8. **User Experience**
- **Success**: User receives new question to answer in their review session
- **Validation Error**: User receives clear error message about missing/invalid data
- **Server Error**: User receives generic error message for unexpected issues

## Key Features

### **Advanced Question Generation**
- **Multi-level Support**: Generate questions for Level 1, 2, and 3 review stages
- **Question Type Control**: Support for different question types (multiple choice, fill-in-blank, etc.)
- **Difficulty Control**: Configurable difficulty levels (easy, medium, hard)

### **Uniqueness Support**
- **Duplicate Prevention**: Use `PreviousQuestion` to avoid generating similar questions
- **Force Unique**: `ForceUnique` flag to ensure question variations
- **Variation Control**: `VariationSeed` for controlled question generation

### **Robust Error Handling**
- **Path Parameter Validation**: Multiple methods for session ID extraction
- **Request Body Validation**: JSON parsing with detailed error messages
- **Field Validation**: Required field checking with specific error responses
- **Exception Handling**: Comprehensive error logging and user-friendly messages

### **Session Integration**
- **Session State Update**: Question generation updates session state
- **Session Continuity**: Generated questions are stored in session for tracking
- **Progress Tracking**: Session response includes updated progress information

### **Performance Optimization**
- **Ultra-fast Generation**: Optimized for Level 3 questions with uniqueness parameters
- **Efficient Parsing**: Direct JSON deserialization with case-insensitive options
- **Minimal Overhead**: Streamlined request processing with focused validation

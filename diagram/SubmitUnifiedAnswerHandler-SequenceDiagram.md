# Sequence Diagram for SubmitUnifiedAnswerHandler Use Case

## Mermaid Sequence Diagram

```mermaid
sequenceDiagram
    participant User as User
    participant Frontend as Frontend
    participant Handler as SubmitUnifiedAnswerHandler
    participant Service as UnifiedReviewOrchestrationService
    participant AchievementService as AchievementTrackingService

    User->>Frontend: Submit answer for question
    Frontend->>+Handler: HandleAsync(request, context)
    
    Handler->>Handler: ExtractSessionIdFromRequest(request, context)
    
    alt SessionId is missing
        Handler->>Handler: CreateErrorResponse(400, "Session ID not found")
        Handler-->>Frontend: APIGatewayHttpApiV2ProxyResponse (400)
        Frontend-->>User: Error: Session ID not found
    else SessionId is valid
        Handler->>Handler: ParseSubmitAnswerRequest(request.Body, sessionId, context)
        
        alt Invalid request body
            Handler->>Handler: CreateErrorResponse(400, "Invalid request body")
            Handler-->>Frontend: APIGatewayHttpApiV2ProxyResponse (400)
            Frontend-->>User: Error: Invalid request body
        else Valid request body
            alt Missing required fields (UserId, AtomId, UserAnswer)
                Handler->>Handler: CreateErrorResponse(400, "Missing required fields")
                Handler-->>Frontend: APIGatewayHttpApiV2ProxyResponse (400)
                Frontend-->>User: Error: Missing required fields
            else All required fields present
                Handler->>+Service: SubmitUnifiedAnswerAsync(submitRequest, context)
                
                alt Service throws InvalidOperationException
                    Service-->>Handler: InvalidOperationException
                    
                    alt Session not found
                        Handler->>Handler: CreateErrorResponse(404, "Session not found")
                        Handler-->>Frontend: APIGatewayHttpApiV2ProxyResponse (404)
                        Frontend-->>User: Error: Session not found
                    else No question available
                        Handler->>Handler: CreateErrorResponse(400, "No question available")
                        Handler-->>Frontend: APIGatewayHttpApiV2ProxyResponse (400)
                        Frontend-->>User: Error: Generate question first
                    else Atom/Level mismatch
                        Handler->>Handler: CreateErrorResponse(400, "Mismatch error")
                        Handler-->>Frontend: APIGatewayHttpApiV2ProxyResponse (400)
                        Frontend-->>User: Error: Data mismatch
                    end
                else Service succeeds
                    Service-->>-Handler: UnifiedSessionResponse
                    
                    par Achievement tracking (async)
                        Handler->>+AchievementService: CheckAndCreateAchievementNotificationsAsync(userId, sessionId)
                        AchievementService-->>-Handler: Task completed (fire-and-forget)
                    end
                    
                    Handler->>Handler: Create ApiResponse<UnifiedSessionResponse>
                    Handler-->>Frontend: APIGatewayHttpApiV2ProxyResponse (200)
                    Frontend-->>User: Answer submitted successfully
                end
            end
        end
    end
    
    Handler-->>-Frontend: Response completed
    
    alt Unexpected exception occurs
        Handler->>Handler: CreateErrorResponse(500, "Internal server error")
        Handler-->>Frontend: APIGatewayHttpApiV2ProxyResponse (500)
        Frontend-->>User: Error: Internal server error
    end
```

## Flow Description

### 1. **Request Initiation**
- User submits an answer from the Frontend (during a review session)
- Frontend calls `SubmitUnifiedAnswerHandler.HandleAsync()` with POST request containing answer data

### 2. **Session ID Extraction**
- Handler extracts `sessionId` from path parameters using two methods:
  - **Primary**: From `request.PathParameters["sessionId"]`
  - **Fallback**: Parse from `request.RawPath` with format `/reviews/sessions/{sessionId}/answer`
- If session ID is missing, returns HTTP 400 Bad Request

### 3. **Request Body Parsing**
- Handler parses JSON request body into `SubmitAnswerRequestBody` object
- Uses `JsonHelper.Deserialize()` for strongly-typed deserialization
- Validates request body is not empty and can be deserialized

### 4. **Field Validation**
- Handler validates required fields are present and valid:
  - **UserId**: Must be non-empty string
  - **AtomId**: Must be non-empty string  
  - **UserAnswer**: Must be non-empty string
- If validation fails, returns HTTP 400 Bad Request with specific error message

### 5. **Request Object Creation**
- Handler creates `SubmitUnifiedAnswerRequest` object from parsed body data
- Maps all fields including metadata:
  - **Core**: `UserId`, `SessionId`, `AtomId`, `Level`, `UserAnswer`
  - **Performance**: `ResponseTimeMs` - Time taken to answer
  - **Additional**: `QuestionId`, `QuestionType`, `AttemptNumber` in AdditionalData dictionary

### 6. **Service Layer Call**
- Handler calls `SubmitUnifiedAnswerAsync()` with complete request
- Service processes answer and handles automatic progression logic (Level 1→2→3)
- Service returns `UnifiedSessionResponse` with updated session state

### 7. **Error Handling - Service Exceptions**
The handler provides specific error handling for different `InvalidOperationException` scenarios:
- **Session not found** → HTTP 404 with "Session not found"
- **No question available** → HTTP 400 with "Generate question first"
- **Atom/Level mismatch** → HTTP 400 with specific mismatch error
- **Other validation errors** → HTTP 400 with exception message

### 8. **Achievement Tracking (Async)**
- Handler creates `AchievementTrackingService` instance
- Calls `CheckAndCreateAchievementNotificationsAsync()` in fire-and-forget pattern
- Uses `Task.Run()` to avoid blocking main response
- Achievement failures are logged but don't affect main response

### 9. **Response Generation**
- Handler wraps service response in `ApiResponse<UnifiedSessionResponse>`
- Creates HTTP response with:
  - Status code 200 for success
  - JSON serialized response body using `JsonHelper.Serialize()`
  - CORS headers for web client access

### 10. **User Experience**
- **Success**: User receives confirmation and updated session state (next question, progress, completion status)
- **Validation Error**: User receives clear error message about missing/invalid data
- **Business Logic Error**: User receives specific guidance (e.g., "generate question first")
- **Server Error**: User receives generic error message for unexpected issues

## Key Features

### **Comprehensive Answer Processing**
- **Multi-level Support**: Handle answers for Level 1, 2, and 3 review stages
- **Automatic Progression**: Service handles Level 1→2→3 progression logic
- **Performance Tracking**: Capture response time for analytics
- **Metadata Support**: Track question context and attempt numbers

### **Advanced Error Handling**
- **Path Parameter Validation**: Multiple methods for session ID extraction with fallbacks
- **Request Body Validation**: Strongly-typed JSON parsing with detailed error messages
- **Field Validation**: Required field checking with specific error responses
- **Business Logic Errors**: Specific handling for session states and question availability
- **Exception Categorization**: Different HTTP status codes for different error types

### **Achievement Integration**
- **Async Processing**: Achievement checking doesn't block main response
- **Fire-and-forget Pattern**: Uses `Task.Run()` for background processing
- **Error Isolation**: Achievement failures don't affect answer submission success
- **Performance Optimization**: Main response returns immediately

### **Session State Management**
- **Session Validation**: Verify session exists and is accessible
- **State Updates**: Answer submission updates session progress
- **Progression Logic**: Automatic handling of level transitions
- **Completion Detection**: Session response indicates if session is complete

### **Data Integrity**
- **Atom Validation**: Ensure answer is for correct learning atom
- **Level Validation**: Verify answer is for current question level
- **Question Context**: Track question ID and type for consistency
- **Attempt Tracking**: Support for retry scenarios with attempt numbers

### **Performance & Scalability**
- **Efficient Parsing**: Direct JSON deserialization with minimal overhead
- **Async Achievement**: Non-blocking achievement processing
- **Error Short-circuiting**: Early returns for validation failures
- **Resource Management**: Proper HttpClient injection and disposal

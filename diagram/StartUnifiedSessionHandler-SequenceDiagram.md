# Sequence Diagram for StartUnifiedSessionHandler Use Case

## Mermaid Sequence Diagram

```mermaid
sequenceDiagram
    participant User as User
    participant Frontend as Frontend
    participant Handler as StartUnifiedSessionHandler
    participant Service as UnifiedReviewOrchestrationService

    User->>Frontend: Start review session
    Frontend->>+Handler: HandleAsync(request, context)
    
    Handler->>Handler: ParseStartSessionRequest(request.Body, context)
    
    alt Invalid request body or missing userId
        Handler->>Handler: CreateErrorResponse(400, "Invalid request body or missing userId")
        Handler-->>Frontend: APIGatewayHttpApiV2ProxyResponse (400)
        Frontend-->>User: Error: Invalid request or missing userId
    else Valid request
        alt Restart session requested
            alt NoteId provided with RestartSessionId
                Handler->>+Service: RestartNoteSpecificSessionAsync(startRequest, context)
                Service-->>-Handler: UnifiedSessionResponse
                Handler->>Handler: CreateSuccessResponse(response, "Note-specific session restarted successfully")
                Handler-->>Frontend: APIGatewayHttpApiV2ProxyResponse (200)
                Frontend-->>User: Session restarted successfully
            else Missing NoteId for restart
                Handler->>Handler: CreateErrorResponse(400, "NoteId is required when restarting note-specific sessions")
                Handler-->>Frontend: APIGatewayHttpApiV2ProxyResponse (400)
                Frontend-->>User: Error: NoteId required for restart
            end
        else New session requested
            alt Note-specific session (NoteId provided)
                Handler->>+Service: StartNoteSpecificSessionAsync(startRequest, context)
                Service-->>-Handler: UnifiedSessionResponse
                Handler->>Handler: CreateSuccessResponse(response, "Note-specific session started successfully")
                Handler-->>Frontend: APIGatewayHttpApiV2ProxyResponse (200)
                Frontend-->>User: Note-specific session started
            else Daily session (no NoteId)
                Handler->>+Service: StartUnifiedSessionAsync(startRequest, context)
                Service-->>-Handler: UnifiedSessionResponse
                Handler->>Handler: CreateSuccessResponse(response, "Unified session started successfully")
                Handler-->>Frontend: APIGatewayHttpApiV2ProxyResponse (200)
                Frontend-->>User: Daily session started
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
- User requests to start a review session from the Frontend
- Frontend calls `StartUnifiedSessionHandler.HandleAsync()` with POST request containing session configuration

### 2. **Request Parsing**
- Handler parses JSON request body to extract:
  - `userId` (required)
  - `maxAtoms` (optional, default 15)
  - `noteId` (optional, for note-specific sessions)
  - `restartSessionId` (optional, for restarting sessions)
  - `settings` (optional, detailed session configuration)

### 3. **Session Type Determination**
The handler supports three different session flows:

#### **A. Restart Session Flow**
- If `restartSessionId` is provided:
  - **Note-specific restart**: Requires both `restartSessionId` and `noteId`
  - Calls `RestartNoteSpecificSessionAsync()` to clear progress but maintain session ID
  - Returns error if `noteId` is missing

#### **B. Note-specific Session Flow**
- If `noteId` is provided (without restart):
  - Creates session with ALL atoms from the specified note
  - Calls `StartNoteSpecificSessionAsync()`
  - Suitable for focused study of a single note

#### **C. Daily Session Flow**
- If no `noteId` provided:
  - Creates priority-based daily session with selected atoms
  - Calls `StartUnifiedSessionAsync()`
  - Uses intelligent atom selection based on review priorities

### 4. **Service Layer Processing**
- Service creates new session with appropriate atoms
- Initializes session state, metrics, and first question
- Returns `UnifiedSessionResponse` with:
  - Session ID and status
  - Current atom and question data
  - Progress metrics and atom list
  - Session type and configuration

### 5. **Response Generation**
- Handler wraps service response in `ApiResponse<UnifiedSessionResponse>`
- Creates HTTP response with:
  - Status code 200 for success
  - JSON serialized response body
  - CORS headers for web client access

### 6. **User Experience**
- **Success**: User receives session ID and first question to start reviewing
- **Restart**: User continues from where they left off in note-specific session
- **Error**: User receives clear error message for invalid requests

## Key Features

### **Multi-Session Support**
- **Daily Sessions**: Priority-based atom selection for regular review
- **Note-specific Sessions**: Complete review of all atoms in a single note
- **Session Restart**: Resume note-specific sessions without losing progress

### **Flexible Configuration**
- Customizable session settings for different review levels
- Optional parameters with sensible defaults
- Support for different question types and difficulty levels

### **Robust Error Handling**
- Validates required parameters (userId)
- Handles missing noteId for restart scenarios
- Graceful exception handling with detailed logging

### **Clean Architecture**
- Clear separation between request parsing and business logic
- Service layer handles all session creation complexity
- Consistent response format across all scenarios

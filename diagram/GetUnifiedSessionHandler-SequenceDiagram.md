# Sequence Diagram for GetUnifiedSessionHandler Use Case

## Mermaid Sequence Diagram

```mermaid
sequenceDiagram
    participant User as User
    participant Frontend as Frontend
    participant Handler as GetUnifiedSessionHandler
    participant Service as UnifiedReviewOrchestrationService

    User->>Frontend: Request session state
    Frontend->>+Handler: HandleAsync(request, context)
    
    Handler->>Handler: ExtractUserIdFromQueryParameters(request, context)
    
    alt UserId is missing
        Handler->>Handler: CreateErrorResponse(400, "UserId is required as query parameter")
        Handler-->>Frontend: APIGatewayHttpApiV2ProxyResponse (400)
        Frontend-->>User: Error: UserId is required
    else UserId is valid
        Handler->>Handler: ExtractNoteIdFromQueryParameters(request, context)
        
        alt NoteId provided (Check existing session)
            Handler->>Handler: HandleCheckExistingSessionAsync(userId, noteId, context)
            Handler->>+Service: FindActiveNoteSpecificSessionAsync(userId, noteId, context)
            Service-->>-Handler: UnifiedSessionResponse (or null)
            
            alt Active session found
                Handler-->>Frontend: APIGatewayHttpApiV2ProxyResponse (200) - hasActiveSession: true
                Frontend-->>User: Active session exists
            else No active session
                Handler-->>Frontend: APIGatewayHttpApiV2ProxyResponse (200) - hasActiveSession: false
                Frontend-->>User: No active session found
            end
            
        else No NoteId (Get session state)
            Handler->>Handler: ExtractSessionIdFromRequest(request, context)
            
            alt SessionId is missing
                Handler->>Handler: CreateErrorResponse(400, "Either sessionId in path or noteId in query parameter is required")
                Handler-->>Frontend: APIGatewayHttpApiV2ProxyResponse (400)
                Frontend-->>User: Error: SessionId or NoteId required
            else SessionId is "current" or "today"
                Handler->>+Service: FindTodaysActiveSessionAsync(userId, context)
                Service-->>-Handler: UnifiedSessionResponse (or null)
                
                alt Current session found
                    Handler->>+Service: GetUnifiedSessionStateAsync(sessionId, context)
                    Service-->>-Handler: UnifiedSessionResponse
                    Handler-->>Frontend: APIGatewayHttpApiV2ProxyResponse (200)
                    Frontend-->>User: Current session state
                else No current session
                    Handler-->>Frontend: APIGatewayHttpApiV2ProxyResponse (200) - No current session
                    Frontend-->>User: No current session found
                end
                
            else Regular SessionId provided
                Handler->>+Service: GetUnifiedSessionStateAsync(sessionId, context)
                Service-->>-Handler: UnifiedSessionResponse
                
                alt Session found
                    Handler-->>Frontend: APIGatewayHttpApiV2ProxyResponse (200)
                    Frontend-->>User: Session state retrieved
                else Session not found
                    Handler->>Handler: CreateErrorResponse(404, "Session not found")
                    Handler-->>Frontend: APIGatewayHttpApiV2ProxyResponse (404)
                    Frontend-->>User: Error: Session not found
                end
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
- User requests session state from the Frontend
- Frontend calls `GetUnifiedSessionHandler.HandleAsync()` with GET request containing session parameters

### 2. **Parameter Validation**
- Handler extracts and validates `userId` from query parameters (always required)
- If `userId` is missing, returns HTTP 400 Bad Request

### 3. **Operation Type Determination**
The handler supports two main operation types based on request parameters:

#### **A. Check Existing Session Flow** (when `noteId` is provided)
- **Purpose**: Check if there's an active note-specific session for a given note
- **URL Pattern**: `GET /sessions/any?userId={userId}&noteId={noteId}`
- **Process**:
  - Calls `FindActiveNoteSpecificSessionAsync()` to check for existing session
  - Returns session existence status with session ID if found
  - Used by frontend to decide whether to create new session or resume existing one

#### **B. Get Session State Flow** (when `sessionId` is provided)
- **Purpose**: Retrieve detailed session state and current question
- **URL Patterns**: 
  - `GET /sessions/{sessionId}?userId={userId}` - Get specific session
  - `GET /sessions/current?userId={userId}` - Get user's current active session
  - `GET /sessions/today?userId={userId}` - Get user's today's session

**Sub-flows for Session State:**

1. **Current/Today Session**:
   - If sessionId is "current" or "today"
   - Calls `FindTodaysActiveSessionAsync()` to find user's active session
   - If found, retrieves full session state
   - If not found, returns "No current session" message

2. **Specific Session**:
   - Uses provided sessionId directly
   - Calls `GetUnifiedSessionStateAsync()` to get session details
   - Returns session state with current question and progress
   - Returns 404 if session not found

### 4. **Service Layer Processing**
- Service methods handle database queries and session logic
- Returns `UnifiedSessionResponse` with session data or null if not found
- Service validates session ownership and status

### 5. **Response Generation**
- Handler creates appropriate HTTP responses based on operation type
- Success responses include session data in camelCase format
- Error responses include clear error messages
- All responses include CORS headers for web client access

### 6. **User Experience**
- **Check Existing**: User knows if they can resume a session or need to create new one
- **Get Current**: User gets their active session state to continue reviewing
- **Get Specific**: User retrieves specific session details by ID
- **Error Cases**: User receives clear error messages for invalid requests

## Key Features

### **Flexible Session Retrieval**
- **By Session ID**: Direct session state retrieval
- **Current Session**: Find user's active session automatically  
- **Session Existence Check**: Check for existing note-specific sessions

### **Smart Session Discovery**
- Support for "current" and "today" keywords to find active sessions
- Automatic session ID resolution for convenience
- Note-specific session detection for focused study

### **Robust Parameter Handling**
- Multiple parameter extraction methods (path, query)
- Fallback path parsing for different URL formats
- Clear validation and error messages

### **Clean Architecture**
- Separation of concerns between different operation types
- Dedicated helper methods for parameter extraction
- Consistent error handling and response formatting

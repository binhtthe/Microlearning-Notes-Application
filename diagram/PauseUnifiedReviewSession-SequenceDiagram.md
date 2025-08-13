# Sequence Diagram for Pause Unified Review Session Use Case

## Mermaid Sequence Diagram

```mermaid
sequenceDiagram
    participant User as User
    participant Frontend as Frontend
    participant Function as Function (Lambda)
    participant OrchestrationService as UnifiedReviewOrchestrationService
    participant SessionDataService as UnifiedSessionDataService

    User->>Frontend: Click pause session button
    Frontend->>+Function: POST /reviews/unified/sessions/{sessionId}/pause
    
    Function->>Function: Extract sessionId from path
    Note over Function: pathParts[4] from /reviews/unified/sessions/{sessionId}/pause
    
    Function->>+OrchestrationService: PauseSessionAsync(sessionId, context)
    
    OrchestrationService->>+SessionDataService: LoadUnifiedSessionAsync(sessionId, context)
    
    alt Session exists
        SessionDataService-->>-OrchestrationService: UnifiedReviewSession
        
        OrchestrationService->>OrchestrationService: Update session.Status = "paused"
        OrchestrationService->>OrchestrationService: Update session.LastActivityTime = DateTime.UtcNow
        
        Note over OrchestrationService: Log current session state for debugging
        
        alt Current atom has temporary Level 3 feedback state
            OrchestrationService->>OrchestrationService: Clean up Level3Attempts
            OrchestrationService->>OrchestrationService: Reset CompletionStatus = "not_started"
            Note over OrchestrationService: Ensures clean state for session resumption
        end
        
        OrchestrationService->>+SessionDataService: UpdateUnifiedSessionAsync(session, context)
        SessionDataService-->>-OrchestrationService: Success
        
        OrchestrationService->>OrchestrationService: Create UnifiedSessionResponse
        Note over OrchestrationService: Status="paused", NextAction="session_paused"
        
        OrchestrationService-->>-Function: UnifiedSessionResponse
        
        Function->>Function: Create success response with CORS headers
        Function-->>-Frontend: APIGatewayHttpApiV2ProxyResponse (200)
        
        Frontend-->>User: Session paused successfully
        
    else Session not found
        SessionDataService-->>-OrchestrationService: null
        OrchestrationService-->>Function: InvalidOperationException("Session not found")
        Function->>Function: Create error response (500)
        Function-->>Frontend: APIGatewayHttpApiV2ProxyResponse (500)
        Frontend-->>User: Error: Session not found
    end
    
    alt User wants to resume session later
        User->>Frontend: Navigate to review page
        Frontend->>Function: GET /reviews/unified/sessions (find active sessions)
        Function->>OrchestrationService: FindTodaysActiveSessionAsync(userId, context)
        OrchestrationService->>SessionDataService: Query sessions with status="active" OR "paused"
        SessionDataService-->>OrchestrationService: List of sessions (including paused)
        OrchestrationService-->>Function: Paused session found
        Function-->>Frontend: Session available for resumption
        Frontend-->>User: Show "Resume Session" option
        
        User->>Frontend: Click resume session
        Frontend->>Function: GET /reviews/unified/sessions/{sessionId}
        Function->>OrchestrationService: GetUnifiedSessionStateAsync(sessionId, context)
        OrchestrationService->>OrchestrationService: Change status from "paused" to "active"
        OrchestrationService-->>Function: UnifiedSessionResponse (resumed)
        Function-->>Frontend: Session state with current question
        Frontend-->>User: Resume review from where left off
    end
    
    alt Unexpected error during pause
        OrchestrationService-->>Function: Exception (database error, etc.)
        Function->>Function: Log error and create error response
        Function-->>Frontend: APIGatewayHttpApiV2ProxyResponse (500)
        Frontend-->>User: Error: Unable to pause session
    end
```

## Flow Description

### 1. **Pause Initiation**
- User clicks pause button during active review session
- Frontend sends POST request to pause endpoint: `/reviews/unified/sessions/{sessionId}/pause`
- No request body required - session ID is extracted from URL path

### 2. **Session ID Extraction**
- Function handler extracts session ID from path parameters
- Uses path splitting: `pathParts[4]` from `/reviews/unified/sessions/{sessionId}/pause`
- Session ID validation ensures it's not empty or malformed

### 3. **Service Layer Processing**
- Function calls `PauseSessionAsync()` on orchestration service
- Service loads current session state from database via `LoadUnifiedSessionAsync()`
- Validates session exists and is in pausable state

### 4. **Session State Update**
- Service updates session properties:
  - **Status**: Changed from "active" to "paused"
  - **LastActivityTime**: Updated to current UTC timestamp
- Current atom index and progress are preserved for resumption

### 5. **State Cleanup Logic**
- Service checks current atom's completion status
- If atom is in "showing_level3_feedback" state:
  - Clears temporary `Level3Attempts` list
  - Resets `CompletionStatus` to "not_started"
- Ensures clean state when session is resumed later

### 6. **Database Persistence**
- Service calls `UpdateUnifiedSessionAsync()` to save paused session
- Database update includes all session changes and atom state cleanup
- Persistence ensures pause state survives system restarts

### 7. **Response Generation**
- Service creates `UnifiedSessionResponse` with:
  - **Status**: "paused"
  - **NextAction**: "session_paused"
  - **Messages**: Confirmation message about successful pause
  - **CurrentAtom**: Current atom state (if any)
  - **Metrics**: Preserved session metrics

### 8. **HTTP Response**
- Function wraps service response in standardized API format
- Includes success flag, data, message, and timestamp
- Sets appropriate CORS headers for web client access
- Returns HTTP 200 for successful pause

### 9. **User Experience**
- Frontend receives pause confirmation
- User sees "Session paused successfully" message
- Session can be resumed later from the same point

### 10. **Session Resumption Flow**
When user wants to resume later:

#### **A. Session Discovery**
- Frontend queries for active sessions (includes paused sessions)
- Service searches for sessions with status "active" OR "paused"
- Paused sessions are presented as resumable options

#### **B. Session Resumption**
- User selects paused session to resume
- Frontend requests session state via `GetUnifiedSessionStateAsync()`
- Service automatically changes status from "paused" to "active"
- User continues review from exact point where they paused

### 11. **Error Handling**
Multiple error scenarios are handled:

#### **A. Session Not Found**
- Database returns null for session lookup
- Service throws `InvalidOperationException`
- Function returns HTTP 500 with error message

#### **B. Database Errors**
- Connection issues or update failures
- Function logs error details for debugging
- Returns generic HTTP 500 error to user

#### **C. Invalid Session State**
- Session already completed or in invalid state
- Service validates session can be paused
- Returns appropriate error message

## Key Features

### **Seamless Pause/Resume**
- **State Preservation**: All progress, metrics, and current position maintained
- **Clean State**: Temporary states cleaned up to ensure proper resumption
- **Instant Pause**: No complex processing required - simple status update
- **Resume Detection**: Paused sessions automatically detected in session queries

### **Robust State Management**
- **Database Consistency**: All changes persisted atomically
- **State Cleanup**: Temporary Level 3 feedback states properly cleaned
- **Progress Preservation**: Completed atoms remain marked as complete
- **Metrics Continuity**: Session timing and performance metrics preserved

### **User Experience Optimization**
- **Immediate Feedback**: Pause processed instantly with confirmation
- **No Data Loss**: All progress preserved during pause
- **Easy Resumption**: Paused sessions easily discoverable and resumable
- **Flexible Timing**: Users can pause and resume at any time

### **System Integration**
- **Session Discovery**: Paused sessions included in active session queries
- **Analytics Tracking**: Pause/resume events can be tracked for insights
- **Performance Impact**: Minimal processing required for pause operation
- **Scalability**: Simple status update scales well with concurrent users

### **Error Recovery**
- **Graceful Degradation**: Errors don't corrupt session state
- **Detailed Logging**: Comprehensive logging for debugging issues
- **User Feedback**: Clear error messages for different failure scenarios
- **Retry Capability**: Failed pauses can be retried without side effects

### **Technical Implementation**
- **RESTful Design**: Standard HTTP POST endpoint for pause action
- **Stateless Operation**: No server-side session state maintained
- **Database Driven**: All state stored in persistent database
- **CORS Compliant**: Full CORS support for web application integration

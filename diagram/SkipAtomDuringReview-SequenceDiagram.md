# Sequence Diagram for Skip Atom During Review Use Case

## Mermaid Sequence Diagram

```mermaid
sequenceDiagram
    participant User as User
    participant Frontend as Frontend
    participant SubmitHandler as SubmitUnifiedAnswerHandler
    participant GetHandler as GetUnifiedSessionHandler
    participant Service as UnifiedReviewOrchestrationService

    User->>Frontend: Choose to skip current atom
    Frontend->>+SubmitHandler: HandleAsync(skipRequest, context)
    
    Note over Frontend,SubmitHandler: Skip request sent as answer submission with skip indicator
    
    SubmitHandler->>SubmitHandler: ExtractSessionIdFromRequest(request, context)
    SubmitHandler->>SubmitHandler: ParseSubmitAnswerRequest(request.Body, sessionId, context)
    
    Note over SubmitHandler: Request contains skip indicator in AdditionalData or special UserAnswer value
    
    SubmitHandler->>+Service: SubmitUnifiedAnswerAsync(skipRequest, context)
    
    Service->>Service: Evaluate skip request
    Service->>Service: DetermineProgressionActionAsync(atomProgress, skipEvaluation, context)
    
    Note over Service: Service determines skip is valid and updates atom progression
    
    Service->>Service: UpdateAtomProgressionAsync(atomId, userId, atomProgress, context)
    Service->>Service: Mark atom as skipped in UnifiedAtomProgress
    Service->>Service: Update session progress with skip count
    
    Service-->>-SubmitHandler: UnifiedSessionResponse (NextAction: "skip_complete")
    
    SubmitHandler->>SubmitHandler: Create ApiResponse<UnifiedSessionResponse>
    SubmitHandler-->>-Frontend: APIGatewayHttpApiV2ProxyResponse (200)
    
    Frontend->>+GetHandler: HandleAsync(getNextSessionState, context)
    
    Note over Frontend,GetHandler: Get updated session state after skip
    
    GetHandler->>GetHandler: ExtractUserIdFromQueryParameters(request, context)
    GetHandler->>+Service: GetUnifiedSessionStateAsync(sessionId, context)
    
    Service->>Service: Load session with updated progress
    Service->>Service: Determine next atom to review
    
    alt More atoms available for review
        Service->>Service: Select next atom from remaining queue
        Service-->>-GetHandler: UnifiedSessionResponse (NextAction: "continue", CurrentQuestion: nextAtom)
        GetHandler-->>-Frontend: APIGatewayHttpApiV2ProxyResponse (200)
        Frontend-->>User: Show next atom for review
    else No more atoms in session
        Service-->>-GetHandler: UnifiedSessionResponse (NextAction: "complete", IsSessionComplete: true)
        GetHandler-->>-Frontend: APIGatewayHttpApiV2ProxyResponse (200)
        Frontend-->>User: Session completed with skip summary
    end
    
    alt User wants to review skipped atoms
        User->>Frontend: Request to review skipped atoms
        Frontend->>+GetHandler: HandleAsync(getSkippedAtoms, context)
        GetHandler->>+Service: GetUnifiedSessionStateAsync(sessionId, context)
        Service-->>-GetHandler: UnifiedSessionResponse (with skipped atoms list)
        GetHandler-->>-Frontend: APIGatewayHttpApiV2ProxyResponse (200)
        Frontend-->>User: Show list of skipped atoms for optional review
    end
    
    alt Error handling - Invalid skip request
        SubmitHandler->>+Service: SubmitUnifiedAnswerAsync(invalidSkipRequest, context)
        Service-->>-SubmitHandler: InvalidOperationException ("Cannot skip this atom")
        SubmitHandler->>SubmitHandler: CreateErrorResponse(400, "Skip not allowed")
        SubmitHandler-->>Frontend: APIGatewayHttpApiV2ProxyResponse (400)
        Frontend-->>User: Error: Cannot skip this atom
    end
```

## Flow Description

### 1. **Skip Initiation**
- User chooses to skip the current atom during review session
- Frontend sends skip request through existing answer submission endpoint
- Skip is indicated through special `UserAnswer` value (e.g., "SKIP") or flag in `AdditionalData`

### 2. **Skip Request Processing**
- `SubmitUnifiedAnswerHandler` processes the skip request like a regular answer submission
- Handler extracts session ID and parses request body containing skip indicator
- Request validation ensures skip is allowed for current atom and session state

### 3. **Service Layer Skip Logic**
- `SubmitUnifiedAnswerAsync()` recognizes skip request and processes accordingly
- Service calls `DetermineProgressionActionAsync()` to validate skip is appropriate
- Skip validation considers:
  - **Atom State**: Current level, attempts made, difficulty
  - **Session Rules**: Skip limits, session type, time constraints
  - **User Progress**: Overall performance, skip history

### 4. **Atom Progression Update**
- Service calls `UpdateAtomProgressionAsync()` to mark atom as skipped
- `UnifiedAtomProgress.IsSkipped` set to `true`
- `UnifiedAtomProgress.ProgressionStatus` updated to "skipped"
- Session progress updated with incremented `SkippedAtoms` count

### 5. **Session State Update**
- Service returns `UnifiedSessionResponse` with `NextAction: "skip_complete"`
- Response includes updated session progress showing skip count
- Frontend receives confirmation that skip was processed successfully

### 6. **Next Atom Selection**
- Frontend requests updated session state to get next atom
- `GetUnifiedSessionHandler` calls `GetUnifiedSessionStateAsync()`
- Service determines next action based on remaining atoms in session

### 7. **Session Continuation Flow**
Two possible outcomes after skip:

#### **A. More Atoms Available**
- Service selects next atom from remaining queue
- Returns `NextAction: "continue"` with new `CurrentQuestion`
- User continues review with next atom

#### **B. Session Complete**
- No more atoms available for review
- Returns `NextAction: "complete"` with `IsSessionComplete: true`
- User sees session completion summary including skip statistics

### 8. **Optional Skipped Atom Review**
- User can optionally review skipped atoms later
- Frontend requests session state to get list of skipped atoms
- Service returns skipped atoms for optional review
- User can choose to attempt skipped atoms or leave them for future sessions

### 9. **Error Handling**
Skip requests can fail for various reasons:
- **Invalid Session State**: Session not active or already complete
- **Skip Limits**: User has exceeded maximum skips for session
- **Atom Restrictions**: Certain atoms cannot be skipped (e.g., required mastery atoms)
- **System Rules**: Skip not allowed based on session type or user settings

## Key Features

### **Skip Validation**
- **Session Rules**: Enforce skip limits per session type
- **Atom Restrictions**: Some atoms may be marked as non-skippable
- **User Limits**: Prevent excessive skipping based on user performance
- **Context Awareness**: Consider current level, attempts, and difficulty

### **Progress Tracking**
- **Session Level**: Track total skips in `UnifiedSessionProgress.SkippedAtoms`
- **Atom Level**: Mark individual atoms with `UnifiedAtomProgress.IsSkipped`
- **History Tracking**: Maintain skip history for future priority calculations
- **Analytics**: Skip patterns help improve atom difficulty and selection

### **User Experience**
- **Immediate Feedback**: Skip processed instantly with confirmation
- **Seamless Flow**: Next atom presented automatically after skip
- **Optional Review**: Skipped atoms available for later review
- **Progress Visibility**: Skip count shown in session progress

### **System Integration**
- **Priority Impact**: Skipped atoms may have adjusted priority in future sessions
- **Achievement System**: Skip behavior considered in achievement calculations
- **Analytics**: Skip patterns contribute to learning analytics and recommendations
- **Session Completion**: Sessions can complete successfully with skipped atoms

### **Skip Types**
1. **User-Initiated Skip**: User explicitly chooses to skip current atom
2. **System-Suggested Skip**: System recommends skip based on performance patterns
3. **Time-Based Skip**: Automatic skip when user takes too long on atom
4. **Difficulty-Based Skip**: Skip atoms that are too advanced for current user level

### **Skip Impact on Learning**
- **Immediate**: Atom removed from current session queue
- **Short-term**: Skip count affects session completion metrics
- **Long-term**: Skipped atoms may reappear in future sessions with adjusted priority
- **Analytics**: Skip patterns help identify problematic atoms or user learning gaps

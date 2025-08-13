# Sequence Diagram for GetTodayReviewAtomsHandler Use Case (Fixed)

## Mermaid Sequence Diagram

```mermaid
sequenceDiagram
    participant User as User
    participant Frontend as Frontend
    participant Handler as GetTodayReviewAtomsHandler
    participant Service as UnifiedReviewOrchestrationService

    User->>Frontend: Request today's review atoms
    Frontend->>+Handler: HandleAsync(request, context)
    
    Handler->>Handler: ExtractUserIdFromQuery(request, context)
    
    alt UserId is missing
        Handler->>Handler: CreateErrorResponse(400, "UserId is required")
        Handler-->>Frontend: APIGatewayHttpApiV2ProxyResponse (400)
        Frontend-->>User: Error: UserId is required
    else UserId is valid
        Handler->>Handler: ExtractMaxAtomsFromQuery(request, context)
        
        Handler->>+Service: GetTodaysCompleteAtomListAsync(userId, maxAtoms, context)
        Service-->>-Handler: List<UnifiedAtomForReview>
        
        alt No atoms found
            Handler->>Handler: Create empty GetDueReviewsResponse
            Handler->>Handler: CreateSuccessResponse(emptyResponse, "No atoms available")
            Handler-->>Frontend: APIGatewayHttpApiV2ProxyResponse (200)
            Frontend-->>User: No atoms available for review today
            
        else Atoms found
            loop For each atom in atomsForReview
                Handler->>Handler: Create ReviewAtom with level statistics
                Handler->>Handler: GetReviewStatusReason(atom.ReviewLevel)
            end
            
            Handler->>Handler: Calculate level counts
            Handler->>Handler: Create GetDueReviewsResponse
            Handler->>Handler: CreateSuccessResponse(response, "Success message")
            Handler-->>Frontend: APIGatewayHttpApiV2ProxyResponse (200)
            Frontend-->>User: Display today's review atoms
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
- User requests today's review atoms from the Frontend
- Frontend calls `GetTodayReviewAtomsHandler.HandleAsync()` with request containing `userId` and optional `maxAtoms` query parameters

### 2. **Parameter Validation**
- Handler extracts and validates `userId` from query parameters
- If `userId` is missing, returns HTTP 400 Bad Request
- Extracts `maxAtoms` with default value of 15, limited between 1-50

### 3. **Service Layer Call**
- Handler calls `UnifiedReviewOrchestrationService.GetTodaysCompleteAtomListAsync()`
- Service retrieves atoms with review level calculations and today's review status
- Returns `List<UnifiedAtomForReview>` with comprehensive review data

### 4. **Data Processing**
- **Empty Result**: If no atoms found, creates empty response with appropriate message
- **Data Transformation**: Converts `UnifiedAtomForReview` objects to `ReviewAtom` format
- **Statistics Calculation**: Counts atoms by review level (Level 1, 2, 3)
- **Response Creation**: Builds `GetDueReviewsResponse` with atoms and metadata

### 5. **Response Generation**
- Creates `ApiResponse<GetDueReviewsResponse>` wrapper
- Wraps in `APIGatewayHttpApiV2ProxyResponse` with:
  - HTTP 200 status code
  - JSON serialized body
  - CORS headers for cross-origin access

### 6. **User Experience**
- **Success**: User sees list of atoms available for review today
- **Empty**: User is informed no atoms are available
- **Error**: User receives friendly error message

## Key Features

- **Clean User Flow**: Shows complete user journey from request to response
- **Separation of Concerns**: Clear distinction between User, Frontend, and Backend
- **Error Handling**: Graceful handling of missing parameters and exceptions
- **Data Transformation**: Converts internal models to user-friendly format
- **Simple and Clear**: Easy to understand sequence without technical clutter

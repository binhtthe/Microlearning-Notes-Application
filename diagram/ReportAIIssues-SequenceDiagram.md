# Sequence Diagram for Report AI Issues Use Case

## Mermaid Sequence Diagram

```mermaid
sequenceDiagram
    participant User as User
    participant Frontend as Frontend
    participant Handler as SubmitReportHandler
    participant Service as ReportService

    User->>Frontend: Encounter AI issue (wrong question/evaluation)
    User->>Frontend: Click "Report Issue" button
    Frontend->>Frontend: Show report form with context
    
    Note over Frontend: Form pre-filled with AtomId, SessionId, Level from current context
    
    User->>Frontend: Fill report details (title, description, reason)
    User->>Frontend: Submit report
    
    Frontend->>+Handler: POST /reports (SubmitReportRequest)
    
    Handler->>Handler: Validate request body exists
    
    alt Request body is empty
        Handler->>Handler: CreateErrorResponse(400, "Request body is required")
        Handler-->>Frontend: APIGatewayHttpApiV2ProxyResponse (400)
        Frontend-->>User: Error: Request body required
    else Request body exists
        Handler->>Handler: JsonConvert.DeserializeObject<SubmitReportRequest>()
        
        alt JSON deserialization fails
            Handler->>Handler: CreateErrorResponse(400, "Invalid JSON format")
            Handler-->>Frontend: APIGatewayHttpApiV2ProxyResponse (400)
            Frontend-->>User: Error: Invalid request format
        else JSON deserialization succeeds
            Handler->>Handler: Extract UserId from request
            
            alt UserId is missing
                Handler->>Handler: CreateErrorResponse(400, "UserId is required")
                Handler-->>Frontend: APIGatewayHttpApiV2ProxyResponse (400)
                Frontend-->>User: Error: User ID required
            else UserId is valid
                Handler->>Handler: ValidateRequest(submitRequest)
                
                alt Validation fails
                    Handler->>Handler: CreateErrorResponse(400, "Validation errors")
                    Handler-->>Frontend: APIGatewayHttpApiV2ProxyResponse (400)
                    Frontend-->>User: Error: Invalid report data
                    
                    Note over Frontend,Handler: Validation errors include:<br/>- Title length (5-200 chars)<br/>- Description length (10-2000 chars)<br/>- Required fields missing<br/>- Invalid report reason<br/>- Invalid level (1-3)
                    
                else Validation passes
                    Handler->>+Service: SubmitReportAsync(submitRequest, userId, context)
                    
                    Service->>Service: Process AI issue report
                    Service->>Service: Generate unique ReportId
                    Service->>Service: Store report in database
                    Service->>Service: Set status to "submitted"
                    
                    Note over Service: Report stored with:<br/>- AI issue details<br/>- Learning context (AtomId, SessionId, Level)<br/>- User context<br/>- Timestamp and metadata
                    
                    Service-->>-Handler: SubmitReportResponse
                    
                    Handler->>Handler: Create success response with CORS headers
                    Handler-->>-Frontend: APIGatewayHttpApiV2ProxyResponse (201)
                    
                    Frontend-->>User: Report submitted successfully
                    Frontend-->>User: Show ReportId for tracking
                end
            end
        end
    end
    
    alt Service processing fails
        Service-->>Handler: Exception (database error, etc.)
        Handler->>Handler: CreateErrorResponse(500, "Failed to submit report")
        Handler-->>Frontend: APIGatewayHttpApiV2ProxyResponse (500)
        Frontend-->>User: Error: Unable to submit report
    end
    
    alt User wants to view submitted reports later
        User->>Frontend: Navigate to "My Reports" section
        Frontend->>Handler: GET /reports?userId={userId}
        Handler->>Service: GetReportsAsync(getRequest, userId, context)
        Service-->>Handler: GetReportsResponse (list of user's reports)
        Handler-->>Frontend: List of submitted reports with status
        Frontend-->>User: Show report history with tracking info
    end
    
    alt Admin processes the AI issue report
        Note over Service: Admin/System processes report
        Service->>Service: Analyze reported AI issue
        Service->>Service: Update AI models/training data
        Service->>Service: Update report status to "resolved"
        Service->>Service: Generate resolution notes
        
        Note over Service: AI improvement cycle:<br/>- Identify patterns in reports<br/>- Update question generation logic<br/>- Improve evaluation algorithms<br/>- Enhance content quality checks
    end
```

## Flow Description

### 1. **AI Issue Discovery**
- User encounters AI-related issue during learning session:
  - **Question Issues**: AI generates incorrect, inappropriate, or confusing questions
  - **Evaluation Issues**: AI incorrectly evaluates user's correct/incorrect answers
  - **Content Issues**: AI provides inappropriate or factually incorrect content
  - **Technical Issues**: AI service failures or performance problems

### 2. **Report Initiation**
- User clicks "Report Issue" button in learning interface
- Frontend displays report form with context pre-filled:
  - `AtomId` - Current learning atom being studied
  - `SessionId` - Current review session
  - `Level` - Current question level (1, 2, or 3)
  - `EntityType` and `EntityId` - Specific AI component being reported

### 3. **Report Form Completion**
- User fills required fields:
  - **Title**: Brief summary of the issue (5-200 characters)
  - **Description**: Detailed explanation of the problem (10-2000 characters)
  - **Reason**: Specific type of AI issue from predefined categories
- System captures additional context automatically in metadata

### 4. **Request Processing**
- Frontend sends POST request to `/reports` endpoint
- Handler performs multi-layer validation:
  - **Request Body**: Ensures JSON payload exists
  - **JSON Format**: Validates proper JSON structure
  - **User Authentication**: Validates UserId is present
  - **Data Validation**: Uses data annotations for field validation

### 5. **Validation Layer**
Comprehensive validation includes:
- **Required Fields**: Title, description, reason, entity information
- **Length Constraints**: Title (5-200 chars), Description (10-2000 chars)
- **Enum Validation**: Report reason must be valid enum value
- **Range Validation**: Level must be 1, 2, or 3
- **Entity Validation**: EntityType and EntityId must be provided

### 6. **Service Layer Processing**
- Service processes the validated report:
  - **Report ID Generation**: Creates unique identifier for tracking
  - **Database Storage**: Persists report with all context information
  - **Status Management**: Sets initial status to "submitted"
  - **Metadata Capture**: Stores additional context and timestamp

### 7. **Response Generation**
- Service returns `SubmitReportResponse` with:
  - **ReportId**: Unique identifier for user tracking
  - **CreatedAt**: Timestamp for audit trail
  - **Status**: Current processing status
  - **Message**: Confirmation message for user
- Handler wraps response with proper HTTP status (201 Created) and CORS headers

### 8. **User Confirmation**
- Frontend displays success message with report ID
- User can track report status using the provided ID
- Report becomes part of user's report history

### 9. **Report Tracking and History**
- Users can view their submitted reports through "My Reports" section
- System provides status updates on report processing
- Reports include timestamps and resolution information

### 10. **AI Improvement Cycle**
Backend processing for AI improvement:
- **Pattern Analysis**: Identify common issues across reports
- **Model Updates**: Improve AI question generation algorithms
- **Evaluation Enhancement**: Refine answer evaluation logic
- **Content Quality**: Enhance content appropriateness checks
- **System Monitoring**: Track AI performance metrics

## Key Features

### **Comprehensive Issue Reporting**
- **Multiple Issue Types**: Support for question, evaluation, content, and technical issues
- **Rich Context**: Automatic capture of learning session context
- **Detailed Descriptions**: Support for detailed issue explanations
- **Categorization**: Structured reporting with predefined issue categories

### **Robust Validation Framework**
- **Multi-Layer Validation**: Request, JSON, authentication, and data validation
- **Data Annotations**: Declarative validation with clear error messages
- **Input Sanitization**: Proper handling of user input data
- **Error Feedback**: Specific error messages for different validation failures

### **User Experience Optimization**
- **Context Pre-filling**: Automatic capture of current learning context
- **Immediate Feedback**: Instant confirmation of report submission
- **Tracking Capability**: Report ID for status tracking
- **History Access**: Users can view their report history

### **AI Improvement Integration**
- **Systematic Collection**: Structured collection of AI performance issues
- **Pattern Recognition**: Ability to identify systematic AI problems
- **Feedback Loop**: Direct input for AI model improvement
- **Quality Assurance**: Continuous monitoring of AI output quality

### **Technical Robustness**
- **Error Handling**: Comprehensive error scenarios with appropriate responses
- **CORS Support**: Full CORS headers for web application integration
- **Status Codes**: Proper HTTP status codes for different scenarios
- **Logging**: Detailed logging for debugging and monitoring

### **Scalability and Analytics**
- **Report Aggregation**: Ability to analyze reports at scale
- **Trend Analysis**: Identify patterns in AI issues over time
- **Performance Metrics**: Track AI system performance through user feedback
- **Continuous Improvement**: Data-driven AI system enhancement

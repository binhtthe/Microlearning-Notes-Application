# Class Diagram for Report AI Issues Use Case

## Mermaid Class Diagram

```mermaid
classDiagram
    %% Handler Class - Main entry point for AI issue reporting
    class SubmitReportHandler {
        -IReportService _reportService
        +SubmitReportHandler(IReportService)
        +HandleAsync(APIGatewayHttpApiV2ProxyRequest, ILambdaContext) Task~APIGatewayHttpApiV2ProxyResponse~
        -ValidateRequest(SubmitReportRequest) ValidationResult[]
        -CreateErrorResponse(HttpStatusCode, string) APIGatewayHttpApiV2ProxyResponse
        -GetCorsHeaders() Dictionary~string,string~
    }

    %% Service Interface - Business logic for report processing
    class IReportService {
        <<interface>>
        +SubmitReportAsync(SubmitReportRequest, string, ILambdaContext) Task~SubmitReportResponse~
        +GetReportsAsync(GetReportsRequest, string, ILambdaContext) Task~GetReportsResponse~
    }

    %% Request Model - AI issue report data
    class SubmitReportRequest {
        +string UserId
        +string Title
        +string Description
        +ReportReason Reason
        +string EntityType
        +string EntityId
        +string AtomId
        +string SessionId
        +int Level
        +Dictionary~string,object~ Metadata
    }

    %% Response Model - Report submission confirmation
    class SubmitReportResponse {
        +string ReportId
        +DateTime CreatedAt
        +string Status
        +string Message
    }

    %% Enum - Types of AI issues that can be reported
    class ReportReason {
        <<enumeration>>
        IncorrectQuestion
        IncorrectEvaluation
        InappropriateContent
        TechnicalIssue
        QualityIssue
        Other
    }

    %% Validation Framework - Request validation
    class ValidationResult {
        +string ErrorMessage
        +string[] MemberNames
    }

    class Validator {
        <<static>>
        +TryValidateObject(object, ValidationContext, List~ValidationResult~, bool) bool
    }

    class ValidationContext {
        +ValidationContext(object)
    }

    %% AWS Lambda Types - HTTP handling
    class APIGatewayHttpApiV2ProxyRequest {
        +string Body
        +Dictionary~string,string~ Headers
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

    %% JSON Processing - Serialization/Deserialization
    class JsonConvert {
        <<static>>
        +DeserializeObject~T~(string) T
        +SerializeObject(object) string
    }

    %% HTTP Status Codes - Response status management
    class HttpStatusCode {
        <<enumeration>>
        OK
        Created
        BadRequest
        InternalServerError
    }

    %% Relationships
    SubmitReportHandler --> IReportService : dependency
    SubmitReportHandler --> SubmitReportRequest : dependency
    SubmitReportHandler --> SubmitReportResponse : dependency
    SubmitReportHandler --> APIGatewayHttpApiV2ProxyRequest : dependency
    SubmitReportHandler --> APIGatewayHttpApiV2ProxyResponse : dependency
    SubmitReportHandler --> ILambdaContext : dependency
    SubmitReportHandler --> ValidationResult : dependency
    SubmitReportHandler --> Validator : dependency
    SubmitReportHandler --> JsonConvert : dependency
    SubmitReportHandler --> HttpStatusCode : dependency

    IReportService --> SubmitReportRequest : dependency
    IReportService --> SubmitReportResponse : dependency

    SubmitReportRequest --> ReportReason : composition
    SubmitReportRequest --> ValidationResult : validation

    SubmitReportHandler ..> SubmitReportRequest : deserializes
    SubmitReportHandler ..> SubmitReportResponse : uses
    SubmitReportHandler ..> ValidationContext : creates
    IReportService ..> SubmitReportResponse : creates
```

## Relationship Explanations

### 1. **Dependency Relationships** (solid arrows `-->`)
- **SubmitReportHandler → IReportService**: Handler depends on service for business logic
- **SubmitReportHandler → Models**: Handler depends on request/response models
- **SubmitReportHandler → AWS Types**: Handler depends on Lambda types for HTTP processing
- **SubmitReportHandler → Validation**: Handler depends on validation framework
- **IReportService → Models**: Service interface depends on request/response models

### 2. **Composition Relationships** (diamond arrows)
- **SubmitReportRequest → ReportReason**: Request contains report reason enum
- **SubmitReportRequest → ValidationResult**: Request validated using validation results

### 3. **Usage Relationships** (dashed arrows `..>`)
- **SubmitReportHandler → Models**: Handler deserializes requests and uses responses
- **SubmitReportHandler → ValidationContext**: Handler creates validation contexts
- **IReportService → SubmitReportResponse**: Service creates response objects

## Key Classes and Their Roles in Report AI Issues

### **Handler Layer:**
1. **SubmitReportHandler**: Main handler for AI issue reporting
   - Processes POST requests to `/reports` endpoint
   - Handles JSON deserialization and validation
   - Manages error responses and CORS headers
   - Delegates business logic to report service

### **Service Layer:**
2. **IReportService**: Service interface for report processing
   - `SubmitReportAsync()` - Core method for processing AI issue reports
   - `GetReportsAsync()` - Method for retrieving submitted reports
   - Encapsulates business logic and data persistence

### **Request/Response Models:**
3. **SubmitReportRequest**: Comprehensive model for AI issue reports
   - **Core Fields**: `UserId`, `Title`, `Description`, `Reason`
   - **Entity Context**: `EntityType`, `EntityId` (identifies what's being reported)
   - **Learning Context**: `AtomId`, `SessionId`, `Level` (provides learning context)
   - **Extensibility**: `Metadata` dictionary for additional data
   - **Validation**: Data annotations for field validation

4. **SubmitReportResponse**: Response model for report submission
   - `ReportId` - Unique identifier for tracking
   - `CreatedAt` - Timestamp for audit trail
   - `Status` - Current status of report
   - `Message` - Confirmation message for user

### **Validation Framework:**
5. **ReportReason**: Enum defining types of AI issues
   - `IncorrectQuestion` - AI generated wrong/inappropriate questions
   - `IncorrectEvaluation` - AI evaluation was wrong
   - `InappropriateContent` - Content issues in AI responses
   - `TechnicalIssue` - System/technical problems
   - `QualityIssue` - Quality problems with AI output
   - `Other` - Catch-all for other issues

6. **Validation Classes**: Framework for request validation
   - Uses data annotations for field validation
   - Provides detailed error messages for validation failures
   - Ensures data integrity before processing

## AI Issues Reporting Functionality

### **Supported AI Issue Types:**
1. **Question Generation Issues**:
   - Incorrect or inappropriate questions generated by AI
   - Questions that don't match learning atom content
   - Poorly formatted or confusing questions

2. **Evaluation Issues**:
   - AI incorrectly marking correct answers as wrong
   - AI incorrectly marking wrong answers as correct
   - Inconsistent evaluation criteria

3. **Content Quality Issues**:
   - Inappropriate or offensive content in AI responses
   - Factually incorrect information
   - Poor quality explanations or feedback

4. **Technical Issues**:
   - AI service failures or timeouts
   - Integration problems with AI systems
   - Performance issues with AI processing

### **Report Context Tracking:**
- **Entity Identification**: `EntityType` and `EntityId` identify what's being reported
- **Learning Context**: `AtomId`, `SessionId`, `Level` provide learning session context
- **User Context**: `UserId` for tracking and follow-up
- **Metadata**: Extensible metadata for additional context

### **Validation and Quality Assurance:**
- **Required Fields**: Title, description, reason, entity information
- **Length Limits**: Title (5-200 chars), Description (10-2000 chars)
- **Enum Validation**: Report reason must be valid enum value
- **Level Validation**: Level must be 1, 2, or 3 for learning context

### **Response and Tracking:**
- **Unique Report ID**: Each report gets unique identifier for tracking
- **Status Tracking**: Reports have status for lifecycle management
- **Timestamp**: Creation timestamp for audit and analytics
- **User Feedback**: Confirmation message for successful submission

### **Integration Points:**
- **Learning System**: Reports tied to specific atoms, sessions, and levels
- **AI Systems**: Reports can trigger AI model improvements
- **Analytics**: Report patterns help identify systemic AI issues
- **User Experience**: Seamless reporting workflow during learning sessions

# NotificationFunction Tests

This directory contains comprehensive unit tests for the NotificationFunction Lambda, following .NET Lambda testing guidelines and best practices.

## Test Structure

### Test Categories

1. **Services Tests** (`Services/`)
   - `NotificationServiceTests.cs` - Core notification business logic
   - `NotificationTemplateServiceTests.cs` - Template processing and validation
   - `NotificationSchedulingServiceTests.cs` - Scheduling and timing logic

2. **Handlers Tests** (`Handlers/`)
   - `CreateNotificationHandlerTests.cs` - POST /notifications endpoint
   - `GetNotificationsHandlerTests.cs` - GET /notifications endpoint
   - Additional handler tests for all endpoints

3. **Integration Tests**
   - `FunctionTests.cs` - End-to-end Lambda function routing and integration

4. **Test Helpers** (`TestHelpers/`)
   - `TestBase.cs` - Base class with common test utilities and cleanup

## Prerequisites

### AWS Configuration
- AWS CLI configured with valid credentials
- Access to DynamoDB in `ap-southeast-1` region
- Permissions for DynamoDB operations (Get, Put, Update, Delete, Query, Scan)

### Environment Setup
```bash
# Set AWS region
export AWS_REGION=ap-southeast-1

# Ensure AWS credentials are configured
aws configure list
```

### Required Packages
- .NET 8 SDK
- xUnit test framework
- Moq for mocking
- AWS SDK for .NET
- Amazon Lambda Test Utilities

## Running Tests

### All Tests
```bash
cd backend/NotificationFunction.Tests
dotnet test
```

### With Detailed Output
```bash
dotnet test --verbosity normal --logger "console;verbosity=detailed"
```

### Specific Test Categories
```bash
# Service layer tests only
dotnet test --filter "FullyQualifiedName~Services"

# Handler tests only
dotnet test --filter "FullyQualifiedName~Handlers"

# Integration tests only
dotnet test --filter "FullyQualifiedName~FunctionTests"
```

### Using PowerShell Script
```powershell
.\run-tests.ps1
```

## Test Features

### Comprehensive Coverage
- **Service Layer**: Business logic, validation, error handling
- **Handler Layer**: HTTP request/response handling, routing
- **Integration**: End-to-end Lambda function behavior
- **Edge Cases**: Invalid inputs, missing data, error conditions

### Test Data Management
- Automatic test data creation and cleanup
- Isolated test environments
- Proper resource disposal

### AWS Integration
- Real DynamoDB operations (not mocked)
- Proper AWS SDK usage
- Environment variable configuration

## Test Patterns

### TestBase Class
All test classes inherit from `TestBase` which provides:
- AWS service initialization
- Repository and service setup
- Test data generation and tracking
- Automatic cleanup after tests

### Test Data Generation
```csharp
// Generate unique test identifiers
var userId = GenerateTestUserId();
var notificationId = GenerateTestNotificationId();

// Create test entities
var notification = await CreateTestNotificationAsync(userId);
var preferences = await CreateTestPreferenceAsync(userId);
var template = await CreateTestTemplateAsync("STUDY_REMINDER", "daily_reminder");
```

### API Gateway Request Simulation
```csharp
var apiRequest = new APIGatewayHttpApiV2ProxyRequest
{
    Body = JsonHelper.Serialize(request),
    QueryStringParameters = new Dictionary<string, string> { ["userId"] = userId },
    RequestContext = new APIGatewayHttpApiV2ProxyRequest.ProxyRequestContext
    {
        Http = new APIGatewayHttpApiV2ProxyRequest.HttpDescription
        {
            Method = "POST",
            Path = "/notifications"
        }
    }
};
```

## Test Scenarios

### NotificationService Tests
- ✅ Create notifications with valid requests
- ✅ Handle disabled notification types
- ✅ Template-based notification creation
- ✅ User notification retrieval with filtering
- ✅ Mark as read/dismissed functionality
- ✅ Bulk operations
- ✅ User summary generation
- ✅ Pending notification processing

### NotificationTemplateService Tests
- ✅ Template variable processing
- ✅ Missing variable handling
- ✅ Complex variable substitution
- ✅ Template validation
- ✅ Default template initialization
- ✅ Variable helper methods

### NotificationSchedulingService Tests
- ✅ Quiet hours adjustment
- ✅ Optimal study time calculation
- ✅ Weekly report scheduling
- ✅ Streak warning timing
- ✅ Recurring schedule generation
- ✅ Exponential backoff retry logic
- ✅ Cleanup operations

### Handler Tests
- ✅ Valid request processing
- ✅ Input validation and error handling
- ✅ Query parameter parsing
- ✅ Request routing
- ✅ Response formatting
- ✅ CORS header inclusion

### Integration Tests
- ✅ End-to-end request routing
- ✅ Lambda function initialization
- ✅ Error handling and recovery
- ✅ Scheduled event processing
- ✅ Multiple endpoint support

## Test Configuration

### appsettings.test.json
```json
{
  "AWS": {
    "Region": "ap-southeast-1"
  },
  "DynamoDB": {
    "NotificationsTable": "Notifications-Test",
    "NotificationPreferencesTable": "NotificationPreferences-Test",
    "NotificationTemplatesTable": "NotificationTemplates-Test",
    "NotificationHistoryTable": "NotificationHistory-Test"
  }
}
```

### Environment Variables
- `AWS_REGION`: AWS region for testing (ap-southeast-1)
- `AWS_PROFILE`: AWS profile to use (optional)

## Troubleshooting

### Common Issues

1. **AWS Credentials Not Found**
   ```
   Solution: Configure AWS CLI or set environment variables
   aws configure
   ```

2. **DynamoDB Access Denied**
   ```
   Solution: Ensure IAM user/role has DynamoDB permissions
   ```

3. **Table Not Found**
   ```
   Solution: Ensure DynamoDB tables exist in the specified region
   ```

4. **Test Data Conflicts**
   ```
   Solution: Tests use unique identifiers and cleanup automatically
   ```

### Debug Mode
Run tests with debug output:
```bash
dotnet test --verbosity diagnostic
```

### Test Isolation
Each test class runs in isolation with:
- Unique test data identifiers
- Automatic cleanup after each test
- Independent AWS service instances

## Best Practices

### Test Writing
- Use descriptive test names that explain the scenario
- Follow Arrange-Act-Assert pattern
- Test both success and failure cases
- Use Theory tests for multiple input scenarios
- Include proper assertions and logging

### Resource Management
- Always dispose of AWS resources
- Use unique identifiers for test data
- Clean up test data after each test
- Handle async operations properly

### Error Handling
- Test exception scenarios
- Verify error messages and status codes
- Test input validation
- Handle AWS service exceptions

## Continuous Integration

### GitHub Actions Example
```yaml
- name: Run NotificationFunction Tests
  run: |
    cd backend/NotificationFunction.Tests
    dotnet test --configuration Release --logger trx --results-directory TestResults
```

### Test Coverage
Generate coverage reports:
```bash
dotnet test --collect:"XPlat Code Coverage"
```

## Contributing

When adding new tests:
1. Follow existing patterns and naming conventions
2. Inherit from `TestBase` for AWS integration tests
3. Add proper cleanup for any resources created
4. Include both positive and negative test cases
5. Update this documentation for new test categories

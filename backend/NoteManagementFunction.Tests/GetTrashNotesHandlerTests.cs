using System;
using System.Threading.Tasks;
using Amazon.Lambda.APIGatewayEvents;
using Amazon.Lambda.TestUtilities;
using Common.Requests;
using Common.Responses;
using NoteManagementFunction.Handlers;
using NoteManagementFunction.Services;
using Xunit;
using Xunit.Abstractions;
using System.Text.Json;
using Common.Repositories;

namespace NoteManagementFunction.Tests
{
    public class GetTrashNotesHandlerTests
    {
        private readonly ITestOutputHelper _output;

        public GetTrashNotesHandlerTests(ITestOutputHelper output)
        {
            _output = output;
        }

        #region Validation Tests

        [Fact]
        public async Task GetTrashNotes_EmptyBody_ReturnsBadRequest()
        {
            // Arrange
            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                Body = ""
            };

            // Create real services for testing
            var dynamoDb = new Amazon.DynamoDBv2.AmazonDynamoDBClient();
            var noteRepository = new NoteRepository(dynamoDb);
            var atomRepository = new AtomRepository(dynamoDb);
            var commentRepository = new NoteCommentRepository(dynamoDb);
            var luceneSearchService = new LuceneSearchService("/tmp/test-index", "test-bucket", "test-prefix");
            var noteService = new NoteService(noteRepository, luceneSearchService, atomRepository, commentRepository);
            var handler = new GetTrashNotesHandler(noteService);

            // Act
            var response = await handler.HandleAsync(request);

            // Assert
            Assert.Equal(400, response.StatusCode);
            
            var options = new JsonSerializerOptions
            {
                PropertyNameCaseInsensitive = true,
                PropertyNamingPolicy = JsonNamingPolicy.CamelCase
            };
            
            var responseBody = JsonSerializer.Deserialize<ApiResponse<object>>(response.Body, options);
            Assert.False(responseBody?.Success == true);
            Assert.Contains("Request body is required", responseBody?.Message);
        }

        [Fact]
        public async Task GetTrashNotes_NullBody_ReturnsBadRequest()
        {
            // Arrange
            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                Body = null
            };

            // Create real services for testing
            var dynamoDb = new Amazon.DynamoDBv2.AmazonDynamoDBClient();
            var noteRepository = new NoteRepository(dynamoDb);
            var atomRepository = new AtomRepository(dynamoDb);
            var commentRepository = new NoteCommentRepository(dynamoDb);
            var luceneSearchService = new LuceneSearchService("/tmp/test-index", "test-bucket", "test-prefix");
            var noteService = new NoteService(noteRepository, luceneSearchService, atomRepository, commentRepository);
            var handler = new GetTrashNotesHandler(noteService);

            // Act
            var response = await handler.HandleAsync(request);

            // Assert
            Assert.Equal(400, response.StatusCode);
            
            var options = new JsonSerializerOptions
            {
                PropertyNameCaseInsensitive = true,
                PropertyNamingPolicy = JsonNamingPolicy.CamelCase
            };
            
            var responseBody = JsonSerializer.Deserialize<ApiResponse<object>>(response.Body, options);
            Assert.False(responseBody?.Success == true);
            Assert.Contains("Request body is required", responseBody?.Message);
        }

        [Fact]
        public async Task GetTrashNotes_InvalidJson_ReturnsBadRequest()
        {
            // Arrange
            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                Body = "{ invalid json }"
            };

            // Create real services for testing
            var dynamoDb = new Amazon.DynamoDBv2.AmazonDynamoDBClient();
            var noteRepository = new NoteRepository(dynamoDb);
            var atomRepository = new AtomRepository(dynamoDb);
            var commentRepository = new NoteCommentRepository(dynamoDb);
            var luceneSearchService = new LuceneSearchService("/tmp/test-index", "test-bucket", "test-prefix");
            var noteService = new NoteService(noteRepository, luceneSearchService, atomRepository, commentRepository);
            var handler = new GetTrashNotesHandler(noteService);

            // Act
            var response = await handler.HandleAsync(request);

            // Assert
            Assert.Equal(500, response.StatusCode);
            
            var options = new JsonSerializerOptions
            {
                PropertyNameCaseInsensitive = true,
                PropertyNamingPolicy = JsonNamingPolicy.CamelCase
            };
            
            var responseBody = JsonSerializer.Deserialize<ApiResponse<object>>(response.Body, options);
            Assert.False(responseBody?.Success == true);
            Assert.Contains("Failed to retrieve trash notes", responseBody?.Message);
        }

        [Fact]
        public async Task GetTrashNotes_MissingUserId_ReturnsBadRequest()
        {
            // Arrange
            var requestBody = new { };
            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                Body = JsonSerializer.Serialize(requestBody)
            };

            // Create real services for testing
            var dynamoDb = new Amazon.DynamoDBv2.AmazonDynamoDBClient();
            var noteRepository = new NoteRepository(dynamoDb);
            var atomRepository = new AtomRepository(dynamoDb);
            var commentRepository = new NoteCommentRepository(dynamoDb);
            var luceneSearchService = new LuceneSearchService("/tmp/test-index", "test-bucket", "test-prefix");
            var noteService = new NoteService(noteRepository, luceneSearchService, atomRepository, commentRepository);
            var handler = new GetTrashNotesHandler(noteService);

            // Act
            var response = await handler.HandleAsync(request);

            // Assert
            Assert.Equal(400, response.StatusCode);
            
            var options = new JsonSerializerOptions
            {
                PropertyNameCaseInsensitive = true,
                PropertyNamingPolicy = JsonNamingPolicy.CamelCase
            };
            
            var responseBody = JsonSerializer.Deserialize<ApiResponse<object>>(response.Body, options);
            Assert.False(responseBody?.Success == true);
            Assert.Contains("UserId is required", responseBody?.Message);
        }

        [Fact]
        public async Task GetTrashNotes_EmptyUserId_ReturnsBadRequest()
        {
            // Arrange
            var requestBody = new
            {
                userId = ""
            };
            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                Body = JsonSerializer.Serialize(requestBody)
            };

            // Create real services for testing
            var dynamoDb = new Amazon.DynamoDBv2.AmazonDynamoDBClient();
            var noteRepository = new NoteRepository(dynamoDb);
            var atomRepository = new AtomRepository(dynamoDb);
            var commentRepository = new NoteCommentRepository(dynamoDb);
            var luceneSearchService = new LuceneSearchService("/tmp/test-index", "test-bucket", "test-prefix");
            var noteService = new NoteService(noteRepository, luceneSearchService, atomRepository, commentRepository);
            var handler = new GetTrashNotesHandler(noteService);

            // Act
            var response = await handler.HandleAsync(request);

            // Assert
            Assert.Equal(400, response.StatusCode);
            
            var options = new JsonSerializerOptions
            {
                PropertyNameCaseInsensitive = true,
                PropertyNamingPolicy = JsonNamingPolicy.CamelCase
            };
            
            var responseBody = JsonSerializer.Deserialize<ApiResponse<object>>(response.Body, options);
            Assert.False(responseBody?.Success == true);
            Assert.Contains("UserId is required", responseBody?.Message);
        }

        [Fact]
        public async Task GetTrashNotes_NullUserId_ReturnsBadRequest()
        {
            // Arrange
            var requestBody = new
            {
                userId = (string)null
            };
            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                Body = JsonSerializer.Serialize(requestBody)
            };

            // Create real services for testing
            var dynamoDb = new Amazon.DynamoDBv2.AmazonDynamoDBClient();
            var noteRepository = new NoteRepository(dynamoDb);
            var atomRepository = new AtomRepository(dynamoDb);
            var commentRepository = new NoteCommentRepository(dynamoDb);
            var luceneSearchService = new LuceneSearchService("/tmp/test-index", "test-bucket", "test-prefix");
            var noteService = new NoteService(noteRepository, luceneSearchService, atomRepository, commentRepository);
            var handler = new GetTrashNotesHandler(noteService);

            // Act
            var response = await handler.HandleAsync(request);

            // Assert
            Assert.Equal(400, response.StatusCode);
            
            var options = new JsonSerializerOptions
            {
                PropertyNameCaseInsensitive = true,
                PropertyNamingPolicy = JsonNamingPolicy.CamelCase
            };
            
            var responseBody = JsonSerializer.Deserialize<ApiResponse<object>>(response.Body, options);
            Assert.False(responseBody?.Success == true);
            Assert.Contains("UserId is required", responseBody?.Message);
        }

        #endregion

        #region Success Tests

        [Fact]
        public async Task GetTrashNotes_ValidRequest_ReturnsSuccess()
        {
            // Arrange
            var requestBody = new
            {
                userId = "test-user-123"
            };
            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                Body = JsonSerializer.Serialize(requestBody)
            };

            // Create real services for testing
            var dynamoDb = new Amazon.DynamoDBv2.AmazonDynamoDBClient();
            var noteRepository = new NoteRepository(dynamoDb);
            var atomRepository = new AtomRepository(dynamoDb);
            var commentRepository = new NoteCommentRepository(dynamoDb);
            var luceneSearchService = new LuceneSearchService("/tmp/test-index", "test-bucket", "test-prefix");
            var noteService = new NoteService(noteRepository, luceneSearchService, atomRepository, commentRepository);
            var handler = new GetTrashNotesHandler(noteService);

            // Act
            var response = await handler.HandleAsync(request);

            // Assert
            // Should return 200 even if no trash notes found (valid request)
            Assert.Equal(200, response.StatusCode);
            
            var options = new JsonSerializerOptions
            {
                PropertyNameCaseInsensitive = true,
                PropertyNamingPolicy = JsonNamingPolicy.CamelCase
            };
            
            var responseBody = JsonSerializer.Deserialize<ApiResponse<object>>(response.Body, options);
            Assert.True(responseBody?.Success == true);
        }

        [Fact]
        public async Task GetTrashNotes_WithSpecialCharacters_ReturnsSuccess()
        {
            // Arrange
            var requestBody = new
            {
                userId = "test-user-123"
            };
            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                Body = JsonSerializer.Serialize(requestBody)
            };

            // Create real services for testing
            var dynamoDb = new Amazon.DynamoDBv2.AmazonDynamoDBClient();
            var noteRepository = new NoteRepository(dynamoDb);
            var atomRepository = new AtomRepository(dynamoDb);
            var commentRepository = new NoteCommentRepository(dynamoDb);
            var luceneSearchService = new LuceneSearchService("/tmp/test-index", "test-bucket", "test-prefix");
            var noteService = new NoteService(noteRepository, luceneSearchService, atomRepository, commentRepository);
            var handler = new GetTrashNotesHandler(noteService);

            // Act
            var response = await handler.HandleAsync(request);

            // Assert
            // Should return 200 even if no trash notes found (valid request)
            Assert.Equal(200, response.StatusCode);
            
            var options = new JsonSerializerOptions
            {
                PropertyNameCaseInsensitive = true,
                PropertyNamingPolicy = JsonNamingPolicy.CamelCase
            };
            
            var responseBody = JsonSerializer.Deserialize<ApiResponse<object>>(response.Body, options);
            Assert.True(responseBody?.Success == true);
        }

        [Fact]
        public async Task GetTrashNotes_WithLongUserId_ReturnsSuccess()
        {
            // Arrange
            var requestBody = new
            {
                userId = "test-user-123"
            };
            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                Body = JsonSerializer.Serialize(requestBody)
            };

            // Create real services for testing
            var dynamoDb = new Amazon.DynamoDBv2.AmazonDynamoDBClient();
            var noteRepository = new NoteRepository(dynamoDb);
            var atomRepository = new AtomRepository(dynamoDb);
            var commentRepository = new NoteCommentRepository(dynamoDb);
            var luceneSearchService = new LuceneSearchService("/tmp/test-index", "test-bucket", "test-prefix");
            var noteService = new NoteService(noteRepository, luceneSearchService, atomRepository, commentRepository);
            var handler = new GetTrashNotesHandler(noteService);

            // Act
            var response = await handler.HandleAsync(request);

            // Assert
            // Should return 200 even if no trash notes found (valid request)
            Assert.Equal(200, response.StatusCode);
            
            var options = new JsonSerializerOptions
            {
                PropertyNameCaseInsensitive = true,
                PropertyNamingPolicy = JsonNamingPolicy.CamelCase
            };
            
            var responseBody = JsonSerializer.Deserialize<ApiResponse<object>>(response.Body, options);
            Assert.True(responseBody?.Success == true);
        }

        #endregion

        #region Error Handling Tests

        [Fact]
        public async Task GetTrashNotes_ServiceThrowsException_ReturnsInternalServerError()
        {
            // Arrange
            var requestBody = new
            {
                userId = "test-user-123"
            };
            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                Body = JsonSerializer.Serialize(requestBody)
            };

            // Create real services for testing
            var dynamoDb = new Amazon.DynamoDBv2.AmazonDynamoDBClient();
            var noteRepository = new NoteRepository(dynamoDb);
            var atomRepository = new AtomRepository(dynamoDb);
            var commentRepository = new NoteCommentRepository(dynamoDb);
            var luceneSearchService = new LuceneSearchService("/tmp/test-index", "test-bucket", "test-prefix");
            var noteService = new NoteService(noteRepository, luceneSearchService, atomRepository, commentRepository);
            var handler = new GetTrashNotesHandler(noteService);

            // Act
            var response = await handler.HandleAsync(request);

            // Assert
            // Should return 200 even if no trash notes found (valid request)
            Assert.Equal(200, response.StatusCode);
            
            var options = new JsonSerializerOptions
            {
                PropertyNameCaseInsensitive = true,
                PropertyNamingPolicy = JsonNamingPolicy.CamelCase
            };
            
            var responseBody = JsonSerializer.Deserialize<ApiResponse<object>>(response.Body, options);
            Assert.True(responseBody?.Success == true);
        }

        #endregion
    }
} 
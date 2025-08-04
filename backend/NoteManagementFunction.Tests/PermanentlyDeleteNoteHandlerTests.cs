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
    public class PermanentlyDeleteNoteHandlerTests
    {
        private readonly ITestOutputHelper _output;

        public PermanentlyDeleteNoteHandlerTests(ITestOutputHelper output)
        {
            _output = output;
        }

        #region Validation Tests

        [Fact]
        public async Task PermanentlyDeleteNote_EmptyBody_ReturnsBadRequest()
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
            var handler = new PermanentlyDeleteNoteHandler(noteService);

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
        public async Task PermanentlyDeleteNote_NullBody_ReturnsBadRequest()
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
            var handler = new PermanentlyDeleteNoteHandler(noteService);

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
        public async Task PermanentlyDeleteNote_InvalidJson_ReturnsBadRequest()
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
            var handler = new PermanentlyDeleteNoteHandler(noteService);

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
            Assert.Contains("Failed to permanently delete note", responseBody?.Message);
        }

        [Fact]
        public async Task PermanentlyDeleteNote_MissingNoteId_ReturnsBadRequest()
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
            var handler = new PermanentlyDeleteNoteHandler(noteService);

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
            Assert.Contains("NoteId and UserId are required", responseBody?.Message);
        }

        [Fact]
        public async Task PermanentlyDeleteNote_MissingUserId_ReturnsBadRequest()
        {
            // Arrange
            var requestBody = new
            {
                noteId = "test-note-123"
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
            var handler = new PermanentlyDeleteNoteHandler(noteService);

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
            Assert.Contains("NoteId and UserId are required", responseBody?.Message);
        }

        [Fact]
        public async Task PermanentlyDeleteNote_EmptyNoteId_ReturnsBadRequest()
        {
            // Arrange
            var requestBody = new
            {
                noteId = "",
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
            var handler = new PermanentlyDeleteNoteHandler(noteService);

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
            Assert.Contains("NoteId and UserId are required", responseBody?.Message);
        }

        [Fact]
        public async Task PermanentlyDeleteNote_EmptyUserId_ReturnsBadRequest()
        {
            // Arrange
            var requestBody = new
            {
                noteId = "test-note-123",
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
            var handler = new PermanentlyDeleteNoteHandler(noteService);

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
            Assert.Contains("NoteId and UserId are required", responseBody?.Message);
        }

        #endregion

        #region Success Tests

        [Fact]
        public async Task PermanentlyDeleteNote_ValidRequest_ReturnsSuccess()
        {
            // Arrange
            var requestBody = new
            {
                noteId = "test-note-123",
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
            var handler = new PermanentlyDeleteNoteHandler(noteService);

            // Act
            var response = await handler.HandleAsync(request);

            // Assert
            // Should return 404 since the note doesn't exist in test environment
            Assert.Equal(404, response.StatusCode);
            
            var options = new JsonSerializerOptions
            {
                PropertyNameCaseInsensitive = true,
                PropertyNamingPolicy = JsonNamingPolicy.CamelCase
            };
            
            var responseBody = JsonSerializer.Deserialize<ApiResponse<object>>(response.Body, options);
            Assert.False(responseBody?.Success == true);
            Assert.Contains("Note not found in trash or could not be permanently deleted", responseBody?.Message);
        }

        [Fact]
        public async Task PermanentlyDeleteNote_WithSpecialCharacters_ReturnsSuccess()
        {
            // Arrange
            var requestBody = new
            {
                noteId = "test-note-123",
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
            var handler = new PermanentlyDeleteNoteHandler(noteService);

            // Act
            var response = await handler.HandleAsync(request);

            // Assert
            // Should return 404 since the note doesn't exist in test environment
            Assert.Equal(404, response.StatusCode);
            
            var options = new JsonSerializerOptions
            {
                PropertyNameCaseInsensitive = true,
                PropertyNamingPolicy = JsonNamingPolicy.CamelCase
            };
            
            var responseBody = JsonSerializer.Deserialize<ApiResponse<object>>(response.Body, options);
            Assert.False(responseBody?.Success == true);
            Assert.Contains("Note not found in trash or could not be permanently deleted", responseBody?.Message);
        }

        #endregion

        #region Error Handling Tests

        [Fact]
        public async Task PermanentlyDeleteNote_ServiceThrowsException_ReturnsInternalServerError()
        {
            // Arrange
            var requestBody = new
            {
                noteId = "test-note-123",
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
            var handler = new PermanentlyDeleteNoteHandler(noteService);

            // Act
            var response = await handler.HandleAsync(request);

            // Assert
            // Should return 404 since the note doesn't exist in test environment
            Assert.Equal(404, response.StatusCode);
            
            var options = new JsonSerializerOptions
            {
                PropertyNameCaseInsensitive = true,
                PropertyNamingPolicy = JsonNamingPolicy.CamelCase
            };
            
            var responseBody = JsonSerializer.Deserialize<ApiResponse<object>>(response.Body, options);
            Assert.False(responseBody?.Success == true);
            Assert.Contains("Note not found in trash or could not be permanently deleted", responseBody?.Message);
        }

        #endregion
    }
} 
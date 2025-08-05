using System;
using System.Collections.Generic;
using System.Threading.Tasks;
using Amazon.DynamoDBv2;
using Amazon.DynamoDBv2.DataModel;
using Amazon.Lambda.APIGatewayEvents;
using Amazon.Lambda.Core;
using Amazon.Lambda.TestUtilities;
using Common.Helpers;
using Common.Models;
using Common.Repositories;
using Common.Requests;
using Common.Responses;
using NoteManagementFunction.Handlers;
using NoteManagementFunction.Services;
using Xunit;

namespace NoteManagementFunction.Tests
{
    public class EditCommentHandlerTest : IDisposable
    {
        private readonly IAmazonDynamoDB _client;
        private readonly DynamoDBContext _dbContext;
        private readonly NoteService _noteService;
        private readonly CommentHandler _commentHandler;
        private readonly ILambdaContext _lambdaContext;
        private readonly string _testNoteId;
        private readonly string _testCommentId;

        public EditCommentHandlerTest()
        {
            // Set environment variables
            Environment.SetEnvironmentVariable("NOTES_TABLE_NAME", "Notes");
            Environment.SetEnvironmentVariable("ATOMS_TABLE_NAME", "Atoms");
            Environment.SetEnvironmentVariable("TABLE_NAME", "NoteComments");
            Environment.SetEnvironmentVariable("JWT_SECRET", "mySuperSecretJwtKey1234567890!@#");

            _client = new AmazonDynamoDBClient(new AmazonDynamoDBConfig
            {
                ServiceURL = "http://localhost:8000"
            });

            _dbContext = new DynamoDBContext(_client);
            _lambdaContext = new TestLambdaContext();

            // Initialize repositories
            var noteRepository = new NoteRepository(_client);
            var atomRepository = new AtomRepository(_client);
            var commentRepository = new NoteCommentRepository(_client);
            var luceneSearchService = new LuceneSearchService("/tmp/test-index", "test-bucket", "test-prefix");

            // Initialize services
            _noteService = new NoteService(noteRepository, luceneSearchService, atomRepository, commentRepository);

            // Initialize handler - using CommentHandler instead of EditCommentHandler
            _commentHandler = new CommentHandler(_noteService);

            _testNoteId = "a3602a62-cfc0-4e3a-a6e4-20ab6f1269f2"; // Real note ID provided by user
            _testCommentId = "5c6dc07d-2ab4-4b7e-9d9e-e8b33791b9c9"; // Real comment ID provided by user
        }

        [Fact]
        public async Task EditComment_ValidRequest_ReturnsSuccessResponse()
        {
            // Arrange
            var request = new UpdateCommentRequest
            {
                Content = "This is an updated comment with meaningful content."
            };

            var apiRequest = new APIGatewayHttpApiV2ProxyRequest
            {
                PathParameters = new Dictionary<string, string>
                {
                    { "commentId", _testCommentId }
                },
                Body = JsonHelper.Serialize(request),
                Headers = new Dictionary<string, string>
                {
                    { "Content-Type", "application/json" },
                    { "Authorization", "Bearer test-token" }
                }
            };

            // Act - using CommentHandler.UpdateComment method
            var response = await _commentHandler.UpdateComment(_testCommentId, apiRequest);

            // Assert
            Assert.NotNull(response);
            Assert.NotNull(response.Body);
            
            if (response.StatusCode == 200)
            {
                var responseBody = JsonHelper.Deserialize<ApiResponse<CommentResponse>>(response.Body);
                Assert.True(responseBody.Success);
                Assert.NotNull(responseBody.Data);
                Assert.Equal(request.Content, responseBody.Data.Content);
                Assert.Equal(_testCommentId, responseBody.Data.CommentId);
            }
            else
            {
                Console.WriteLine($"Error response: {response.Body}");
                Assert.True(false, $"Expected 200 but got {response.StatusCode}: {response.Body}");
            }
        }

        [Fact]
        public async Task EditComment_EmptyContent_ReturnsBadRequest()
        {
            // Arrange
            var request = new UpdateCommentRequest
            {
                Content = ""
            };

            var apiRequest = new APIGatewayHttpApiV2ProxyRequest
            {
                PathParameters = new Dictionary<string, string>
                {
                    { "commentId", _testCommentId }
                },
                Body = JsonHelper.Serialize(request),
                Headers = new Dictionary<string, string>
                {
                    { "Content-Type", "application/json" },
                    { "Authorization", "Bearer test-token" }
                }
            };

            // Act
            var response = await _commentHandler.UpdateComment(_testCommentId, apiRequest);

            // Assert
            Assert.NotNull(response);
            Assert.Equal(400, response.StatusCode);
            Assert.NotNull(response.Body);
            
            var responseBody = JsonHelper.Deserialize<ApiResponse<object>>(response.Body);
            Assert.False(responseBody.Success);
            Assert.Contains("Content", responseBody.Message);
        }

        [Fact]
        public async Task EditComment_NullContent_ReturnsBadRequest()
        {
            // Arrange
            var request = new UpdateCommentRequest
            {
                Content = null
            };

            var apiRequest = new APIGatewayHttpApiV2ProxyRequest
            {
                PathParameters = new Dictionary<string, string>
                {
                    { "commentId", _testCommentId }
                },
                Body = JsonHelper.Serialize(request),
                Headers = new Dictionary<string, string>
                {
                    { "Content-Type", "application/json" },
                    { "Authorization", "Bearer test-token" }
                }
            };

            // Act
            var response = await _commentHandler.UpdateComment(_testCommentId, apiRequest);

            // Assert
            Assert.NotNull(response);
            Assert.Equal(400, response.StatusCode);
            Assert.NotNull(response.Body);
            
            var responseBody = JsonHelper.Deserialize<ApiResponse<object>>(response.Body);
            Assert.False(responseBody.Success);
            Assert.Contains("Content", responseBody.Message);
        }

        [Fact]
        public async Task EditComment_NonExistentCommentId_ReturnsNotFound()
        {
            // Arrange
            var nonExistentCommentId = Guid.NewGuid().ToString();
            var request = new UpdateCommentRequest
            {
                Content = "Updated content"
            };

            var apiRequest = new APIGatewayHttpApiV2ProxyRequest
            {
                PathParameters = new Dictionary<string, string>
                {
                    { "commentId", nonExistentCommentId }
                },
                Body = JsonHelper.Serialize(request),
                Headers = new Dictionary<string, string>
                {
                    { "Content-Type", "application/json" },
                    { "Authorization", "Bearer test-token" }
                }
            };

            // Act
            var response = await _commentHandler.UpdateComment(nonExistentCommentId, apiRequest);

            // Assert
            Assert.NotNull(response);
            Assert.Equal(404, response.StatusCode);
            Assert.NotNull(response.Body);
            
            var responseBody = JsonHelper.Deserialize<ApiResponse<object>>(response.Body);
            Assert.False(responseBody.Success);
            Assert.Contains("not found", responseBody.Message.ToLower());
        }

        [Fact]
        public async Task EditComment_MissingAuthorization_ReturnsUnauthorized()
        {
            // Arrange
            var request = new UpdateCommentRequest
            {
                Content = "Updated content"
            };

            var apiRequest = new APIGatewayHttpApiV2ProxyRequest
            {
                PathParameters = new Dictionary<string, string>
                {
                    { "commentId", _testCommentId }
                },
                Body = JsonHelper.Serialize(request),
                Headers = new Dictionary<string, string>
                {
                    { "Content-Type", "application/json" }
                    // Missing Authorization header
                }
            };

            // Act
            var response = await _commentHandler.UpdateComment(_testCommentId, apiRequest);

            // Assert
            Assert.NotNull(response);
            Assert.Equal(401, response.StatusCode);
            Assert.NotNull(response.Body);
            
            var responseBody = JsonHelper.Deserialize<ApiResponse<object>>(response.Body);
            Assert.False(responseBody.Success);
            Assert.Contains("Authorization", responseBody.Message);
        }

        [Fact]
        public async Task EditComment_InvalidJson_ReturnsBadRequest()
        {
            // Arrange
            var apiRequest = new APIGatewayHttpApiV2ProxyRequest
            {
                PathParameters = new Dictionary<string, string>
                {
                    { "commentId", _testCommentId }
                },
                Body = "{ invalid json }",
                Headers = new Dictionary<string, string>
                {
                    { "Content-Type", "application/json" },
                    { "Authorization", "Bearer test-token" }
                }
            };

            // Act
            var response = await _commentHandler.UpdateComment(_testCommentId, apiRequest);

            // Assert
            Assert.NotNull(response);
            Assert.Equal(400, response.StatusCode);
            Assert.NotNull(response.Body);
            
            var responseBody = JsonHelper.Deserialize<ApiResponse<object>>(response.Body);
            Assert.False(responseBody.Success);
        }

        public void Dispose()
        {
            _client?.Dispose();
            _dbContext?.Dispose();
        }
    }
} 
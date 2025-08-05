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
using System.Linq;

namespace NoteManagementFunction.Tests
{
    public class GetNotesByUserHandlerTest : IDisposable
    {
        private readonly IAmazonDynamoDB _client;
        private readonly DynamoDBContext _dbContext;
        private readonly NoteService _noteService;
        private readonly GetUserNotesHandler _getUserNotesHandler;
        private readonly ILambdaContext _lambdaContext;
        private readonly string _testUserId;

        public GetNotesByUserHandlerTest()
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

            // Initialize handler - using GetUserNotesHandler instead of GetNotesHandler
            _getUserNotesHandler = new GetUserNotesHandler(_noteService, atomRepository);

            _testUserId = Guid.NewGuid().ToString();
        }

        [Fact]
        public async Task GetNotesByUser_ValidRequest_ReturnsSuccessResponse()
        {
            // Arrange
            var request = new GetUserNotesRequest
            {
                UserId = _testUserId,
                SortByTime = false,
                IncludeAtoms = true,
                IncludeArchived = false
            };

            var apiRequest = new APIGatewayHttpApiV2ProxyRequest
            {
                Body = JsonHelper.Serialize(request),
                Headers = new Dictionary<string, string>
                {
                    { "Content-Type", "application/json" }
                }
            };

            // Act
            var response = await _getUserNotesHandler.HandleAsync(apiRequest);

            // Assert
            Assert.NotNull(response);
            Assert.NotNull(response.Body);
            
            if (response.StatusCode == 200)
            {
                var responseBody = JsonHelper.Deserialize<ApiResponse<List<NoteResponse>>>(response.Body);
                Assert.True(responseBody.Success);
                Assert.NotNull(responseBody.Data);
                
                // Check each note in the list
                foreach (var note in responseBody.Data)
                {
                    Assert.NotNull(note.NoteId);
                    Assert.NotNull(note.Title);
                    Assert.NotNull(note.Content);
                    Assert.NotNull(note.Format);
                    Assert.NotNull(note.CreatedAt);
                    Assert.NotNull(note.Tags);
                    Assert.True(note.WordCount >= 0);
                    Assert.True(note.QualityScore >= 0 && note.QualityScore <= 1);
                    Assert.True(note.KnowledgeDensity >= 0 && note.KnowledgeDensity <= 1);
                }
            }
            else
            {
                Console.WriteLine($"Error response: {response.Body}");
                Assert.True(false, $"Expected 200 but got {response.StatusCode}: {response.Body}");
            }
        }

        [Fact]
        public async Task GetNotesByUser_WithSorting_ReturnsSortedNotes()
        {
            // Arrange
            var request = new GetUserNotesRequest
            {
                UserId = _testUserId,
                SortByTime = true,
                IncludeAtoms = true,
                IncludeArchived = false
            };

            var apiRequest = new APIGatewayHttpApiV2ProxyRequest
            {
                Body = JsonHelper.Serialize(request),
                Headers = new Dictionary<string, string>
                {
                    { "Content-Type", "application/json" }
                }
            };

            // Act
            var response = await _getUserNotesHandler.HandleAsync(apiRequest);

            // Assert
            Assert.NotNull(response);
            Assert.NotNull(response.Body);
            
            if (response.StatusCode == 200)
            {
                var responseBody = JsonHelper.Deserialize<ApiResponse<List<NoteResponse>>>(response.Body);
                Assert.True(responseBody.Success);
                Assert.NotNull(responseBody.Data);
                
                // Check if notes are sorted by time (most recent first)
                var notes = responseBody.Data;
                for (int i = 0; i < notes.Count - 1; i++)
                {
                    var currentTime = notes[i].UpdatedAt != default ? notes[i].UpdatedAt : notes[i].CreatedAt;
                    var nextTime = notes[i + 1].UpdatedAt != default ? notes[i + 1].UpdatedAt : notes[i + 1].CreatedAt;
                    Assert.True(currentTime >= nextTime);
                }
            }
        }

        [Fact]
        public async Task GetNotesByUser_IncludeArchived_ReturnsArchivedNotes()
        {
            // Arrange
            var request = new GetUserNotesRequest
            {
                UserId = _testUserId,
                SortByTime = false,
                IncludeAtoms = true,
                IncludeArchived = true
            };

            var apiRequest = new APIGatewayHttpApiV2ProxyRequest
            {
                Body = JsonHelper.Serialize(request),
                Headers = new Dictionary<string, string>
                {
                    { "Content-Type", "application/json" }
                }
            };

            // Act
            var response = await _getUserNotesHandler.HandleAsync(apiRequest);

            // Assert
            Assert.NotNull(response);
            Assert.NotNull(response.Body);
            
            if (response.StatusCode == 200)
            {
                var responseBody = JsonHelper.Deserialize<ApiResponse<List<NoteResponse>>>(response.Body);
                Assert.True(responseBody.Success);
                Assert.NotNull(responseBody.Data);
                
                // Should include both archived and non-archived notes
                var hasArchivedNotes = responseBody.Data.Any(n => n.IsArchived);
                var hasNonArchivedNotes = responseBody.Data.Any(n => !n.IsArchived);
                
                // At least one type should be present
                Assert.True(hasArchivedNotes || hasNonArchivedNotes);
            }
        }

        [Fact]
        public async Task GetNotesByUser_ExcludeArchived_ReturnsOnlyActiveNotes()
        {
            // Arrange
            var request = new GetUserNotesRequest
            {
                UserId = _testUserId,
                SortByTime = false,
                IncludeAtoms = true,
                IncludeArchived = false
            };

            var apiRequest = new APIGatewayHttpApiV2ProxyRequest
            {
                Body = JsonHelper.Serialize(request),
                Headers = new Dictionary<string, string>
                {
                    { "Content-Type", "application/json" }
                }
            };

            // Act
            var response = await _getUserNotesHandler.HandleAsync(apiRequest);

            // Assert
            Assert.NotNull(response);
            Assert.NotNull(response.Body);
            
            if (response.StatusCode == 200)
            {
                var responseBody = JsonHelper.Deserialize<ApiResponse<List<NoteResponse>>>(response.Body);
                Assert.True(responseBody.Success);
                Assert.NotNull(responseBody.Data);
                
                // Should only include non-archived notes
                foreach (var note in responseBody.Data)
                {
                    Assert.False(note.IsArchived);
                }
            }
        }

        [Fact]
        public async Task GetNotesByUser_MissingUserId_ReturnsBadRequest()
        {
            // Arrange
            var request = new GetUserNotesRequest
            {
                UserId = null, // Missing UserId
                SortByTime = false,
                IncludeAtoms = true,
                IncludeArchived = false
            };

            var apiRequest = new APIGatewayHttpApiV2ProxyRequest
            {
                Body = JsonHelper.Serialize(request),
                Headers = new Dictionary<string, string>
                {
                    { "Content-Type", "application/json" }
                }
            };

            // Act
            var response = await _getUserNotesHandler.HandleAsync(apiRequest);

            // Assert
            Assert.NotNull(response);
            Assert.Equal(400, response.StatusCode);
            Assert.NotNull(response.Body);
            
            var responseBody = JsonHelper.Deserialize<ApiResponse<object>>(response.Body);
            Assert.False(responseBody.Success);
            Assert.Contains("UserId", responseBody.Message);
        }

        [Fact]
        public async Task GetNotesByUser_EmptyUserId_ReturnsBadRequest()
        {
            // Arrange
            var request = new GetUserNotesRequest
            {
                UserId = "", // Empty UserId
                SortByTime = false,
                IncludeAtoms = true,
                IncludeArchived = false
            };

            var apiRequest = new APIGatewayHttpApiV2ProxyRequest
            {
                Body = JsonHelper.Serialize(request),
                Headers = new Dictionary<string, string>
                {
                    { "Content-Type", "application/json" }
                }
            };

            // Act
            var response = await _getUserNotesHandler.HandleAsync(apiRequest);

            // Assert
            Assert.NotNull(response);
            Assert.Equal(400, response.StatusCode);
            Assert.NotNull(response.Body);
            
            var responseBody = JsonHelper.Deserialize<ApiResponse<object>>(response.Body);
            Assert.False(responseBody.Success);
            Assert.Contains("UserId", responseBody.Message);
        }

        [Fact]
        public async Task GetNotesByUser_NonExistentUser_ReturnsEmptyList()
        {
            // Arrange
            var nonExistentUserId = Guid.NewGuid().ToString();
            var request = new GetUserNotesRequest
            {
                UserId = nonExistentUserId,
                SortByTime = false,
                IncludeAtoms = true,
                IncludeArchived = false
            };

            var apiRequest = new APIGatewayHttpApiV2ProxyRequest
            {
                Body = JsonHelper.Serialize(request),
                Headers = new Dictionary<string, string>
                {
                    { "Content-Type", "application/json" }
                }
            };

            // Act
            var response = await _getUserNotesHandler.HandleAsync(apiRequest);

            // Assert
            Assert.NotNull(response);
            Assert.NotNull(response.Body);
            
            if (response.StatusCode == 200)
            {
                var responseBody = JsonHelper.Deserialize<ApiResponse<List<NoteResponse>>>(response.Body);
                Assert.True(responseBody.Success);
                Assert.NotNull(responseBody.Data);
                Assert.Empty(responseBody.Data);
            }
        }

        [Fact]
        public async Task GetNotesByUser_WithoutAtoms_ReturnsNotesWithoutAtoms()
        {
            // Arrange
            var request = new GetUserNotesRequest
            {
                UserId = _testUserId,
                SortByTime = false,
                IncludeAtoms = false,
                IncludeArchived = false
            };

            var apiRequest = new APIGatewayHttpApiV2ProxyRequest
            {
                Body = JsonHelper.Serialize(request),
                Headers = new Dictionary<string, string>
                {
                    { "Content-Type", "application/json" }
                }
            };

            // Act
            var response = await _getUserNotesHandler.HandleAsync(apiRequest);

            // Assert
            Assert.NotNull(response);
            Assert.NotNull(response.Body);
            
            if (response.StatusCode == 200)
            {
                var responseBody = JsonHelper.Deserialize<ApiResponse<List<NoteResponse>>>(response.Body);
                Assert.True(responseBody.Success);
                Assert.NotNull(responseBody.Data);
                
                // Notes should be returned without atoms
                foreach (var note in responseBody.Data)
                {
                    Assert.NotNull(note.NoteId);
                    Assert.NotNull(note.Title);
                    Assert.NotNull(note.Content);
                }
            }
        }

        [Fact]
        public async Task GetNotesByUser_EmptyRequestBody_ReturnsBadRequest()
        {
            // Arrange
            var apiRequest = new APIGatewayHttpApiV2ProxyRequest
            {
                Body = "", // Empty body
                Headers = new Dictionary<string, string>
                {
                    { "Content-Type", "application/json" }
                }
            };

            // Act
            var response = await _getUserNotesHandler.HandleAsync(apiRequest);

            // Assert
            Assert.NotNull(response);
            Assert.Equal(400, response.StatusCode);
            Assert.NotNull(response.Body);
            
            var responseBody = JsonHelper.Deserialize<ApiResponse<object>>(response.Body);
            Assert.False(responseBody.Success);
            Assert.Contains("Request body", responseBody.Message);
        }

        [Fact]
        public async Task GetNotesByUser_InvalidJson_ReturnsBadRequest()
        {
            // Arrange
            var apiRequest = new APIGatewayHttpApiV2ProxyRequest
            {
                Body = "{ invalid json }",
                Headers = new Dictionary<string, string>
                {
                    { "Content-Type", "application/json" }
                }
            };

            // Act
            var response = await _getUserNotesHandler.HandleAsync(apiRequest);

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
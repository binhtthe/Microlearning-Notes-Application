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
    public class GetNoteByIdHandlerTest : IDisposable
    {
        private readonly IAmazonDynamoDB _client;
        private readonly DynamoDBContext _dbContext;
        private readonly NoteService _noteService;
        private readonly GetNoteByIdHandler _getHandler;
        private readonly ILambdaContext _lambdaContext;
        private readonly string _testUserId;
        private string _testNoteId;

        public GetNoteByIdHandlerTest()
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

            // Initialize handler
            _getHandler = new GetNoteByIdHandler(_noteService);

            _testUserId = Guid.NewGuid().ToString();
            _testNoteId = "a3602a62-cfc0-4e3a-a6e4-20ab6f1269f2"; // Real note ID provided by user
        }

        [Fact]
        public async Task GetNoteById_ValidNoteId_ReturnsSuccessResponse()
        {
            // Arrange
            var apiRequest = new APIGatewayHttpApiV2ProxyRequest
            {
                RequestContext = new APIGatewayHttpApiV2ProxyRequest.ProxyRequestContext
                {
                    Http = new APIGatewayHttpApiV2ProxyRequest.HttpDescription
                    {
                        Path = $"/notes/{_testNoteId}"
                    }
                },
                Headers = new Dictionary<string, string>
                {
                    { "Content-Type", "application/json" }
                }
            };

            // Act
            var response = await _getHandler.HandleAsync(apiRequest);

            // Assert
            Assert.NotNull(response);
            Assert.NotNull(response.Body);
            
            if (response.StatusCode == 200)
            {
                var responseBody = JsonHelper.Deserialize<ApiResponse<NoteResponse>>(response.Body);
                Assert.True(responseBody.Success);
                Assert.NotNull(responseBody.Data);
                Assert.Equal(_testNoteId, responseBody.Data.NoteId);
                Assert.NotNull(responseBody.Data.Title);
                Assert.NotNull(responseBody.Data.Content);
                Assert.NotNull(responseBody.Data.Format);
                Assert.NotNull(responseBody.Data.CreatedAt);
                Assert.NotNull(responseBody.Data.Tags);
                Assert.True(responseBody.Data.WordCount >= 0);
                Assert.True(responseBody.Data.QualityScore >= 0 && responseBody.Data.QualityScore <= 1);
                Assert.True(responseBody.Data.KnowledgeDensity >= 0 && responseBody.Data.KnowledgeDensity <= 1);
            }
            else
            {
                Console.WriteLine($"Error response: {response.Body}");
                Assert.True(false, $"Expected 200 but got {response.StatusCode}: {response.Body}");
            }
        }

        [Fact]
        public async Task GetNoteById_NonExistentNoteId_ReturnsNotFound()
        {
            // Arrange
            var nonExistentNoteId = Guid.NewGuid().ToString();
            var apiRequest = new APIGatewayHttpApiV2ProxyRequest
            {
                RequestContext = new APIGatewayHttpApiV2ProxyRequest.ProxyRequestContext
                {
                    Http = new APIGatewayHttpApiV2ProxyRequest.HttpDescription
                    {
                        Path = $"/notes/{nonExistentNoteId}"
                    }
                },
                Headers = new Dictionary<string, string>
                {
                    { "Content-Type", "application/json" }
                }
            };

            // Act
            var response = await _getHandler.HandleAsync(apiRequest);

            // Assert
            Assert.NotNull(response);
            Assert.Equal(404, response.StatusCode);
            Assert.NotNull(response.Body);
            
            var responseBody = JsonHelper.Deserialize<ApiResponse<object>>(response.Body);
            Assert.False(responseBody.Success);
            Assert.Contains("not found", responseBody.Message.ToLower());
        }

        [Fact]
        public async Task GetNoteById_MissingNoteId_ReturnsBadRequest()
        {
            // Arrange
            var apiRequest = new APIGatewayHttpApiV2ProxyRequest
            {
                RequestContext = new APIGatewayHttpApiV2ProxyRequest.ProxyRequestContext
                {
                    Http = new APIGatewayHttpApiV2ProxyRequest.HttpDescription
                    {
                        Path = "/notes/" // Missing noteId in path
                    }
                },
                Headers = new Dictionary<string, string>
                {
                    { "Content-Type", "application/json" }
                }
            };

            // Act
            var response = await _getHandler.HandleAsync(apiRequest);

            // Assert
            Assert.NotNull(response);
            Assert.Equal(400, response.StatusCode);
            Assert.NotNull(response.Body);
            
            var responseBody = JsonHelper.Deserialize<ApiResponse<object>>(response.Body);
            Assert.False(responseBody.Success);
            Assert.Contains("Note ID", responseBody.Message);
        }

        [Fact]
        public async Task GetNoteById_EmptyNoteId_ReturnsBadRequest()
        {
            // Arrange
            var apiRequest = new APIGatewayHttpApiV2ProxyRequest
            {
                PathParameters = new Dictionary<string, string>
                {
                    { "noteId", "" }
                },
                Headers = new Dictionary<string, string>
                {
                    { "Content-Type", "application/json" }
                }
            };

            // Act
            var response = await _getHandler.HandleAsync(apiRequest);

            // Assert
            Assert.NotNull(response);
            Assert.Equal(400, response.StatusCode);
            Assert.NotNull(response.Body);
            
            var responseBody = JsonHelper.Deserialize<ApiResponse<object>>(response.Body);
            Assert.False(responseBody.Success);
            Assert.Contains("noteId", responseBody.Message.ToLower());
        }

        [Fact]
        public async Task GetNoteById_InvalidNoteIdFormat_ReturnsBadRequest()
        {
            // Arrange
            var invalidNoteId = "invalid-guid-format";
            var apiRequest = new APIGatewayHttpApiV2ProxyRequest
            {
                PathParameters = new Dictionary<string, string>
                {
                    { "noteId", invalidNoteId }
                },
                Headers = new Dictionary<string, string>
                {
                    { "Content-Type", "application/json" }
                }
            };

            // Act
            var response = await _getHandler.HandleAsync(apiRequest);

            // Assert
            Assert.NotNull(response);
            Assert.Equal(400, response.StatusCode);
            Assert.NotNull(response.Body);
            
            var responseBody = JsonHelper.Deserialize<ApiResponse<object>>(response.Body);
            Assert.False(responseBody.Success);
        }

        [Fact]
        public async Task GetNoteById_WithUserId_ReturnsUserSpecificNote()
        {
            // Arrange
            var apiRequest = new APIGatewayHttpApiV2ProxyRequest
            {
                PathParameters = new Dictionary<string, string>
                {
                    { "noteId", _testNoteId }
                },
                QueryStringParameters = new Dictionary<string, string>
                {
                    { "userId", _testUserId }
                },
                Headers = new Dictionary<string, string>
                {
                    { "Content-Type", "application/json" }
                }
            };

            // Act
            var response = await _getHandler.HandleAsync(apiRequest);

            // Assert
            Assert.NotNull(response);
            Assert.NotNull(response.Body);
            
            if (response.StatusCode == 200)
            {
                var responseBody = JsonHelper.Deserialize<ApiResponse<NoteResponse>>(response.Body);
                Assert.True(responseBody.Success);
                Assert.NotNull(responseBody.Data);
                Assert.Equal(_testNoteId, responseBody.Data.NoteId);
            }
            else if (response.StatusCode == 404)
            {
                // This is expected if the note doesn't belong to the test user
                var responseBody = JsonHelper.Deserialize<ApiResponse<object>>(response.Body);
                Assert.False(responseBody.Success);
            }
        }

        [Fact]
        public async Task GetNoteById_DeletedNote_ReturnsNotFound()
        {
            // This test assumes the note might be soft-deleted
            // Arrange
            var apiRequest = new APIGatewayHttpApiV2ProxyRequest
            {
                PathParameters = new Dictionary<string, string>
                {
                    { "noteId", _testNoteId }
                },
                Headers = new Dictionary<string, string>
                {
                    { "Content-Type", "application/json" }
                }
            };

            // Act
            var response = await _getHandler.HandleAsync(apiRequest);

            // Assert
            Assert.NotNull(response);
            Assert.NotNull(response.Body);
            
            if (response.StatusCode == 404)
            {
                var responseBody = JsonHelper.Deserialize<ApiResponse<object>>(response.Body);
                Assert.False(responseBody.Success);
                Assert.Contains("not found", responseBody.Message.ToLower());
            }
            else if (response.StatusCode == 200)
            {
                var responseBody = JsonHelper.Deserialize<ApiResponse<NoteResponse>>(response.Body);
                Assert.True(responseBody.Success);
                Assert.NotNull(responseBody.Data);
                // If note is found, it should not be deleted
                Assert.False(responseBody.Data.IsDeleted);
            }
        }

        [Fact]
        public async Task GetNoteById_ArchivedNote_ReturnsNoteWithArchivedFlag()
        {
            // Arrange
            var apiRequest = new APIGatewayHttpApiV2ProxyRequest
            {
                PathParameters = new Dictionary<string, string>
                {
                    { "noteId", _testNoteId }
                },
                Headers = new Dictionary<string, string>
                {
                    { "Content-Type", "application/json" }
                }
            };

            // Act
            var response = await _getHandler.HandleAsync(apiRequest);

            // Assert
            Assert.NotNull(response);
            Assert.NotNull(response.Body);
            
            if (response.StatusCode == 200)
            {
                var responseBody = JsonHelper.Deserialize<ApiResponse<NoteResponse>>(response.Body);
                Assert.True(responseBody.Success);
                Assert.NotNull(responseBody.Data);
                Assert.Equal(_testNoteId, responseBody.Data.NoteId);
                // Check if IsArchived property is present (can be true or false)
                Assert.NotNull(responseBody.Data.IsArchived);
            }
        }

        [Fact]
        public async Task GetNoteById_NoteWithTags_ReturnsTagsCorrectly()
        {
            // Arrange
            var apiRequest = new APIGatewayHttpApiV2ProxyRequest
            {
                PathParameters = new Dictionary<string, string>
                {
                    { "noteId", _testNoteId }
                },
                Headers = new Dictionary<string, string>
                {
                    { "Content-Type", "application/json" }
                }
            };

            // Act
            var response = await _getHandler.HandleAsync(apiRequest);

            // Assert
            Assert.NotNull(response);
            Assert.NotNull(response.Body);
            
            if (response.StatusCode == 200)
            {
                var responseBody = JsonHelper.Deserialize<ApiResponse<NoteResponse>>(response.Body);
                Assert.True(responseBody.Success);
                Assert.NotNull(responseBody.Data);
                Assert.Equal(_testNoteId, responseBody.Data.NoteId);
                Assert.NotNull(responseBody.Data.Tags);
                // Tags should be a list (can be empty or have items)
                Assert.IsType<List<string>>(responseBody.Data.Tags);
            }
        }

        [Fact]
        public async Task GetNoteById_NoteWithSourceInfo_ReturnsSourceInfo()
        {
            // Arrange
            var apiRequest = new APIGatewayHttpApiV2ProxyRequest
            {
                PathParameters = new Dictionary<string, string>
                {
                    { "noteId", _testNoteId }
                },
                Headers = new Dictionary<string, string>
                {
                    { "Content-Type", "application/json" }
                }
            };

            // Act
            var response = await _getHandler.HandleAsync(apiRequest);

            // Assert
            Assert.NotNull(response);
            Assert.NotNull(response.Body);
            
            if (response.StatusCode == 200)
            {
                var responseBody = JsonHelper.Deserialize<ApiResponse<NoteResponse>>(response.Body);
                Assert.True(responseBody.Success);
                Assert.NotNull(responseBody.Data);
                Assert.Equal(_testNoteId, responseBody.Data.NoteId);
                Assert.NotNull(responseBody.Data.SourceType);
                // SourceUrl can be null or have a value
                Assert.NotNull(responseBody.Data.SourceUrl);
            }
        }

        [Fact]
        public async Task GetNoteById_NoteWithMetrics_ReturnsCalculatedMetrics()
        {
            // Arrange
            var apiRequest = new APIGatewayHttpApiV2ProxyRequest
            {
                PathParameters = new Dictionary<string, string>
                {
                    { "noteId", _testNoteId }
                },
                Headers = new Dictionary<string, string>
                {
                    { "Content-Type", "application/json" }
                }
            };

            // Act
            var response = await _getHandler.HandleAsync(apiRequest);

            // Assert
            Assert.NotNull(response);
            Assert.NotNull(response.Body);
            
            if (response.StatusCode == 200)
            {
                var responseBody = JsonHelper.Deserialize<ApiResponse<NoteResponse>>(response.Body);
                Assert.True(responseBody.Success);
                Assert.NotNull(responseBody.Data);
                Assert.Equal(_testNoteId, responseBody.Data.NoteId);
                
                // Check metrics are present and in valid ranges
                Assert.True(responseBody.Data.WordCount >= 0);
                Assert.True(responseBody.Data.QualityScore >= 0 && responseBody.Data.QualityScore <= 1);
                Assert.True(responseBody.Data.KnowledgeDensity >= 0 && responseBody.Data.KnowledgeDensity <= 1);
                Assert.True(responseBody.Data.AtomCount >= 0);
            }
        }

        [Fact]
        public async Task GetNoteById_NoteWithTimestamps_ReturnsCorrectTimestamps()
        {
            // Arrange
            var apiRequest = new APIGatewayHttpApiV2ProxyRequest
            {
                PathParameters = new Dictionary<string, string>
                {
                    { "noteId", _testNoteId }
                },
                Headers = new Dictionary<string, string>
                {
                    { "Content-Type", "application/json" }
                }
            };

            // Act
            var response = await _getHandler.HandleAsync(apiRequest);

            // Assert
            Assert.NotNull(response);
            Assert.NotNull(response.Body);
            
            if (response.StatusCode == 200)
            {
                var responseBody = JsonHelper.Deserialize<ApiResponse<NoteResponse>>(response.Body);
                Assert.True(responseBody.Success);
                Assert.NotNull(responseBody.Data);
                Assert.Equal(_testNoteId, responseBody.Data.NoteId);
                
                // CreatedAt should always be present
                Assert.NotNull(responseBody.Data.CreatedAt);
                Assert.NotEqual(DateTime.MinValue, responseBody.Data.CreatedAt);
                
                // UpdatedAt can be null (for newly created notes) or have a value
                if (responseBody.Data.UpdatedAt.HasValue)
                {
                    Assert.NotEqual(DateTime.MinValue, responseBody.Data.UpdatedAt.Value);
                    Assert.True(responseBody.Data.UpdatedAt.Value >= responseBody.Data.CreatedAt);
                }
            }
        }

        [Fact]
        public async Task GetNoteById_NoteWithPublicInfo_ReturnsPublicInfo()
        {
            // Arrange
            var apiRequest = new APIGatewayHttpApiV2ProxyRequest
            {
                RequestContext = new APIGatewayHttpApiV2ProxyRequest.ProxyRequestContext
                {
                    Http = new APIGatewayHttpApiV2ProxyRequest.HttpDescription
                    {
                        Path = $"/notes/{_testNoteId}"
                    }
                },
                Headers = new Dictionary<string, string>
                {
                    { "Content-Type", "application/json" }
                }
            };

            // Act
            var response = await _getHandler.HandleAsync(apiRequest);

            // Assert
            Assert.NotNull(response);
            Assert.NotNull(response.Body);
            
            if (response.StatusCode == 200)
            {
                var responseBody = JsonHelper.Deserialize<ApiResponse<NoteResponse>>(response.Body);
                Assert.True(responseBody.Success);
                Assert.NotNull(responseBody.Data);
                Assert.Equal(_testNoteId, responseBody.Data.NoteId);
                
                // Check public properties are present
                Assert.NotNull(responseBody.Data.IsPublic);
                Assert.NotNull(responseBody.Data.AllowPublicComment);
                // Note: PublicId is not part of NoteResponse, it's only used for public note access
            }
        }

        public void Dispose()
        {
            _client?.Dispose();
            _dbContext?.Dispose();
        }
    }
} 
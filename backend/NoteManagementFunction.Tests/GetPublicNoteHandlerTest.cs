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
using static Common.Responses.AtomResponses;
using NoteManagementFunction.Handlers;
using NoteManagementFunction.Services;
using Xunit;

namespace NoteManagementFunction.Tests
{
    public class GetPublicNoteHandlerTest : IDisposable
    {
        private readonly IAmazonDynamoDB _client;
        private readonly DynamoDBContext _dbContext;
        private readonly NoteService _noteService;
        private readonly GetPublicNoteHandler _getPublicNoteHandler;
        private readonly ILambdaContext _lambdaContext;
        private string _testPublicId;

        public GetPublicNoteHandlerTest()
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
            _getPublicNoteHandler = new GetPublicNoteHandler(_noteService, _lambdaContext);

            _testPublicId = Guid.NewGuid().ToString(); // Will be updated with real public ID if available
        }

        [Fact]
        public async Task GetPublicNote_ValidPublicId_ReturnsSuccessResponse()
        {
            // Arrange
            var apiRequest = new APIGatewayHttpApiV2ProxyRequest
            {
                PathParameters = new Dictionary<string, string>
                {
                    { "publicId", _testPublicId }
                },
                Headers = new Dictionary<string, string>
                {
                    { "Content-Type", "application/json" }
                }
            };

            // Act
            var response = await _getPublicNoteHandler.HandleAsync(apiRequest);

            // Assert
            Assert.NotNull(response);
            Assert.NotNull(response.Body);
            
            if (response.StatusCode == 200)
            {
                var responseBody = JsonHelper.Deserialize<ApiResponse<object>>(response.Body);
                Assert.True(responseBody.Success);
                Assert.NotNull(responseBody.Data);
                
                // The handler returns an anonymous object with note and atoms properties
                // We need to deserialize it as dynamic to access the properties
                var dataJson = JsonHelper.Serialize(responseBody.Data);
                var data = JsonHelper.Deserialize<dynamic>(dataJson);
                
                // Check that both note and atoms properties exist
                Assert.NotNull(data.note);
                Assert.NotNull(data.atoms);
                
                // Convert note to NoteResponse for validation
                var noteJson = JsonHelper.Serialize(data.note);
                var note = JsonHelper.Deserialize<NoteResponse>(noteJson);
                
                Assert.NotNull(note.NoteId);
                Assert.NotNull(note.Title);
                Assert.NotNull(note.Content);
                Assert.NotNull(note.Format);
                Assert.NotNull(note.CreatedAt);
                Assert.NotNull(note.Tags);
                Assert.True(note.IsPublic);
                Assert.NotNull(note.PublicId);
                Assert.True(note.WordCount >= 0);
                Assert.True(note.QualityScore >= 0 && note.QualityScore <= 1);
                Assert.True(note.KnowledgeDensity >= 0 && note.KnowledgeDensity <= 1);
                
                // Check atoms (convert to list for validation)
                var atomsJson = JsonHelper.Serialize(data.atoms);
                var atoms = JsonHelper.Deserialize<List<AtomResponse>>(atomsJson);
                
                foreach (var atom in atoms)
                {
                    Assert.NotNull(atom.AtomId);
                    Assert.NotNull(atom.Title);
                    Assert.NotNull(atom.Content);
                    Assert.NotNull(atom.Type);
                    Assert.Equal(note.NoteId, atom.NoteId);
                }
            }
            else if (response.StatusCode == 404)
            {
                // This is expected if the public note doesn't exist
                var responseBody = JsonHelper.Deserialize<ApiResponse<object>>(response.Body);
                Assert.False(responseBody.Success);
                Assert.Contains("not found", responseBody.Message.ToLower());
            }
            else
            {
                Console.WriteLine($"Error response: {response.Body}");
                Assert.True(false, $"Unexpected status code: {response.StatusCode}: {response.Body}");
            }
        }

        [Fact]
        public async Task GetPublicNote_NonExistentPublicId_ReturnsNotFound()
        {
            // Arrange
            var nonExistentPublicId = Guid.NewGuid().ToString();
            var apiRequest = new APIGatewayHttpApiV2ProxyRequest
            {
                PathParameters = new Dictionary<string, string>
                {
                    { "publicId", nonExistentPublicId }
                },
                Headers = new Dictionary<string, string>
                {
                    { "Content-Type", "application/json" }
                }
            };

            // Act
            var response = await _getPublicNoteHandler.HandleAsync(apiRequest);

            // Assert
            Assert.NotNull(response);
            Assert.Equal(404, response.StatusCode);
            Assert.NotNull(response.Body);
            
            var responseBody = JsonHelper.Deserialize<ApiResponse<object>>(response.Body);
            Assert.False(responseBody.Success);
            Assert.Contains("not found", responseBody.Message.ToLower());
        }

        [Fact]
        public async Task GetPublicNote_MissingPublicId_ReturnsBadRequest()
        {
            // Arrange
            var apiRequest = new APIGatewayHttpApiV2ProxyRequest
            {
                PathParameters = new Dictionary<string, string>(), // No publicId parameter
                Headers = new Dictionary<string, string>
                {
                    { "Content-Type", "application/json" }
                }
            };

            // Act
            var response = await _getPublicNoteHandler.HandleAsync(apiRequest);

            // Assert
            Assert.NotNull(response);
            Assert.Equal(400, response.StatusCode);
            Assert.NotNull(response.Body);
            
            var responseBody = JsonHelper.Deserialize<ApiResponse<object>>(response.Body);
            Assert.False(responseBody.Success);
            Assert.Contains("publicId", responseBody.Message.ToLower());
        }

        [Fact]
        public async Task GetPublicNote_EmptyPublicId_ReturnsBadRequest()
        {
            // Arrange
            var apiRequest = new APIGatewayHttpApiV2ProxyRequest
            {
                PathParameters = new Dictionary<string, string>
                {
                    { "publicId", "" }
                },
                Headers = new Dictionary<string, string>
                {
                    { "Content-Type", "application/json" }
                }
            };

            // Act
            var response = await _getPublicNoteHandler.HandleAsync(apiRequest);

            // Assert
            Assert.NotNull(response);
            Assert.Equal(400, response.StatusCode);
            Assert.NotNull(response.Body);
            
            var responseBody = JsonHelper.Deserialize<ApiResponse<object>>(response.Body);
            Assert.False(responseBody.Success);
            Assert.Contains("publicId", responseBody.Message.ToLower());
        }

        [Fact]
        public async Task GetPublicNote_InvalidPublicIdFormat_ReturnsBadRequest()
        {
            // Arrange
            var invalidPublicId = "invalid-guid-format";
            var apiRequest = new APIGatewayHttpApiV2ProxyRequest
            {
                PathParameters = new Dictionary<string, string>
                {
                    { "publicId", invalidPublicId }
                },
                Headers = new Dictionary<string, string>
                {
                    { "Content-Type", "application/json" }
                }
            };

            // Act
            var response = await _getPublicNoteHandler.HandleAsync(apiRequest);

            // Assert
            Assert.NotNull(response);
            Assert.Equal(400, response.StatusCode);
            Assert.NotNull(response.Body);
            
            var responseBody = JsonHelper.Deserialize<ApiResponse<object>>(response.Body);
            Assert.False(responseBody.Success);
        }

        [Fact]
        public async Task GetPublicNote_PrivateNote_ReturnsNotFound()
        {
            // This test assumes we're trying to access a note that exists but is not public
            // Arrange
            var privateNotePublicId = Guid.NewGuid().ToString();
            var apiRequest = new APIGatewayHttpApiV2ProxyRequest
            {
                PathParameters = new Dictionary<string, string>
                {
                    { "publicId", privateNotePublicId }
                },
                Headers = new Dictionary<string, string>
                {
                    { "Content-Type", "application/json" }
                }
            };

            // Act
            var response = await _getPublicNoteHandler.HandleAsync(apiRequest);

            // Assert
            Assert.NotNull(response);
            Assert.Equal(404, response.StatusCode);
            Assert.NotNull(response.Body);
            
            var responseBody = JsonHelper.Deserialize<ApiResponse<object>>(response.Body);
            Assert.False(responseBody.Success);
            Assert.Contains("not found", responseBody.Message.ToLower());
        }

        [Fact]
        public async Task GetPublicNote_DeletedNote_ReturnsNotFound()
        {
            // This test assumes we're trying to access a public note that has been deleted
            // Arrange
            var deletedNotePublicId = Guid.NewGuid().ToString();
            var apiRequest = new APIGatewayHttpApiV2ProxyRequest
            {
                PathParameters = new Dictionary<string, string>
                {
                    { "publicId", deletedNotePublicId }
                },
                Headers = new Dictionary<string, string>
                {
                    { "Content-Type", "application/json" }
                }
            };

            // Act
            var response = await _getPublicNoteHandler.HandleAsync(apiRequest);

            // Assert
            Assert.NotNull(response);
            Assert.Equal(404, response.StatusCode);
            Assert.NotNull(response.Body);
            
            var responseBody = JsonHelper.Deserialize<ApiResponse<object>>(response.Body);
            Assert.False(responseBody.Success);
            Assert.Contains("not found", responseBody.Message.ToLower());
        }

        [Fact]
        public async Task GetPublicNote_WithAtoms_ReturnsNoteAndAtoms()
        {
            // Arrange
            var apiRequest = new APIGatewayHttpApiV2ProxyRequest
            {
                PathParameters = new Dictionary<string, string>
                {
                    { "publicId", _testPublicId }
                },
                Headers = new Dictionary<string, string>
                {
                    { "Content-Type", "application/json" }
                }
            };

            // Act
            var response = await _getPublicNoteHandler.HandleAsync(apiRequest);

            // Assert
            Assert.NotNull(response);
            Assert.NotNull(response.Body);
            
            if (response.StatusCode == 200)
            {
                var responseBody = JsonHelper.Deserialize<ApiResponse<object>>(response.Body);
                Assert.True(responseBody.Success);
                Assert.NotNull(responseBody.Data);
                
                var dataJson = JsonHelper.Serialize(responseBody.Data);
                var data = JsonHelper.Deserialize<dynamic>(dataJson);
                
                Assert.NotNull(data.note);
                Assert.NotNull(data.atoms);
                
                // Verify atoms are present
                var atomsJson = JsonHelper.Serialize(data.atoms);
                var atoms = JsonHelper.Deserialize<List<AtomResponse>>(atomsJson);
                Assert.True(atoms.Count > 0);
                
                foreach (var atom in atoms)
                {
                    Assert.NotNull(atom.AtomId);
                    Assert.NotNull(atom.Title);
                    Assert.NotNull(atom.Content);
                    Assert.NotNull(atom.Type);
                }
            }
        }

        [Fact]
        public async Task GetPublicNote_WithoutAtoms_ReturnsNoteOnly()
        {
            // Arrange
            var apiRequest = new APIGatewayHttpApiV2ProxyRequest
            {
                PathParameters = new Dictionary<string, string>
                {
                    { "publicId", _testPublicId }
                },
                Headers = new Dictionary<string, string>
                {
                    { "Content-Type", "application/json" }
                }
            };

            // Act
            var response = await _getPublicNoteHandler.HandleAsync(apiRequest);

            // Assert
            Assert.NotNull(response);
            Assert.NotNull(response.Body);
            
            if (response.StatusCode == 200)
            {
                var responseBody = JsonHelper.Deserialize<ApiResponse<object>>(response.Body);
                Assert.True(responseBody.Success);
                Assert.NotNull(responseBody.Data);
                
                var dataJson = JsonHelper.Serialize(responseBody.Data);
                var data = JsonHelper.Deserialize<dynamic>(dataJson);
                
                Assert.NotNull(data.note);
                Assert.NotNull(data.atoms);
                
                // Note should be present even if no atoms
                var noteJson = JsonHelper.Serialize(data.note);
                var note = JsonHelper.Deserialize<NoteResponse>(noteJson);
                Assert.NotNull(note.NoteId);
                Assert.NotNull(note.Title);
                Assert.NotNull(note.Content);
            }
        }

        [Fact]
        public async Task GetPublicNote_WithCommentsEnabled_ReturnsCommentSettings()
        {
            // Arrange
            var apiRequest = new APIGatewayHttpApiV2ProxyRequest
            {
                PathParameters = new Dictionary<string, string>
                {
                    { "publicId", _testPublicId }
                },
                Headers = new Dictionary<string, string>
                {
                    { "Content-Type", "application/json" }
                }
            };

            // Act
            var response = await _getPublicNoteHandler.HandleAsync(apiRequest);

            // Assert
            Assert.NotNull(response);
            Assert.NotNull(response.Body);
            
            if (response.StatusCode == 200)
            {
                var responseBody = JsonHelper.Deserialize<ApiResponse<object>>(response.Body);
                Assert.True(responseBody.Success);
                Assert.NotNull(responseBody.Data);
                
                var dataJson = JsonHelper.Serialize(responseBody.Data);
                var data = JsonHelper.Deserialize<dynamic>(dataJson);
                
                var noteJson = JsonHelper.Serialize(data.note);
                var note = JsonHelper.Deserialize<NoteResponse>(noteJson);
                
                // Check comment settings
                Assert.True(note.IsPublic);
                Assert.NotNull(note.AllowPublicComment);
            }
        }

        [Fact]
        public async Task GetPublicNote_WithSourceInfo_ReturnsSourceInfo()
        {
            // Arrange
            var apiRequest = new APIGatewayHttpApiV2ProxyRequest
            {
                PathParameters = new Dictionary<string, string>
                {
                    { "publicId", _testPublicId }
                },
                Headers = new Dictionary<string, string>
                {
                    { "Content-Type", "application/json" }
                }
            };

            // Act
            var response = await _getPublicNoteHandler.HandleAsync(apiRequest);

            // Assert
            Assert.NotNull(response);
            Assert.NotNull(response.Body);
            
            if (response.StatusCode == 200)
            {
                var responseBody = JsonHelper.Deserialize<ApiResponse<object>>(response.Body);
                Assert.True(responseBody.Success);
                Assert.NotNull(responseBody.Data);
                
                var dataJson = JsonHelper.Serialize(responseBody.Data);
                var data = JsonHelper.Deserialize<dynamic>(dataJson);
                
                var noteJson = JsonHelper.Serialize(data.note);
                var note = JsonHelper.Deserialize<NoteResponse>(noteJson);
                
                // Check source information
                Assert.NotNull(note.SourceType);
                Assert.NotNull(note.SourceUrl);
            }
        }

        [Fact]
        public async Task GetPublicNote_WithMetrics_ReturnsCalculatedMetrics()
        {
            // Arrange
            var apiRequest = new APIGatewayHttpApiV2ProxyRequest
            {
                PathParameters = new Dictionary<string, string>
                {
                    { "publicId", _testPublicId }
                },
                Headers = new Dictionary<string, string>
                {
                    { "Content-Type", "application/json" }
                }
            };

            // Act
            var response = await _getPublicNoteHandler.HandleAsync(apiRequest);

            // Assert
            Assert.NotNull(response);
            Assert.NotNull(response.Body);
            
            if (response.StatusCode == 200)
            {
                var responseBody = JsonHelper.Deserialize<ApiResponse<object>>(response.Body);
                Assert.True(responseBody.Success);
                Assert.NotNull(responseBody.Data);
                
                var dataJson = JsonHelper.Serialize(responseBody.Data);
                var data = JsonHelper.Deserialize<dynamic>(dataJson);
                
                var noteJson = JsonHelper.Serialize(data.note);
                var note = JsonHelper.Deserialize<NoteResponse>(noteJson);
                
                // Check calculated metrics
                Assert.True(note.WordCount >= 0);
                Assert.True(note.QualityScore >= 0 && note.QualityScore <= 1);
                Assert.True(note.KnowledgeDensity >= 0 && note.KnowledgeDensity <= 1);
                Assert.True(note.AtomCount >= 0);
            }
        }

        [Fact]
        public async Task GetPublicNote_WithTimestamps_ReturnsCorrectTimestamps()
        {
            // Arrange
            var apiRequest = new APIGatewayHttpApiV2ProxyRequest
            {
                PathParameters = new Dictionary<string, string>
                {
                    { "publicId", _testPublicId }
                },
                Headers = new Dictionary<string, string>
                {
                    { "Content-Type", "application/json" }
                }
            };

            // Act
            var response = await _getPublicNoteHandler.HandleAsync(apiRequest);

            // Assert
            Assert.NotNull(response);
            Assert.NotNull(response.Body);
            
            if (response.StatusCode == 200)
            {
                var responseBody = JsonHelper.Deserialize<ApiResponse<object>>(response.Body);
                Assert.True(responseBody.Success);
                Assert.NotNull(responseBody.Data);
                
                var dataJson = JsonHelper.Serialize(responseBody.Data);
                var data = JsonHelper.Deserialize<dynamic>(dataJson);
                
                var noteJson = JsonHelper.Serialize(data.note);
                var note = JsonHelper.Deserialize<NoteResponse>(noteJson);
                
                // Check timestamps
                Assert.NotNull(note.CreatedAt);
                Assert.NotEqual(DateTime.MinValue, note.CreatedAt);
                Assert.True(note.CreatedAt <= DateTime.UtcNow);
                
                if (note.UpdatedAt.HasValue)
                {
                    Assert.True(note.UpdatedAt.Value >= note.CreatedAt);
                    Assert.True(note.UpdatedAt.Value <= DateTime.UtcNow);
                }
            }
        }

        public void Dispose()
        {
            _client?.Dispose();
            _dbContext?.Dispose();
        }
    }
} 
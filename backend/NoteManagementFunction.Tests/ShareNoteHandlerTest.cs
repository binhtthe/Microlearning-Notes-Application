using System;
using System.Collections.Generic;
using System.Threading.Tasks;
using Amazon.Lambda.APIGatewayEvents;
using Amazon.Lambda.Core;
using Amazon.Lambda.TestUtilities;
using Common.Helpers;
using Common.Models;
using Common.Repositories;
using Common.Requests;
using Common.Responses;
using Moq;
using NoteManagementFunction.Handlers;
using NoteManagementFunction.Services;
using Xunit;

namespace NoteManagementFunction.Tests
{
    public class ShareNoteHandlerTest : IDisposable
    {
        private readonly Mock<INoteRepository> _mockNoteRepository;
        private readonly Mock<IAtomRepository> _mockAtomRepository;
        private readonly Mock<INoteCommentRepository> _mockCommentRepository;
        private readonly LuceneSearchService _luceneSearchService;
        private readonly NoteService _noteService;
        private readonly ShareNoteHandler _shareNoteHandler;
        private readonly ILambdaContext _lambdaContext;
        private readonly string _testUserId;
        private readonly string _testNoteId;
        private readonly string _testPublicId;

        public ShareNoteHandlerTest()
        {
            // Set environment variables
            Environment.SetEnvironmentVariable("NOTES_TABLE_NAME", "Notes");
            Environment.SetEnvironmentVariable("ATOMS_TABLE_NAME", "Atoms");
            Environment.SetEnvironmentVariable("TABLE_NAME", "NoteComments");
            Environment.SetEnvironmentVariable("JWT_SECRET", "mySuperSecretJwtKey1234567890!@#");

            _lambdaContext = new TestLambdaContext();
            _testUserId = Guid.NewGuid().ToString();
            _testNoteId = "a3602a62-cfc0-4e3a-a6e4-20ab6f1269f2"; // Real note ID provided by user
            _testPublicId = Guid.NewGuid().ToString();

            // Initialize mocks
            _mockNoteRepository = new Mock<INoteRepository>();
            _mockAtomRepository = new Mock<IAtomRepository>();
            _mockCommentRepository = new Mock<INoteCommentRepository>();
            _luceneSearchService = new LuceneSearchService("/tmp/test-index", "test-bucket", "test-prefix");

            // Setup default successful responses
            SetupDefaultMocks();

            // Initialize services with mocked dependencies
            _noteService = new NoteService(_mockNoteRepository.Object, _luceneSearchService, _mockAtomRepository.Object, _mockCommentRepository.Object);

            // Initialize handler
            _shareNoteHandler = new ShareNoteHandler(_noteService, _lambdaContext);
        }

        private void SetupDefaultMocks()
        {
            // Mock NoteRepository - return existing note for valid noteId
            _mockNoteRepository.Setup(x => x.GetByIdAsync(_testNoteId))
                .ReturnsAsync(new Note
                {
                    NoteId = _testNoteId,
                    Title = "Test Note",
                    Content = "Test content",
                    UserId = _testUserId,
                    IsPublic = false,
                    PublicId = null,
                    AllowPublicComment = false,
                    CreatedAt = DateTime.UtcNow,
                    UpdatedAt = DateTime.UtcNow
                });

            // Mock NoteRepository - return null for non-existent noteId
            _mockNoteRepository.Setup(x => x.GetByIdAsync(It.Is<string>(id => id != _testNoteId)))
                .ReturnsAsync((Note)null);

            // Mock NoteRepository - successful update
            _mockNoteRepository.Setup(x => x.UpdateAsync(It.IsAny<Note>()))
                .ReturnsAsync((Note note) => note);


        }

        [Fact]
        public async Task ShareNote_ValidRequest_ReturnsSuccessResponse()
        {
            // Arrange
            var request = new ShareNoteRequest
            {
                NoteId = _testNoteId,
                AllowPublicComment = true
            };

            var apiRequest = new APIGatewayHttpApiV2ProxyRequest
            {
                Body = JsonHelper.Serialize(request),
                Headers = new Dictionary<string, string>
                {
                    { "Content-Type", "application/json" },
                    { "Authorization", "Bearer test-token" }
                }
            };

            // Act
            var response = await _shareNoteHandler.HandleAsync(apiRequest);

            // Assert
            Assert.NotNull(response);
            Assert.NotNull(response.Body);
            Assert.Equal(200, response.StatusCode);
            
            var responseBody = JsonHelper.Deserialize<ApiResponse<object>>(response.Body);
            Assert.True(responseBody.Success);
            Assert.NotNull(responseBody.Data);
            
            // The handler returns an anonymous object with publicId property
            var dataJson = JsonHelper.Serialize(responseBody.Data);
            var data = JsonHelper.Deserialize<dynamic>(dataJson);
            
            Assert.NotNull(data.publicId);
            Assert.NotEmpty(data.publicId.ToString());

            // Verify mocks were called
            _mockNoteRepository.Verify(x => x.GetByIdAsync(_testNoteId), Times.Once);
            _mockNoteRepository.Verify(x => x.UpdateAsync(It.Is<Note>(n => n.IsPublic && n.AllowPublicComment)), Times.Once);
        }

        [Fact]
        public async Task ShareNote_WithoutComments_ReturnsSuccessResponse()
        {
            // Arrange
            var request = new ShareNoteRequest
            {
                NoteId = _testNoteId,
                AllowPublicComment = false
            };

            var apiRequest = new APIGatewayHttpApiV2ProxyRequest
            {
                Body = JsonHelper.Serialize(request),
                Headers = new Dictionary<string, string>
                {
                    { "Content-Type", "application/json" },
                    { "Authorization", "Bearer test-token" }
                }
            };

            // Act
            var response = await _shareNoteHandler.HandleAsync(apiRequest);

            // Assert
            Assert.NotNull(response);
            Assert.NotNull(response.Body);
            Assert.Equal(200, response.StatusCode);
            
            var responseBody = JsonHelper.Deserialize<ApiResponse<object>>(response.Body);
            Assert.True(responseBody.Success);
            Assert.NotNull(responseBody.Data);
            
            var dataJson = JsonHelper.Serialize(responseBody.Data);
            var data = JsonHelper.Deserialize<dynamic>(dataJson);
            
            Assert.NotNull(data.publicId);
            Assert.NotEmpty(data.publicId.ToString());

            // Verify note was updated with correct settings
            _mockNoteRepository.Verify(x => x.UpdateAsync(It.Is<Note>(n => n.IsPublic && !n.AllowPublicComment)), Times.Once);
        }

        [Fact]
        public async Task ShareNote_NonExistentNoteId_ReturnsNotFound()
        {
            // Arrange
            var nonExistentNoteId = Guid.NewGuid().ToString();
            var request = new ShareNoteRequest
            {
                NoteId = nonExistentNoteId,
                AllowPublicComment = true
            };

            var apiRequest = new APIGatewayHttpApiV2ProxyRequest
            {
                Body = JsonHelper.Serialize(request),
                Headers = new Dictionary<string, string>
                {
                    { "Content-Type", "application/json" },
                    { "Authorization", "Bearer test-token" }
                }
            };

            // Act
            var response = await _shareNoteHandler.HandleAsync(apiRequest);

            // Assert
            Assert.NotNull(response);
            Assert.Equal(404, response.StatusCode);
            Assert.NotNull(response.Body);
            
            var responseBody = JsonHelper.Deserialize<ApiResponse<object>>(response.Body);
            Assert.False(responseBody.Success);
            Assert.Contains("not found", responseBody.Message.ToLower());

            // Verify mocks were called correctly
            _mockNoteRepository.Verify(x => x.GetByIdAsync(nonExistentNoteId), Times.Once);
            _mockNoteRepository.Verify(x => x.UpdateAsync(It.IsAny<Note>()), Times.Never);
        }

        [Fact]
        public async Task ShareNote_EmptyNoteId_ReturnsBadRequest()
        {
            // Arrange
            var request = new ShareNoteRequest
            {
                NoteId = "",
                AllowPublicComment = true
            };

            var apiRequest = new APIGatewayHttpApiV2ProxyRequest
            {
                Body = JsonHelper.Serialize(request),
                Headers = new Dictionary<string, string>
                {
                    { "Content-Type", "application/json" },
                    { "Authorization", "Bearer test-token" }
                }
            };

            // Act
            var response = await _shareNoteHandler.HandleAsync(apiRequest);

            // Assert
            Assert.NotNull(response);
            Assert.Equal(400, response.StatusCode);
            Assert.NotNull(response.Body);
            
            var responseBody = JsonHelper.Deserialize<ApiResponse<object>>(response.Body);
            Assert.False(responseBody.Success);
            Assert.Contains("noteId", responseBody.Message.ToLower());

            // Verify mocks were NOT called for invalid request
            _mockNoteRepository.Verify(x => x.GetByIdAsync(It.IsAny<string>()), Times.Never);
        }

        [Fact]
        public async Task ShareNote_NullNoteId_ReturnsBadRequest()
        {
            // Arrange
            var request = new ShareNoteRequest
            {
                NoteId = null,
                AllowPublicComment = true
            };

            var apiRequest = new APIGatewayHttpApiV2ProxyRequest
            {
                Body = JsonHelper.Serialize(request),
                Headers = new Dictionary<string, string>
                {
                    { "Content-Type", "application/json" },
                    { "Authorization", "Bearer test-token" }
                }
            };

            // Act
            var response = await _shareNoteHandler.HandleAsync(apiRequest);

            // Assert
            Assert.NotNull(response);
            Assert.Equal(400, response.StatusCode);
            Assert.NotNull(response.Body);
            
            var responseBody = JsonHelper.Deserialize<ApiResponse<object>>(response.Body);
            Assert.False(responseBody.Success);
            Assert.Contains("noteId", responseBody.Message.ToLower());

            // Verify mocks were NOT called for invalid request
            _mockNoteRepository.Verify(x => x.GetByIdAsync(It.IsAny<string>()), Times.Never);
        }

        [Fact]
        public async Task ShareNote_InvalidJson_ReturnsBadRequest()
        {
            // Arrange
            var apiRequest = new APIGatewayHttpApiV2ProxyRequest
            {
                Body = "{ invalid json }",
                Headers = new Dictionary<string, string>
                {
                    { "Content-Type", "application/json" },
                    { "Authorization", "Bearer test-token" }
                }
            };

            // Act
            var response = await _shareNoteHandler.HandleAsync(apiRequest);

            // Assert
            Assert.NotNull(response);
            Assert.Equal(400, response.StatusCode);
            Assert.NotNull(response.Body);
            
            var responseBody = JsonHelper.Deserialize<ApiResponse<object>>(response.Body);
            Assert.False(responseBody.Success);
            Assert.Contains("json", responseBody.Message.ToLower());

            // Verify mocks were NOT called for invalid request
            _mockNoteRepository.Verify(x => x.GetByIdAsync(It.IsAny<string>()), Times.Never);
        }

        [Fact]
        public async Task ShareNote_AlreadySharedNote_ReturnsNewPublicId()
        {
            // Setup mock for already shared note
            _mockNoteRepository.Setup(x => x.GetByIdAsync(_testNoteId))
                .ReturnsAsync(new Note
                {
                    NoteId = _testNoteId,
                    Title = "Test Note",
                    Content = "Test content",
                    UserId = _testUserId,
                    IsPublic = true,
                    PublicId = _testPublicId,
                    AllowPublicComment = false,
                    CreatedAt = DateTime.UtcNow,
                    UpdatedAt = DateTime.UtcNow
                });

            // Arrange - Share already shared note
            var request = new ShareNoteRequest
            {
                NoteId = _testNoteId,
                AllowPublicComment = true
            };

            var apiRequest = new APIGatewayHttpApiV2ProxyRequest
            {
                Body = JsonHelper.Serialize(request),
                Headers = new Dictionary<string, string>
                {
                    { "Content-Type", "application/json" },
                    { "Authorization", "Bearer test-token" }
                }
            };

            // Act
            var response = await _shareNoteHandler.HandleAsync(apiRequest);

            // Assert
            Assert.NotNull(response);
            Assert.Equal(200, response.StatusCode);
            Assert.NotNull(response.Body);
            
            var responseBody = JsonHelper.Deserialize<ApiResponse<object>>(response.Body);
            Assert.True(responseBody.Success);
            Assert.NotNull(responseBody.Data);
            
            var dataJson = JsonHelper.Serialize(responseBody.Data);
            var data = JsonHelper.Deserialize<dynamic>(dataJson);
            
            Assert.NotNull(data.publicId);
            Assert.NotEmpty(data.publicId.ToString());

            // Verify note was updated with new settings
            _mockNoteRepository.Verify(x => x.UpdateAsync(It.Is<Note>(n => n.IsPublic && n.AllowPublicComment)), Times.Once);
        }

        [Fact]
        public async Task ShareNote_DeletedNote_ReturnsNotFound()
        {
            // Arrange
            var deletedNoteId = Guid.NewGuid().ToString();
            var request = new ShareNoteRequest
            {
                NoteId = deletedNoteId,
                AllowPublicComment = true
            };

            var apiRequest = new APIGatewayHttpApiV2ProxyRequest
            {
                Body = JsonHelper.Serialize(request),
                Headers = new Dictionary<string, string>
                {
                    { "Content-Type", "application/json" },
                    { "Authorization", "Bearer test-token" }
                }
            };

            // Act
            var response = await _shareNoteHandler.HandleAsync(apiRequest);

            // Assert
            Assert.NotNull(response);
            Assert.Equal(404, response.StatusCode);
            Assert.NotNull(response.Body);
            
            var responseBody = JsonHelper.Deserialize<ApiResponse<object>>(response.Body);
            Assert.False(responseBody.Success);
            Assert.Contains("not found", responseBody.Message.ToLower());

            // Verify mocks were called correctly
            _mockNoteRepository.Verify(x => x.GetByIdAsync(deletedNoteId), Times.Once);
            _mockNoteRepository.Verify(x => x.UpdateAsync(It.IsAny<Note>()), Times.Never);
        }

        [Fact]
        public async Task ShareNote_WithMissingAllowComment_DefaultsToTrue()
        {
            // Arrange
            var request = new ShareNoteRequest
            {
                NoteId = _testNoteId
                // AllowPublicComment not set, should default to true
            };

            var apiRequest = new APIGatewayHttpApiV2ProxyRequest
            {
                Body = JsonHelper.Serialize(request),
                Headers = new Dictionary<string, string>
                {
                    { "Content-Type", "application/json" },
                    { "Authorization", "Bearer test-token" }
                }
            };

            // Act
            var response = await _shareNoteHandler.HandleAsync(apiRequest);

            // Assert
            Assert.NotNull(response);
            Assert.Equal(200, response.StatusCode);
            Assert.NotNull(response.Body);
            
            var responseBody = JsonHelper.Deserialize<ApiResponse<object>>(response.Body);
            Assert.True(responseBody.Success);
            Assert.NotNull(responseBody.Data);
            
            var dataJson = JsonHelper.Serialize(responseBody.Data);
            var data = JsonHelper.Deserialize<dynamic>(dataJson);
            
            Assert.NotNull(data.publicId);
            Assert.NotEmpty(data.publicId.ToString());

            // Verify note was updated with default AllowPublicComment = true
            _mockNoteRepository.Verify(x => x.UpdateAsync(It.Is<Note>(n => n.IsPublic && n.AllowPublicComment)), Times.Once);
        }

        [Fact]
        public async Task ShareNote_GeneratesValidGuid_ReturnsValidPublicId()
        {
            // Arrange
            var request = new ShareNoteRequest
            {
                NoteId = _testNoteId,
                AllowPublicComment = true
            };

            var apiRequest = new APIGatewayHttpApiV2ProxyRequest
            {
                Body = JsonHelper.Serialize(request),
                Headers = new Dictionary<string, string>
                {
                    { "Content-Type", "application/json" },
                    { "Authorization", "Bearer test-token" }
                }
            };

            // Act
            var response = await _shareNoteHandler.HandleAsync(apiRequest);

            // Assert
            Assert.NotNull(response);
            Assert.Equal(200, response.StatusCode);
            Assert.NotNull(response.Body);
            
            var responseBody = JsonHelper.Deserialize<ApiResponse<object>>(response.Body);
            Assert.True(responseBody.Success);
            Assert.NotNull(responseBody.Data);
            
            var dataJson = JsonHelper.Serialize(responseBody.Data);
            var data = JsonHelper.Deserialize<dynamic>(dataJson);
            var publicId = data.publicId.ToString();
            
            // Verify it's a valid GUID
            Assert.True(Guid.TryParse(publicId, out Guid parsedGuid));
            Assert.NotEqual(Guid.Empty, Guid.Parse(publicId));

            // Verify note was updated with valid public ID
            _mockNoteRepository.Verify(x => x.UpdateAsync(It.Is<Note>(n => n.IsPublic && !string.IsNullOrEmpty(n.PublicId))), Times.Once);
        }

        [Fact]
        public async Task ShareNote_UpdatesNoteProperties_ReturnsUpdatedNote()
        {
            // Arrange
            var request = new ShareNoteRequest
            {
                NoteId = _testNoteId,
                AllowPublicComment = true
            };

            var apiRequest = new APIGatewayHttpApiV2ProxyRequest
            {
                Body = JsonHelper.Serialize(request),
                Headers = new Dictionary<string, string>
                {
                    { "Content-Type", "application/json" },
                    { "Authorization", "Bearer test-token" }
                }
            };

            // Act
            var response = await _shareNoteHandler.HandleAsync(apiRequest);

            // Assert
            Assert.NotNull(response);
            Assert.Equal(200, response.StatusCode);
            Assert.NotNull(response.Body);
            
            var responseBody = JsonHelper.Deserialize<ApiResponse<object>>(response.Body);
            Assert.True(responseBody.Success);
            Assert.NotNull(responseBody.Data);
            
            var dataJson = JsonHelper.Serialize(responseBody.Data);
            var data = JsonHelper.Deserialize<dynamic>(dataJson);
            
            Assert.NotNull(data.publicId);
            Assert.NotEmpty(data.publicId.ToString());
            
            // Verify the response message
            Assert.Contains("shared successfully", responseBody.Message.ToLower());

            // Verify note was updated with correct properties
            _mockNoteRepository.Verify(x => x.UpdateAsync(It.Is<Note>(n => 
                n.IsPublic && 
                n.AllowPublicComment && 
                !string.IsNullOrEmpty(n.PublicId) &&
                n.UpdatedAt > DateTime.UtcNow.AddMinutes(-1))), Times.Once);
        }

        [Fact]
        public async Task ShareNote_WithInvalidNoteIdFormat_ReturnsBadRequest()
        {
            // Arrange
            var request = new ShareNoteRequest
            {
                NoteId = "invalid-guid-format",
                AllowPublicComment = true
            };

            var apiRequest = new APIGatewayHttpApiV2ProxyRequest
            {
                Body = JsonHelper.Serialize(request),
                Headers = new Dictionary<string, string>
                {
                    { "Content-Type", "application/json" },
                    { "Authorization", "Bearer test-token" }
                }
            };

            // Act
            var response = await _shareNoteHandler.HandleAsync(apiRequest);

            // Assert
            Assert.NotNull(response);
            Assert.Equal(400, response.StatusCode);
            Assert.NotNull(response.Body);
            
            var responseBody = JsonHelper.Deserialize<ApiResponse<object>>(response.Body);
            Assert.False(responseBody.Success);

            // Verify mocks were NOT called for invalid request
            _mockNoteRepository.Verify(x => x.GetByIdAsync(It.IsAny<string>()), Times.Never);
        }

        [Fact]
        public async Task ShareNote_DatabaseError_ReturnsInternalServerError()
        {
            // Arrange - Setup mock to throw exception
            _mockNoteRepository.Setup(x => x.GetByIdAsync(_testNoteId))
                .ThrowsAsync(new Exception("Database connection failed"));

            var request = new ShareNoteRequest
            {
                NoteId = _testNoteId,
                AllowPublicComment = true
            };

            var apiRequest = new APIGatewayHttpApiV2ProxyRequest
            {
                Body = JsonHelper.Serialize(request),
                Headers = new Dictionary<string, string>
                {
                    { "Content-Type", "application/json" },
                    { "Authorization", "Bearer test-token" }
                }
            };

            // Act
            var response = await _shareNoteHandler.HandleAsync(apiRequest);

            // Assert
            Assert.NotNull(response);
            Assert.Equal(500, response.StatusCode);
            Assert.NotNull(response.Body);
            
            var responseBody = JsonHelper.Deserialize<ApiResponse<object>>(response.Body);
            Assert.False(responseBody.Success);
            Assert.Contains("error", responseBody.Message.ToLower());
        }

        public void Dispose()
        {
            // Clean up mocks
            _mockNoteRepository?.Reset();
            _mockAtomRepository?.Reset();
            _mockCommentRepository?.Reset();

        }
    }
} 
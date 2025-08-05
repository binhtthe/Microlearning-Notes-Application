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
    public class AddCommentHandlerTest : IDisposable
    {
        private readonly Mock<INoteRepository> _mockNoteRepository;
        private readonly Mock<IAtomRepository> _mockAtomRepository;
        private readonly Mock<INoteCommentRepository> _mockCommentRepository;
        private readonly LuceneSearchService _luceneSearchService;
        private readonly NoteService _noteService;
        private readonly CommentHandler _commentHandler;
        private readonly ILambdaContext _lambdaContext;
        private readonly string _testUserId;
        private readonly string _testNoteId;
        private readonly string _testCommentId;
        private readonly string _testAtomId;

        public AddCommentHandlerTest()
        {
            // Set environment variables
            Environment.SetEnvironmentVariable("NOTES_TABLE_NAME", "Notes");
            Environment.SetEnvironmentVariable("ATOMS_TABLE_NAME", "Atoms");
            Environment.SetEnvironmentVariable("TABLE_NAME", "NoteComments");
            Environment.SetEnvironmentVariable("JWT_SECRET", "mySuperSecretJwtKey1234567890!@#");

            _lambdaContext = new TestLambdaContext();
            _testUserId = Guid.NewGuid().ToString();
            _testNoteId = "a3602a62-cfc0-4e3a-a6e4-20ab6f1269f2"; // Real note ID provided by user
            _testCommentId = "5c6dc07d-2ab4-4b7e-9d9e-e8b33791b9c9"; // Real comment ID provided by user
            _testAtomId = Guid.NewGuid().ToString();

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
            _commentHandler = new CommentHandler(_noteService);
        }

        private void SetupDefaultMocks()
        {
            // Mock NoteRepository - return existing note
            _mockNoteRepository.Setup(x => x.GetByIdAsync(_testNoteId))
                .ReturnsAsync(new Note
                {
                    NoteId = _testNoteId,
                    Title = "Test Note",
                    Content = "Test content",
                    UserId = _testUserId,
                    CreatedAt = DateTime.UtcNow,
                    UpdatedAt = DateTime.UtcNow
                });

            // Mock AtomRepository - return existing atom
            _mockAtomRepository.Setup(x => x.GetByIdAsync(_testAtomId))
                .ReturnsAsync(new Atom
                {
                    AtomId = _testAtomId,
                    NoteId = _testNoteId,
                    Content = "Test atom content",
                    Type = "text",
                    CreatedAt = DateTime.UtcNow
                });

            // Mock CommentRepository - successful comment creation
            _mockCommentRepository.Setup(x => x.AddCommentAsync(It.IsAny<NoteComment>()))
                .Returns(Task.CompletedTask);

            // Mock CommentRepository - return existing comment for replies
            _mockCommentRepository.Setup(x => x.GetCommentByIdAsync(_testCommentId))
                .ReturnsAsync(new NoteComment
                {
                    CommentId = _testCommentId,
                    NoteId = _testNoteId,
                    AtomId = _testAtomId,
                    Content = "Parent comment",
                    AuthorName = "Test User",
                    AuthorEmail = "test@example.com",
                    CreatedAt = DateTime.UtcNow
                });


        }

        [Fact]
        public async Task AddComment_ValidRequest_ReturnsSuccessResponse()
        {
            // Arrange
            var request = new AddCommentRequest
            {
                NoteId = _testNoteId,
                Content = "This is a test comment with meaningful content.",
                ParentCommentId = null,
                AtomId = null,
                AttachmentUrls = new List<string> { "https://example.com/attachment1.pdf" }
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
            var response = await _commentHandler.AddComment(apiRequest);

            // Assert
            Assert.NotNull(response);
            Assert.NotNull(response.Body);
            Assert.Equal(200, response.StatusCode);
            
            var responseBody = JsonHelper.Deserialize<ApiResponse<CommentResponse>>(response.Body);
            Assert.True(responseBody.Success);
            Assert.NotNull(responseBody.Data);
            Assert.Equal(request.Content, responseBody.Data.Content);
            Assert.Equal(request.AtomId, responseBody.Data.AtomId);
            Assert.NotNull(responseBody.Data.CommentId);
            Assert.NotNull(responseBody.Data.CreatedAt);

            // Verify mocks were called
            _mockNoteRepository.Verify(x => x.GetByIdAsync(_testNoteId), Times.Once);
            _mockCommentRepository.Verify(x => x.AddCommentAsync(It.IsAny<NoteComment>()), Times.Once);
        }

        [Fact]
        public async Task AddComment_ReplyToExistingComment_ReturnsSuccessResponse()
        {
            // Arrange
            var request = new AddCommentRequest
            {
                NoteId = _testNoteId,
                Content = "This is a reply to the parent comment.",
                ParentCommentId = _testCommentId,
                AtomId = null,
                AttachmentUrls = new List<string>()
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
            var response = await _commentHandler.AddComment(apiRequest);

            // Assert
            Assert.NotNull(response);
            Assert.Equal(200, response.StatusCode);
            
            var responseBody = JsonHelper.Deserialize<ApiResponse<CommentResponse>>(response.Body);
            Assert.True(responseBody.Success);
            Assert.NotNull(responseBody.Data);
            Assert.Equal(request.Content, responseBody.Data.Content);
            Assert.Equal(request.ParentCommentId, responseBody.Data.ParentCommentId);

            // Verify mocks were called
            _mockCommentRepository.Verify(x => x.GetCommentByIdAsync(_testCommentId), Times.Once);
            _mockCommentRepository.Verify(x => x.AddCommentAsync(It.Is<NoteComment>(c => c.ParentCommentId == _testCommentId)), Times.Once);
        }

        [Fact]
        public async Task AddComment_WithAtomId_ReturnsSuccessResponse()
        {
            // Arrange
            var request = new AddCommentRequest
            {
                NoteId = _testNoteId,
                Content = "This is a comment on a specific atom.",
                ParentCommentId = null,
                AtomId = _testAtomId,
                AttachmentUrls = new List<string>()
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
            var response = await _commentHandler.AddComment(apiRequest);

            // Assert
            Assert.NotNull(response);
            Assert.Equal(200, response.StatusCode);
            
            var responseBody = JsonHelper.Deserialize<ApiResponse<CommentResponse>>(response.Body);
            Assert.True(responseBody.Success);
            Assert.NotNull(responseBody.Data);
            Assert.Equal(request.Content, responseBody.Data.Content);
            Assert.Equal(request.AtomId, responseBody.Data.AtomId);

            // Verify mocks were called
            _mockAtomRepository.Verify(x => x.GetByIdAsync(_testAtomId), Times.Once);
            _mockCommentRepository.Verify(x => x.AddCommentAsync(It.Is<NoteComment>(c => c.AtomId == _testAtomId)), Times.Once);
        }

        [Fact]
        public async Task AddComment_EmptyContent_ReturnsBadRequest()
        {
            // Arrange
            var request = new AddCommentRequest
            {
                NoteId = _testNoteId,
                Content = "",
                ParentCommentId = null,
                AtomId = null,
                AttachmentUrls = new List<string>()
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
            var response = await _commentHandler.AddComment(apiRequest);

            // Assert
            Assert.NotNull(response);
            Assert.Equal(400, response.StatusCode);
            Assert.NotNull(response.Body);
            
            var responseBody = JsonHelper.Deserialize<ApiResponse<object>>(response.Body);
            Assert.False(responseBody.Success);
            Assert.Contains("Content", responseBody.Message);

            // Verify mocks were NOT called for invalid request
            _mockCommentRepository.Verify(x => x.AddCommentAsync(It.IsAny<NoteComment>()), Times.Never);
        }

        [Fact]
        public async Task AddComment_NullContent_ReturnsBadRequest()
        {
            // Arrange
            var request = new AddCommentRequest
            {
                NoteId = _testNoteId,
                Content = null,
                ParentCommentId = null,
                AtomId = null,
                AttachmentUrls = new List<string>()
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
            var response = await _commentHandler.AddComment(apiRequest);

            // Assert
            Assert.NotNull(response);
            Assert.Equal(400, response.StatusCode);
            Assert.NotNull(response.Body);
            
            var responseBody = JsonHelper.Deserialize<ApiResponse<object>>(response.Body);
            Assert.False(responseBody.Success);
            Assert.Contains("Content", responseBody.Message);

            // Verify mocks were NOT called for invalid request
            _mockCommentRepository.Verify(x => x.AddCommentAsync(It.IsAny<NoteComment>()), Times.Never);
        }

        [Fact]
        public async Task AddComment_MissingAuthorization_ReturnsUnauthorized()
        {
            // Arrange
            var request = new AddCommentRequest
            {
                NoteId = _testNoteId,
                Content = "This is a test comment.",
                ParentCommentId = null,
                AtomId = null,
                AttachmentUrls = new List<string>()
            };

            var apiRequest = new APIGatewayHttpApiV2ProxyRequest
            {
                Body = JsonHelper.Serialize(request),
                Headers = new Dictionary<string, string>
                {
                    { "Content-Type", "application/json" }
                    // Missing Authorization header
                }
            };

            // Act
            var response = await _commentHandler.AddComment(apiRequest);

            // Assert
            Assert.NotNull(response);
            Assert.Equal(401, response.StatusCode);
            Assert.NotNull(response.Body);
            
            var responseBody = JsonHelper.Deserialize<ApiResponse<object>>(response.Body);
            Assert.False(responseBody.Success);
            Assert.Contains("authorization", responseBody.Message.ToLower());

            // Verify mocks were NOT called for unauthorized request
            _mockCommentRepository.Verify(x => x.AddCommentAsync(It.IsAny<NoteComment>()), Times.Never);
        }

        [Fact]
        public async Task AddComment_NonExistentNoteId_ReturnsNotFound()
        {
            // Arrange
            var nonExistentNoteId = Guid.NewGuid().ToString();
            var request = new AddCommentRequest
            {
                NoteId = nonExistentNoteId,
                Content = "This is a test comment.",
                ParentCommentId = null,
                AtomId = null,
                AttachmentUrls = new List<string>()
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
            var response = await _commentHandler.AddComment(apiRequest);

            // Assert
            Assert.NotNull(response);
            Assert.Equal(404, response.StatusCode);
            Assert.NotNull(response.Body);
            
            var responseBody = JsonHelper.Deserialize<ApiResponse<object>>(response.Body);
            Assert.False(responseBody.Success);
            Assert.Contains("not found", responseBody.Message.ToLower());

            // Verify mocks were called correctly
            _mockNoteRepository.Verify(x => x.GetByIdAsync(nonExistentNoteId), Times.Once);
            _mockCommentRepository.Verify(x => x.AddCommentAsync(It.IsAny<NoteComment>()), Times.Never);
        }

        [Fact]
        public async Task AddComment_NonExistentParentComment_ReturnsNotFound()
        {
            // Arrange
            var nonExistentCommentId = Guid.NewGuid().ToString();
            var request = new AddCommentRequest
            {
                NoteId = _testNoteId,
                Content = "This is a reply to non-existent comment.",
                ParentCommentId = nonExistentCommentId,
                AtomId = null,
                AttachmentUrls = new List<string>()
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
            var response = await _commentHandler.AddComment(apiRequest);

            // Assert
            Assert.NotNull(response);
            Assert.Equal(404, response.StatusCode);
            Assert.NotNull(response.Body);
            
            var responseBody = JsonHelper.Deserialize<ApiResponse<object>>(response.Body);
            Assert.False(responseBody.Success);
            Assert.Contains("not found", responseBody.Message.ToLower());

            // Verify mocks were called correctly
            _mockCommentRepository.Verify(x => x.GetCommentByIdAsync(nonExistentCommentId), Times.Once);
            _mockCommentRepository.Verify(x => x.AddCommentAsync(It.IsAny<NoteComment>()), Times.Never);
        }

        [Fact]
        public async Task AddComment_NonExistentAtomId_ReturnsNotFound()
        {
            // Arrange
            var nonExistentAtomId = Guid.NewGuid().ToString();
            var request = new AddCommentRequest
            {
                NoteId = _testNoteId,
                Content = "This is a comment on non-existent atom.",
                ParentCommentId = null,
                AtomId = nonExistentAtomId,
                AttachmentUrls = new List<string>()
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
            var response = await _commentHandler.AddComment(apiRequest);

            // Assert
            Assert.NotNull(response);
            Assert.Equal(404, response.StatusCode);
            Assert.NotNull(response.Body);
            
            var responseBody = JsonHelper.Deserialize<ApiResponse<object>>(response.Body);
            Assert.False(responseBody.Success);
            Assert.Contains("not found", responseBody.Message.ToLower());

            // Verify mocks were called correctly
            _mockAtomRepository.Verify(x => x.GetByIdAsync(nonExistentAtomId), Times.Once);
            _mockCommentRepository.Verify(x => x.AddCommentAsync(It.IsAny<NoteComment>()), Times.Never);
        }

        [Fact]
        public async Task AddComment_InvalidJson_ReturnsBadRequest()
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
            var response = await _commentHandler.AddComment(apiRequest);

            // Assert
            Assert.NotNull(response);
            Assert.Equal(400, response.StatusCode);
            Assert.NotNull(response.Body);
            
            var responseBody = JsonHelper.Deserialize<ApiResponse<object>>(response.Body);
            Assert.False(responseBody.Success);
            Assert.Contains("json", responseBody.Message.ToLower());

            // Verify mocks were NOT called for invalid request
            _mockCommentRepository.Verify(x => x.AddCommentAsync(It.IsAny<NoteComment>()), Times.Never);
        }

        [Fact]
        public async Task AddComment_DatabaseError_ReturnsInternalServerError()
        {
            // Arrange - Setup mock to throw exception
            _mockCommentRepository.Setup(x => x.AddCommentAsync(It.IsAny<NoteComment>()))
                .ThrowsAsync(new Exception("Database connection failed"));

            var request = new AddCommentRequest
            {
                NoteId = _testNoteId,
                Content = "This is a test comment.",
                ParentCommentId = null,
                AtomId = null,
                AttachmentUrls = new List<string>()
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
            var response = await _commentHandler.AddComment(apiRequest);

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
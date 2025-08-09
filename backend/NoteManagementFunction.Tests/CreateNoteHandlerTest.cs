using System;
using System.Collections.Generic;
using System.Threading.Tasks;
using System.Net.Http;
using Amazon.Lambda.APIGatewayEvents;
using Amazon.Lambda.Core;
using Amazon.Lambda.TestUtilities;
using Common.Helpers;
using Common.Models;
using Common.Repositories;
using Common.Requests;
using Common.Responses;
using Common.Services;
using Moq;
using NoteManagementFunction.Handlers;
using NoteManagementFunction.Services;
using Xunit;

namespace NoteManagementFunction.Tests
{
    public class CreateNoteHandlerTest : IDisposable
    {
        private readonly Mock<INoteRepository> _mockNoteRepository;
        private readonly Mock<IAtomRepository> _mockAtomRepository;
        private readonly Mock<INoteCommentRepository> _mockCommentRepository;
        private readonly Mock<IUserRepository> _mockUserRepository;
        private readonly LuceneSearchService _luceneSearchService;
        private readonly TextExtractionService _textExtractionService;
        private readonly NoteService _noteService;
        private readonly CreateNoteHandler _createHandler;
        private readonly ILambdaContext _lambdaContext;
        private readonly string _testUserId;
        private readonly string _testNoteId;

        public CreateNoteHandlerTest()
        {
            // Set environment variables
            Environment.SetEnvironmentVariable("NOTES_TABLE_NAME", "Notes");
            Environment.SetEnvironmentVariable("ATOMS_TABLE_NAME", "Atoms");
            Environment.SetEnvironmentVariable("TABLE_NAME", "NoteComments");
            Environment.SetEnvironmentVariable("JWT_SECRET", "mySuperSecretJwtKey1234567890!@#");

            _lambdaContext = new TestLambdaContext();
            _testUserId = Guid.NewGuid().ToString();
            _testNoteId = Guid.NewGuid().ToString();

            // Initialize mocks
            _mockNoteRepository = new Mock<INoteRepository>();
            _mockAtomRepository = new Mock<IAtomRepository>();
            _mockCommentRepository = new Mock<INoteCommentRepository>();
            _mockUserRepository = new Mock<IUserRepository>();
            _luceneSearchService = new LuceneSearchService("/tmp/test-index", "test-bucket", "test-prefix");
            _textExtractionService = new TextExtractionService();

            // Setup default successful responses
            SetupDefaultMocks();

            // Initialize services with mocked dependencies
            _noteService = new NoteService(_mockNoteRepository.Object, _luceneSearchService, _mockAtomRepository.Object, _mockCommentRepository.Object);

            // Initialize handler
            var mockTitleService = new Mock<HybridTitleGenerationService>();
            var httpClient = new HttpClient();
            var authService = new AuthorizationService(_mockUserRepository.Object, _mockNoteRepository.Object);
            _createHandler = new CreateNoteHandler(_noteService, _textExtractionService, authService, mockTitleService.Object, httpClient, _lambdaContext, "test-jwt-secret");
        }

        private void SetupDefaultMocks()
        {
            // Mock NoteRepository - return successful note creation
            _mockNoteRepository.Setup(x => x.CreateAsync(It.IsAny<Note>()))
                .ReturnsAsync((Note note) => 
                {
                    note.NoteId = _testNoteId;
                    note.CreatedAt = DateTime.UtcNow;
                    note.UpdatedAt = DateTime.UtcNow;
                    return note;
                });

            _mockNoteRepository.Setup(x => x.GetByIdAsync(It.IsAny<string>(), It.IsAny<string>()))
                .ReturnsAsync((string id, string userId) => new Note
                {
                    NoteId = id,
                    Title = "Test Note",
                    Content = "Test content",
                    UserId = userId,
                    CreatedAt = DateTime.UtcNow,
                    UpdatedAt = DateTime.UtcNow
                });

            // Mock AtomRepository - return empty list by default
            _mockAtomRepository.Setup(x => x.GetByNoteIdAsync(It.IsAny<string>(), It.IsAny<bool>()))
                .ReturnsAsync(new List<Atom>());
        }

        [Fact]
        public async Task CreateNote_ValidRequest_ReturnsSuccessResponse()
        {
            // Arrange
            var request = new CreateNoteRequest
            {
                Title = "Test Note",
                Content = "This is a test note content with some meaningful text.",
                Format = "cornell",
                Tags = new List<string> { "test", "sample" },
                SourceType = "manual",
                SourceUrl = "https://example.com",
                UserId = _testUserId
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
            var response = await _createHandler.HandleAsync(apiRequest, _lambdaContext);

            // Assert
            Assert.NotNull(response);
            Assert.NotNull(response.Body);
            Assert.Equal(201, response.StatusCode);
            
            var responseBody = JsonHelper.Deserialize<ApiResponse<NoteResponse>>(response.Body);
            Assert.True(responseBody.Success);
            Assert.NotNull(responseBody.Data);
            Assert.Equal(request.Title, responseBody.Data.Title);
            Assert.Equal(request.Content, responseBody.Data.Content);
            Assert.Equal(request.Format, responseBody.Data.Format);
            Assert.Equal(request.UserId, responseBody.Data.UserId);
            Assert.NotNull(responseBody.Data.NoteId);
            Assert.NotNull(responseBody.Data.CreatedAt);
            Assert.NotNull(responseBody.Data.UpdatedAt);

            // Verify mocks were called
            _mockNoteRepository.Verify(x => x.CreateAsync(It.IsAny<Note>()), Times.Once);
        }

        [Fact]
        public async Task CreateNote_EmptyTitle_ReturnsBadRequest()
        {
            // Arrange
            var request = new CreateNoteRequest
            {
                Title = "",
                Content = "This is a test note content.",
                Format = "cornell",
                UserId = _testUserId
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
            var response = await _createHandler.HandleAsync(apiRequest, _lambdaContext);

            // Assert
            Assert.NotNull(response);
            Assert.Equal(400, response.StatusCode);
            Assert.NotNull(response.Body);
            
            var responseBody = JsonHelper.Deserialize<ApiResponse<object>>(response.Body);
            Assert.False(responseBody.Success);
            Assert.Contains("Title", responseBody.Message);

            // Verify mocks were NOT called for invalid request
            _mockNoteRepository.Verify(x => x.CreateAsync(It.IsAny<Note>()), Times.Never);
        }

        [Fact]
        public async Task CreateNote_EmptyContent_ReturnsBadRequest()
        {
            // Arrange
            var request = new CreateNoteRequest
            {
                Title = "Test Note",
                Content = "",
                Format = "cornell",
                UserId = _testUserId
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
            var response = await _createHandler.HandleAsync(apiRequest, _lambdaContext);

            // Assert
            Assert.NotNull(response);
            Assert.Equal(400, response.StatusCode);
            Assert.NotNull(response.Body);
            
            var responseBody = JsonHelper.Deserialize<ApiResponse<object>>(response.Body);
            Assert.False(responseBody.Success);
            Assert.Contains("Content", responseBody.Message);

            // Verify mocks were NOT called for invalid request
            _mockNoteRepository.Verify(x => x.CreateAsync(It.IsAny<Note>()), Times.Never);
        }

        [Fact]
        public async Task CreateNote_NullUserId_UsesAnonymous()
        {
            // Arrange
            var request = new CreateNoteRequest
            {
                Title = "Test Note",
                Content = "This is a test note content.",
                Format = "cornell",
                UserId = null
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
            var response = await _createHandler.HandleAsync(apiRequest, _lambdaContext);

            // Assert
            Assert.NotNull(response);
            Assert.Equal(201, response.StatusCode);
            Assert.NotNull(response.Body);
            
            var responseBody = JsonHelper.Deserialize<ApiResponse<NoteResponse>>(response.Body);
            Assert.True(responseBody.Success);
            Assert.NotNull(responseBody.Data);
            Assert.Equal("anonymous", responseBody.Data.UserId);

            // Verify mocks were called
            _mockNoteRepository.Verify(x => x.CreateAsync(It.Is<Note>(n => n.UserId == "anonymous")), Times.Once);
        }

        [Fact]
        public async Task CreateNote_WithHtmlContent_StripsHtmlTags()
        {
            // Arrange
            var htmlContent = "<p>This is <strong>bold</strong> text with <em>emphasis</em>.</p>";

            var request = new CreateNoteRequest
            {
                Title = "Test Note",
                Content = htmlContent,
                Format = "cornell",
                UserId = _testUserId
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
            var response = await _createHandler.HandleAsync(apiRequest, _lambdaContext);

            // Assert
            Assert.NotNull(response);
            Assert.Equal(201, response.StatusCode);
            
            var responseBody = JsonHelper.Deserialize<ApiResponse<NoteResponse>>(response.Body);
            Assert.True(responseBody.Success);
            Assert.NotNull(responseBody.Data);
            Assert.DoesNotContain("<p>", responseBody.Data.Content);
            Assert.DoesNotContain("<strong>", responseBody.Data.Content);
            Assert.DoesNotContain("<em>", responseBody.Data.Content);
            Assert.Contains("This is bold text with emphasis", responseBody.Data.Content);

            // Verify note was created
            _mockNoteRepository.Verify(x => x.CreateAsync(It.IsAny<Note>()), Times.Once);
        }

        [Fact]
        public async Task CreateNote_WithTags_StoresTagsCorrectly()
        {
            // Arrange
            var tags = new List<string> { "programming", "csharp", "testing" };
            var request = new CreateNoteRequest
            {
                Title = "Test Note",
                Content = "This is a test note content.",
                Format = "cornell",
                Tags = tags,
                UserId = _testUserId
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
            var response = await _createHandler.HandleAsync(apiRequest, _lambdaContext);

            // Assert
            Assert.NotNull(response);
            Assert.Equal(201, response.StatusCode);
            
            var responseBody = JsonHelper.Deserialize<ApiResponse<NoteResponse>>(response.Body);
            Assert.True(responseBody.Success);
            Assert.NotNull(responseBody.Data);
            Assert.Equal(tags.OrderBy(x => x).ToList(), responseBody.Data.Tags.OrderBy(x => x).ToList());

            // Verify note was created with correct tags
            _mockNoteRepository.Verify(x => x.CreateAsync(It.Is<Note>(n => n.Tags.SetEquals(tags))), Times.Once);
        }

        [Fact]
        public async Task CreateNote_InvalidJson_ReturnsBadRequest()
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
            var response = await _createHandler.HandleAsync(apiRequest, _lambdaContext);

            // Assert
            Assert.NotNull(response);
            Assert.Equal(400, response.StatusCode);
            Assert.NotNull(response.Body);
            
            var responseBody = JsonHelper.Deserialize<ApiResponse<object>>(response.Body);
            Assert.False(responseBody.Success);
            Assert.Contains("JSON", responseBody.Message);

            // Verify mocks were NOT called for invalid request
            _mockNoteRepository.Verify(x => x.CreateAsync(It.IsAny<Note>()), Times.Never);
        }

        [Fact]
        public async Task CreateNote_WithDifferentFormats_StoresFormatCorrectly()
        {
            // Arrange
            var formats = new[] { "cornell", "mindmap", "outline", "flowchart" };

            foreach (var format in formats)
            {
                var request = new CreateNoteRequest
                {
                    Title = $"Test Note - {format}",
                    Content = "This is a test note content.",
                    Format = format,
                    UserId = _testUserId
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
                var response = await _createHandler.HandleAsync(apiRequest, _lambdaContext);

                // Assert
                Assert.NotNull(response);
                Assert.Equal(201, response.StatusCode);
                
                var responseBody = JsonHelper.Deserialize<ApiResponse<NoteResponse>>(response.Body);
                Assert.True(responseBody.Success);
                Assert.NotNull(responseBody.Data);
                Assert.Equal(format, responseBody.Data.Format);

                // Verify note was created with correct format
                _mockNoteRepository.Verify(x => x.CreateAsync(It.Is<Note>(n => n.Format == format)), Times.Once);
            }
        }

        [Fact]
        public async Task CreateNote_WithLongContent_CalculatesMetricsCorrectly()
        {
            // Arrange
            var longContent = new string('a', 1000); // 1000 characters
            var request = new CreateNoteRequest
            {
                Title = "Test Note with Long Content",
                Content = longContent,
                Format = "cornell",
                UserId = _testUserId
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
            var response = await _createHandler.HandleAsync(apiRequest, _lambdaContext);

            // Assert
            Assert.NotNull(response);
            Assert.Equal(201, response.StatusCode);
            
            var responseBody = JsonHelper.Deserialize<ApiResponse<NoteResponse>>(response.Body);
            Assert.True(responseBody.Success);
            Assert.NotNull(responseBody.Data);
            Assert.Equal(longContent, responseBody.Data.Content);
            Assert.True(responseBody.Data.WordCount > 0);

            // Verify note was created with correct content
            _mockNoteRepository.Verify(x => x.CreateAsync(It.Is<Note>(n => n.Content == longContent)), Times.Once);
        }

        [Fact]
        public async Task CreateNote_DatabaseError_ReturnsInternalServerError()
        {
            // Arrange - Setup mock to throw exception
            _mockNoteRepository.Setup(x => x.CreateAsync(It.IsAny<Note>()))
                .ThrowsAsync(new Exception("Database connection failed"));

            var request = new CreateNoteRequest
            {
                Title = "Test Note",
                Content = "This is a test note content.",
                Format = "cornell",
                UserId = _testUserId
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
            var response = await _createHandler.HandleAsync(apiRequest, _lambdaContext);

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
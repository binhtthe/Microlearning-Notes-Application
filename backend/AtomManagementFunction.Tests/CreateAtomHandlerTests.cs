using System;
using System.Collections.Generic;
using System.Threading.Tasks;
using Amazon.Lambda.APIGatewayEvents;
using Amazon.Lambda.Core;
using Amazon.Lambda.TestUtilities;
using Common.Requests;
using Common.Responses;
using Moq;
using Xunit;
using static Common.Requests.AtomRequests;
using static Common.Responses.AtomResponses;

namespace AtomManagementFunction.Tests
{
    public class CreateAtomHandlerTests
    {
        private readonly Mock<ILambdaContext> _mockContext;
        private readonly Mock<ILambdaLogger> _mockLogger;
        private readonly Mock<IAtomService> _mockAtomService;

        public CreateAtomHandlerTests()
        {
            _mockContext = new Mock<ILambdaContext>();
            _mockLogger = new Mock<ILambdaLogger>();
            _mockAtomService = new Mock<IAtomService>();
            
            _mockContext.Setup(x => x.Logger).Returns(_mockLogger.Object);
        }

        [Fact]
        public async Task HandleAsync_ValidRequestWithFullData_ReturnsSuccessResponse()
        {
            // Arrange
            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                Body = System.Text.Json.JsonSerializer.Serialize(new CreateAtomRequest
                {
                    UserId = "user123",
                    Content = "Test atom content",
                    ParentAtomId = "parent123",
                    NoteId = "note123",
                    Title = "Test Atom",
                    Type = "concept",
                    ImportanceScore = 4.0m,
                    DifficultyScore = 3.0m,
                    Tags = new List<string> { "test", "example" }
                })
            };

            var expectedResponse = new CreateAtomResponse
            {
                Atom = new AtomResponse
                {
                    AtomId = "atom123",
                    UserId = "user123",
                    Content = "Test atom content",
                    ParentAtomId = "parent123",
                    NoteId = "note123",
                    Title = "Test Atom",
                    Type = "concept",
                    ImportanceScore = 4.0m,
                    DifficultyScore = 3.0m,
                    Tags = new List<string> { "test", "example" },
                    CreatedAt = DateTime.UtcNow
                },
                Message = "Atom created successfully"
            };

            _mockAtomService.Setup(x => x.CreateAtomAsync(It.IsAny<CreateAtomRequest>()))
                .ReturnsAsync(expectedResponse);

            var handler = new CreateAtomHandlerWrapper(_mockAtomService.Object);

            // Act
            var result = await handler.HandleAsync(request, _mockContext.Object);

            // Assert
            Assert.Equal(201, result.StatusCode);
            Assert.Equal("application/json", result.Headers["Content-Type"]);
            
            // Debug: Print the actual response body
            Console.WriteLine($"Response Body: {result.Body}");
            
            // Deserialize using JsonDocument to handle camelCase
            using var doc = System.Text.Json.JsonDocument.Parse(result.Body);
            var message = doc.RootElement.GetProperty("message").GetString();
            Assert.Equal("Atom created successfully", message);
            var atom = doc.RootElement.GetProperty("atom");
            Assert.Equal("atom123", atom.GetProperty("atomId").GetString());
            Assert.Equal("user123", atom.GetProperty("userId").GetString());
            Assert.Equal("Test atom content", atom.GetProperty("content").GetString());
            Assert.Equal("parent123", atom.GetProperty("parentAtomId").GetString());
            Assert.Equal("note123", atom.GetProperty("noteId").GetString());
        }

        [Fact]
        public async Task HandleAsync_ValidRequestWithMinimalData_ReturnsSuccessResponse()
        {
            // Arrange
            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                Body = System.Text.Json.JsonSerializer.Serialize(new CreateAtomRequest
                {
                    UserId = "user123",
                    Content = "Minimal content"
                })
            };

            var expectedResponse = new CreateAtomResponse
            {
                Atom = new AtomResponse
                {
                    AtomId = "atom123",
                    UserId = "user123",
                    Content = "Minimal content",
                    CreatedAt = DateTime.UtcNow
                },
                Message = "Atom created successfully"
            };

            _mockAtomService.Setup(x => x.CreateAtomAsync(It.IsAny<CreateAtomRequest>()))
                .ReturnsAsync(expectedResponse);

            var handler = new CreateAtomHandlerWrapper(_mockAtomService.Object);

            // Act
            var result = await handler.HandleAsync(request, _mockContext.Object);

            // Assert
            Assert.Equal(201, result.StatusCode);
            Assert.Equal("application/json", result.Headers["Content-Type"]);
            Console.WriteLine($"Response Body: {result.Body}");
            using var doc = System.Text.Json.JsonDocument.Parse(result.Body);
            var message = doc.RootElement.GetProperty("message").GetString();
            Assert.Equal("Atom created successfully", message);
            var atom = doc.RootElement.GetProperty("atom");
            Assert.Equal("atom123", atom.GetProperty("atomId").GetString());
            Assert.Equal("user123", atom.GetProperty("userId").GetString());
            Assert.Equal("Minimal content", atom.GetProperty("content").GetString());
        }

        [Fact]
        public async Task HandleAsync_EmptyRequestBody_ReturnsBadRequest()
        {
            // Arrange
            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                Body = ""
            };

            var handler = new CreateAtomHandlerWrapper(_mockAtomService.Object);

            // Act
            var result = await handler.HandleAsync(request, _mockContext.Object);

            // Assert
            Assert.Equal(400, result.StatusCode);
            Assert.Contains("Request body is required", result.Body);
        }

        [Fact]
        public async Task HandleAsync_NullRequestBody_ReturnsBadRequest()
        {
            // Arrange
            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                Body = null
            };

            var handler = new CreateAtomHandlerWrapper(_mockAtomService.Object);

            // Act
            var result = await handler.HandleAsync(request, _mockContext.Object);

            // Assert
            Assert.Equal(400, result.StatusCode);
            Assert.Contains("Request body is required", result.Body);
        }

        [Fact]
        public async Task HandleAsync_InvalidJson_ReturnsBadRequest()
        {
            // Arrange
            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                Body = "{ invalid json }"
            };

            var handler = new CreateAtomHandlerWrapper(_mockAtomService.Object);

            // Act
            var result = await handler.HandleAsync(request, _mockContext.Object);

            // Assert
            Assert.Equal(400, result.StatusCode);
            Assert.Contains("Invalid JSON in request body", result.Body);
        }

        [Fact]
        public async Task HandleAsync_EmptyUserId_ReturnsBadRequest()
        {
            // Arrange
            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                Body = System.Text.Json.JsonSerializer.Serialize(new CreateAtomRequest
                {
                    UserId = "",
                    Content = "Valid content"
                })
            };

            var handler = new CreateAtomHandlerWrapper(_mockAtomService.Object);

            // Act
            var result = await handler.HandleAsync(request, _mockContext.Object);

            // Assert
            Assert.Equal(400, result.StatusCode);
            Assert.Contains("UserId and Content are required", result.Body);
        }

        [Fact]
        public async Task HandleAsync_NullUserId_ReturnsBadRequest()
        {
            // Arrange
            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                Body = System.Text.Json.JsonSerializer.Serialize(new CreateAtomRequest
                {
                    UserId = null,
                    Content = "Valid content"
                })
            };

            var handler = new CreateAtomHandlerWrapper(_mockAtomService.Object);

            // Act
            var result = await handler.HandleAsync(request, _mockContext.Object);

            // Assert
            Assert.Equal(400, result.StatusCode);
            Assert.Contains("UserId and Content are required", result.Body);
        }

        [Fact]
        public async Task HandleAsync_EmptyContent_ReturnsBadRequest()
        {
            // Arrange
            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                Body = System.Text.Json.JsonSerializer.Serialize(new CreateAtomRequest
                {
                    UserId = "user123",
                    Content = ""
                })
            };

            var handler = new CreateAtomHandlerWrapper(_mockAtomService.Object);

            // Act
            var result = await handler.HandleAsync(request, _mockContext.Object);

            // Assert
            Assert.Equal(400, result.StatusCode);
            Assert.Contains("UserId and Content are required", result.Body);
        }

        [Fact]
        public async Task HandleAsync_NullContent_ReturnsBadRequest()
        {
            // Arrange
            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                Body = System.Text.Json.JsonSerializer.Serialize(new CreateAtomRequest
                {
                    UserId = "user123",
                    Content = null
                })
            };

            var handler = new CreateAtomHandlerWrapper(_mockAtomService.Object);

            // Act
            var result = await handler.HandleAsync(request, _mockContext.Object);

            // Assert
            Assert.Equal(400, result.StatusCode);
            Assert.Contains("UserId and Content are required", result.Body);
        }

        [Fact]
        public async Task HandleAsync_BothUserIdAndContentEmpty_ReturnsBadRequest()
        {
            // Arrange
            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                Body = System.Text.Json.JsonSerializer.Serialize(new CreateAtomRequest
                {
                    UserId = "",
                    Content = ""
                })
            };

            var handler = new CreateAtomHandlerWrapper(_mockAtomService.Object);

            // Act
            var result = await handler.HandleAsync(request, _mockContext.Object);

            // Assert
            Assert.Equal(400, result.StatusCode);
            Assert.Contains("UserId and Content are required", result.Body);
        }

        [Fact]
        public async Task HandleAsync_ServiceThrowsException_ReturnsInternalServerError()
        {
            // Arrange
            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                Body = System.Text.Json.JsonSerializer.Serialize(new CreateAtomRequest
                {
                    UserId = "user123",
                    Content = "Valid content"
                })
            };

            _mockAtomService.Setup(x => x.CreateAtomAsync(It.IsAny<CreateAtomRequest>()))
                .ThrowsAsync(new Exception("Database connection failed"));

            var handler = new CreateAtomHandlerWrapper(_mockAtomService.Object);

            // Act
            var result = await handler.HandleAsync(request, _mockContext.Object);

            // Assert
            Assert.Equal(500, result.StatusCode);
            Assert.Contains("Internal server error", result.Body);
            Assert.Contains("Database connection failed", result.Body);
        }

        [Fact]
        public void Constructor_NullAtomService_ThrowsArgumentNullException()
        {
            // Act & Assert
            Assert.Throws<ArgumentNullException>(() => new CreateAtomHandlerWrapper(null));
        }

        [Fact]
        public async Task HandleAsync_ValidRequest_ReturnsCorrectHeaders()
        {
            // Arrange
            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                Body = System.Text.Json.JsonSerializer.Serialize(new CreateAtomRequest
                {
                    UserId = "user123",
                    Content = "Test content"
                })
            };

            var expectedResponse = new CreateAtomResponse
            {
                Atom = new AtomResponse
                {
                    AtomId = "atom123",
                    UserId = "user123",
                    Content = "Test content",
                    CreatedAt = DateTime.UtcNow
                },
                Message = "Atom created successfully"
            };

            _mockAtomService.Setup(x => x.CreateAtomAsync(It.IsAny<CreateAtomRequest>()))
                .ReturnsAsync(expectedResponse);

            var handler = new CreateAtomHandlerWrapper(_mockAtomService.Object);

            // Act
            var result = await handler.HandleAsync(request, _mockContext.Object);

            // Assert
            Assert.Equal(201, result.StatusCode);
            Assert.Equal("application/json", result.Headers["Content-Type"]);
            Assert.True(result.Headers.ContainsKey("Content-Type"));
        }

        [Fact]
        public async Task HandleAsync_ValidRequest_LogsSuccess()
        {
            // Arrange
            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                Body = System.Text.Json.JsonSerializer.Serialize(new CreateAtomRequest
                {
                    UserId = "user123",
                    Content = "Test content"
                })
            };

            var expectedResponse = new CreateAtomResponse
            {
                Atom = new AtomResponse
                {
                    AtomId = "atom123",
                    UserId = "user123",
                    Content = "Test content",
                    CreatedAt = DateTime.UtcNow
                },
                Message = "Atom created successfully"
            };

            _mockAtomService.Setup(x => x.CreateAtomAsync(It.IsAny<CreateAtomRequest>()))
                .ReturnsAsync(expectedResponse);

            var handler = new CreateAtomHandlerWrapper(_mockAtomService.Object);

            // Act
            var result = await handler.HandleAsync(request, _mockContext.Object);

            // Assert
            Assert.Equal(201, result.StatusCode);
            _mockLogger.Verify(x => x.LogInformation(It.Is<string>(s => s.Contains("Creating new atom"))), Times.AtLeastOnce);
        }

        [Fact]
        public async Task HandleAsync_ServiceException_LogsError()
        {
            // Arrange
            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                Body = System.Text.Json.JsonSerializer.Serialize(new CreateAtomRequest
                {
                    UserId = "user123",
                    Content = "Test content"
                })
            };

            _mockAtomService.Setup(x => x.CreateAtomAsync(It.IsAny<CreateAtomRequest>()))
                .ThrowsAsync(new Exception("Test exception"));

            var handler = new CreateAtomHandlerWrapper(_mockAtomService.Object);

            // Act
            var result = await handler.HandleAsync(request, _mockContext.Object);

            // Assert
            Assert.Equal(500, result.StatusCode);
            _mockLogger.Verify(x => x.LogError(It.Is<string>(s => s.Contains("Error in CreateAtomHandler"))), Times.AtLeastOnce);
        }
    }
}
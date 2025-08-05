using System;
using System.Collections.Generic;
using System.Threading.Tasks;
using Amazon.Lambda.APIGatewayEvents;
using Amazon.Lambda.Core;
using AtomManagementFunction.Handlers;
using AtomManagementFunction.Services;
using Common.Helpers;
using Common.Requests;
using Moq;
using Xunit;
using static Common.Responses.AtomResponses;

namespace AtomManagementFunction.Tests
{
    public class ExtractAtomsHandlerTests
    {
        private readonly Mock<IKnowledgeExtractionService> _mockKnowledgeExtractionService;
        private readonly Mock<ILambdaContext> _mockContext;
        private readonly Mock<ILambdaLogger> _mockLogger;
        private readonly ExtractAtomsHandler _handler;

        public ExtractAtomsHandlerTests()
        {
            _mockKnowledgeExtractionService = new Mock<IKnowledgeExtractionService>();
            _mockContext = new Mock<ILambdaContext>();
            _mockLogger = new Mock<ILambdaLogger>();

            _mockContext.Setup(x => x.Logger).Returns(_mockLogger.Object);

            _handler = new ExtractAtomsHandler(_mockKnowledgeExtractionService.Object);
        }

        [Fact]
        public async Task HandleAsync_RequestBodyEmpty_ReturnsBadRequest()
        {
            // Arrange
            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                Body = null
            };

            // Act
            var result = await _handler.HandleAsync(request, _mockContext.Object);

            // Assert
            Assert.Equal(400, result.StatusCode);
            Assert.Contains("Request body is required", result.Body);
            
            // Verify CORS headers
            Assert.True(result.Headers.ContainsKey("Access-Control-Allow-Origin"));
            Assert.Equal("*", result.Headers["Access-Control-Allow-Origin"]);
            Assert.True(result.Headers.ContainsKey("Content-Type"));
            Assert.Equal("application/json", result.Headers["Content-Type"]);
        }

        [Fact]
        public async Task HandleAsync_RequestBodyEmptyString_ReturnsBadRequest()
        {
            // Arrange
            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                Body = ""
            };

            // Act
            var result = await _handler.HandleAsync(request, _mockContext.Object);

            // Assert
            Assert.Equal(400, result.StatusCode);
            Assert.Contains("Request body is required", result.Body);
        }

        [Fact]
        public async Task HandleAsync_InvalidJson_ReturnsInternalServerError()
        {
            // Arrange
            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                Body = "{ invalid json format }"
            };

            // Act
            var result = await _handler.HandleAsync(request, _mockContext.Object);

            // Assert
            Assert.Equal(500, result.StatusCode);
            Assert.Contains("Internal server error", result.Body);
        }

        [Fact]
        public async Task HandleAsync_MissingUserId_ReturnsBadRequest()
        {
            // Arrange
            var extractRequest = new AtomRequests.ExtractAtomsRequest
            {
                UserId = null,
                Content = "Test content"
            };

            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                Body = JsonHelper.Serialize(extractRequest)
            };

            // Act
            var result = await _handler.HandleAsync(request, _mockContext.Object);

            // Assert
            Assert.Equal(400, result.StatusCode);
            Assert.Contains("UserId is required", result.Body);
        }

        [Fact]
        public async Task HandleAsync_EmptyUserId_ReturnsBadRequest()
        {
            // Arrange
            var extractRequest = new AtomRequests.ExtractAtomsRequest
            {
                UserId = "",
                Content = "Test content"
            };

            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                Body = JsonHelper.Serialize(extractRequest)
            };

            // Act
            var result = await _handler.HandleAsync(request, _mockContext.Object);

            // Assert
            Assert.Equal(400, result.StatusCode);
            Assert.Contains("UserId is required", result.Body);
        }

        [Fact]
        public async Task HandleAsync_MissingContent_ReturnsBadRequest()
        {
            // Arrange
            var extractRequest = new AtomRequests.ExtractAtomsRequest
            {
                UserId = "user-123",
                Content = null
            };

            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                Body = JsonHelper.Serialize(extractRequest)
            };

            // Act
            var result = await _handler.HandleAsync(request, _mockContext.Object);

            // Assert
            Assert.Equal(400, result.StatusCode);
            Assert.Contains("Content is required", result.Body);
        }

        [Fact]
        public async Task HandleAsync_EmptyContent_ReturnsBadRequest()
        {
            // Arrange
            var extractRequest = new AtomRequests.ExtractAtomsRequest
            {
                UserId = "user-123",
                Content = ""
            };

            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                Body = JsonHelper.Serialize(extractRequest)
            };

            // Act
            var result = await _handler.HandleAsync(request, _mockContext.Object);

            // Assert
            Assert.Equal(400, result.StatusCode);
            Assert.Contains("Content is required", result.Body);
        }

        [Fact]
        public async Task HandleAsync_ExtractionSuccess_ReturnsSuccessResponse()
        {
            // Arrange
            var extractRequest = new AtomRequests.ExtractAtomsRequest
            {
                UserId = "user-123",
                Content = "This is test content for atom extraction. It contains various concepts that should be extracted as knowledge atoms.",
                NoteId = "note-456"
            };

            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                Body = JsonHelper.Serialize(extractRequest)
            };

            var expectedResponse = new ExtractAtomsResponse
            {
                Success = true,
                TotalConcepts = 5,
                ExtractedAtoms = new List<AtomResponse>
                {
                    new AtomResponse
                    {
                        AtomId = "atom-1",
                        Title = "Test Concept",
                        Content = "Test content",
                        UserId = "user-123"
                    }
                },
                Message = "Successfully extracted atoms"
            };

            _mockKnowledgeExtractionService
                .Setup(x => x.ExtractAtomsFromTextAsync(
                    It.IsAny<string>(),
                    It.IsAny<string>(),
                    It.IsAny<string>(),
                    It.IsAny<int>(),
                    It.IsAny<int>(),
                    It.IsAny<bool>()))
                .ReturnsAsync(expectedResponse);

            // Act
            var result = await _handler.HandleAsync(request, _mockContext.Object);

            // Assert
            Assert.Equal(200, result.StatusCode);

            var responseBody = JsonHelper.Deserialize<ExtractAtomsResponse>(result.Body);
            Assert.True(responseBody.Success);
            Assert.Equal(5, responseBody.TotalConcepts);
            Assert.Single(responseBody.ExtractedAtoms);

            // Verify CORS headers
            Assert.True(result.Headers.ContainsKey("Access-Control-Allow-Origin"));
            Assert.Equal("*", result.Headers["Access-Control-Allow-Origin"]);
        }

        [Fact]
        public async Task HandleAsync_ServiceExtractionFailure_ReturnsInternalServerError()
        {
            // Arrange
            var extractRequest = new AtomRequests.ExtractAtomsRequest
            {
                UserId = "user-123",
                Content = "Test content"
            };

            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                Body = JsonHelper.Serialize(extractRequest)
            };

            var failedResponse = new ExtractAtomsResponse
            {
                Success = false,
                Error = "AI service unavailable",
                Message = "Failed to extract atoms"
            };

            _mockKnowledgeExtractionService
                .Setup(x => x.ExtractAtomsFromTextAsync(
                    It.IsAny<string>(),
                    It.IsAny<string>(),
                    It.IsAny<string>(),
                    It.IsAny<int>(),
                    It.IsAny<int>(),
                    It.IsAny<bool>()))
                .ReturnsAsync(failedResponse);

            // Act
            var result = await _handler.HandleAsync(request, _mockContext.Object);

            // Assert
            Assert.Equal(500, result.StatusCode);

            var responseBody = JsonHelper.Deserialize<ExtractAtomsResponse>(result.Body);
            Assert.False(responseBody.Success);
            Assert.Equal("AI service unavailable", responseBody.Error);
        }

        [Fact]
        public async Task HandleAsync_ServiceException_ReturnsInternalServerError()
        {
            // Arrange
            var extractRequest = new AtomRequests.ExtractAtomsRequest
            {
                UserId = "user-123",
                Content = "Test content"
            };

            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                Body = JsonHelper.Serialize(extractRequest)
            };

            var exception = new Exception("Unexpected error");

            _mockKnowledgeExtractionService
                .Setup(x => x.ExtractAtomsFromTextAsync(
                    It.IsAny<string>(),
                    It.IsAny<string>(),
                    It.IsAny<string>(),
                    It.IsAny<int>(),
                    It.IsAny<int>(),
                    It.IsAny<bool>()))
                .ThrowsAsync(exception);

            // Act
            var result = await _handler.HandleAsync(request, _mockContext.Object);

            // Assert
            Assert.Equal(500, result.StatusCode);

            var responseBody = JsonHelper.Deserialize<ExtractAtomsResponse>(result.Body);
            Assert.False(responseBody.Success);
            Assert.Equal("Unexpected error", responseBody.Error);
            Assert.Equal("Internal server error during atom extraction", responseBody.Message);
        }

        [Fact]
        public async Task HandleAsync_CallsServiceWithOptimalChunkParameters()
        {
            // Arrange
            var extractRequest = new AtomRequests.ExtractAtomsRequest
            {
                UserId = "user-123",
                Content = "This is test content for atom extraction. It contains various concepts that should be extracted as knowledge atoms.",
                NoteId = "note-456"
            };

            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                Body = JsonHelper.Serialize(extractRequest)
            };

            _mockKnowledgeExtractionService
                .Setup(x => x.ExtractAtomsFromTextAsync(
                    It.IsAny<string>(),
                    It.IsAny<string>(),
                    It.IsAny<string>(),
                    It.IsAny<int>(),
                    It.IsAny<int>(),
                    It.IsAny<bool>()))
                .ReturnsAsync(new ExtractAtomsResponse { Success = true });

            // Act
            await _handler.HandleAsync(request, _mockContext.Object);

            // Assert
            _mockKnowledgeExtractionService.Verify(x => x.ExtractAtomsFromTextAsync(
                extractRequest.Content,
                extractRequest.UserId,
                extractRequest.NoteId,
                extractRequest.GetOptimalChunkSize(),
                extractRequest.GetOptimalChunkOverlap(),
                true // enableDensityControl should be true by default
            ), Times.Once);
        }
    }
}
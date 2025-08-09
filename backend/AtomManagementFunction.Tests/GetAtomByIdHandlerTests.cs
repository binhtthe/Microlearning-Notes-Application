using System;
using System.Collections.Generic;
using System.Threading.Tasks;
using Amazon.Lambda.APIGatewayEvents;
using Amazon.Lambda.Core;
using AtomManagementFunction.Handlers;
using AtomManagementFunction.Services;
using Common.Helpers;
using Moq;
using Xunit;
using static Common.Responses.AtomResponses;

namespace AtomManagementFunction.Tests
{
    // Interface để mock AtomService
    public interface IGetAtomByIdServiceWrapper
    {
        Task<AtomResponse> GetAtomByIdAsync(string atomId);
    }

    // Wrapper class để wrap AtomService
    public class GetAtomByIdServiceWrapper : IGetAtomByIdServiceWrapper
    {
        private readonly AtomService _atomService;

        public GetAtomByIdServiceWrapper(AtomService atomService)
        {
            _atomService = atomService ?? throw new ArgumentNullException(nameof(atomService));
        }

        public async Task<AtomResponse> GetAtomByIdAsync(string atomId)
        {
            return await _atomService.GetAtomByIdAsync(atomId);
        }
    }

    // Wrapper cho GetAtomByIdHandler để inject IGetAtomByIdServiceWrapper
    public class GetAtomByIdHandlerWrapper
    {
        private readonly IGetAtomByIdServiceWrapper _atomServiceWrapper;

        public GetAtomByIdHandlerWrapper(IGetAtomByIdServiceWrapper atomServiceWrapper)
        {
            _atomServiceWrapper = atomServiceWrapper ?? throw new ArgumentNullException(nameof(atomServiceWrapper));
        }

        public async Task<APIGatewayHttpApiV2ProxyResponse> HandleAsync(APIGatewayHttpApiV2ProxyRequest request, ILambdaContext context)
        {
            try
            {
                // Log the full request path for debugging
                context.Logger.LogInformation($"Full request path: {request.RequestContext.Http.Path}");
                context.Logger.LogInformation($"Raw path: {request.RawPath}");

                // Extract atomId from path parameters
                var atomId = ExtractAtomIdFromPath(request.RequestContext.Http.Path);

                // Log the extracted atom ID for debugging
                context.Logger.LogInformation($"Extracted atom ID: '{atomId}'");

                if (string.IsNullOrEmpty(atomId))
                {
                    context.Logger.LogWarning($"AtomId extraction failed from path: {request.RequestContext.Http.Path}");
                    return new APIGatewayHttpApiV2ProxyResponse
                    {
                        StatusCode = 400,
                        Body = JsonHelper.Serialize(new { Message = "AtomId path parameter is required", Path = request.RequestContext.Http.Path }),
                        Headers = new Dictionary<string, string> { { "Content-Type", "application/json" } }
                    };
                }

                context.Logger.LogInformation($"Getting atom by ID: {atomId}");

                var response = await _atomServiceWrapper.GetAtomByIdAsync(atomId);

                if (response == null)
                {
                    context.Logger.LogWarning($"Atom not found for ID: {atomId}");
                    return new APIGatewayHttpApiV2ProxyResponse
                    {
                        StatusCode = 404,
                        Body = JsonHelper.Serialize(new { Message = "Atom not found" }),
                        Headers = new Dictionary<string, string> { { "Content-Type", "application/json" } }
                    };
                }

                context.Logger.LogInformation($"Successfully retrieved atom: {response.AtomId}, Title: {response.Title}");
                var serializedResponse = JsonHelper.Serialize(response);
                context.Logger.LogInformation($"Serialized response: {serializedResponse}");

                return new APIGatewayHttpApiV2ProxyResponse
                {
                    StatusCode = 200,
                    Body = serializedResponse,
                    Headers = new Dictionary<string, string> { { "Content-Type", "application/json" } }
                };
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"Error in GetAtomByIdHandler: {ex.Message}");
                return new APIGatewayHttpApiV2ProxyResponse
                {
                    StatusCode = 500,
                    Body = JsonHelper.Serialize(new { Message = "Internal server error", Error = ex.Message }),
                    Headers = new Dictionary<string, string> { { "Content-Type", "application/json" } }
                };
            }
        }

        private string ExtractAtomIdFromPath(string path)
        {
            if (string.IsNullOrEmpty(path))
                return null;

            // Extract atomId from path like "/atoms/{atomId}" or "atoms/{atomId}"
            var segments = path.Split('/', StringSplitOptions.RemoveEmptyEntries);

            // Find the "atoms" segment and get the next one
            for (int i = 0; i < segments.Length - 1; i++)
            {
                if (segments[i].Equals("atoms", StringComparison.OrdinalIgnoreCase))
                {
                    var atomId = segments[i + 1];
                    // Validate that the atomId is not empty and not another known endpoint
                    if (!string.IsNullOrEmpty(atomId) &&
                        !atomId.Equals("user", StringComparison.OrdinalIgnoreCase))
                    {
                        return atomId;
                    }
                }
            }

            return null;
        }
    }

    public class GetAtomByIdHandlerTests
    {
        private readonly Mock<IGetAtomByIdServiceWrapper> _mockAtomServiceWrapper;
        private readonly Mock<ILambdaContext> _mockContext;
        private readonly Mock<ILambdaLogger> _mockLogger;
        private readonly GetAtomByIdHandlerWrapper _handler;

        public GetAtomByIdHandlerTests()
        {
            _mockAtomServiceWrapper = new Mock<IGetAtomByIdServiceWrapper>();
            _mockContext = new Mock<ILambdaContext>();
            _mockLogger = new Mock<ILambdaLogger>();

            _mockContext.Setup(x => x.Logger).Returns(_mockLogger.Object);

            _handler = new GetAtomByIdHandlerWrapper(_mockAtomServiceWrapper.Object);
        }

        [Fact]
        public async Task HandleAsync_GetAtomByIdSuccess_ReturnsSuccessResponse()
        {
            // Arrange
            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                RequestContext = new APIGatewayHttpApiV2ProxyRequest.ProxyRequestContext
                {
                    Http = new APIGatewayHttpApiV2ProxyRequest.HttpDescription
                    {
                        Path = "/atoms/atom-123"
                    }
                }
            };

            var expectedResponse = new AtomResponse
            {
                AtomId = "atom-123",
                Title = "Test Atom",
                Content = "Test content",
                UserId = "user-123",
                Type = "concept",
                NoteId = "note-456",
                CreatedAt = DateTime.UtcNow,
                UpdatedAt = DateTime.UtcNow
            };

            _mockAtomServiceWrapper
                .Setup(x => x.GetAtomByIdAsync("atom-123"))
                .ReturnsAsync(expectedResponse);

            // Act
            var result = await _handler.HandleAsync(request, _mockContext.Object);

            // Assert
            Assert.Equal(200, result.StatusCode);
            Assert.True(result.Headers.ContainsKey("Content-Type"));
            Assert.Equal("application/json", result.Headers["Content-Type"]);

            var responseBody = JsonHelper.Deserialize<AtomResponse>(result.Body);
            Assert.Equal("atom-123", responseBody.AtomId);
            Assert.Equal("Test Atom", responseBody.Title);
            Assert.Equal("Test content", responseBody.Content);
            Assert.Equal("user-123", responseBody.UserId);
            Assert.Equal("concept", responseBody.Type);

            // Verify that the service was called with the correct atomId
            _mockAtomServiceWrapper.Verify(x => x.GetAtomByIdAsync("atom-123"), Times.Once);
        }

        [Fact]
        public async Task HandleAsync_AtomNotFound_ReturnsNotFound()
        {
            // Arrange
            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                RequestContext = new APIGatewayHttpApiV2ProxyRequest.ProxyRequestContext
                {
                    Http = new APIGatewayHttpApiV2ProxyRequest.HttpDescription
                    {
                        Path = "/atoms/non-existent-id"
                    }
                }
            };

            _mockAtomServiceWrapper
                .Setup(x => x.GetAtomByIdAsync("non-existent-id"))
                .ReturnsAsync((AtomResponse)null);

            // Act
            var result = await _handler.HandleAsync(request, _mockContext.Object);

            // Assert
            Assert.Equal(404, result.StatusCode);
            Assert.Contains("Atom not found", result.Body);
            Assert.True(result.Headers.ContainsKey("Content-Type"));
            Assert.Equal("application/json", result.Headers["Content-Type"]);

            // Verify that the service was called with the correct atomId
            _mockAtomServiceWrapper.Verify(x => x.GetAtomByIdAsync("non-existent-id"), Times.Once);
        }

        [Theory]
        [InlineData("/invalid/path")]
        [InlineData("/atoms/")]
        [InlineData("/atoms/user")]
        [InlineData("/atoms/user/123")]
        [InlineData("/")]
        [InlineData("")]
        public async Task HandleAsync_InvalidPath_ReturnsBadRequest(string invalidPath)
        {
            // Arrange
            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                RequestContext = new APIGatewayHttpApiV2ProxyRequest.ProxyRequestContext
                {
                    Http = new APIGatewayHttpApiV2ProxyRequest.HttpDescription
                    {
                        Path = invalidPath
                    }
                }
            };

            // Act
            var result = await _handler.HandleAsync(request, _mockContext.Object);

            // Assert
            Assert.Equal(400, result.StatusCode);
            Assert.Contains("AtomId path parameter is required", result.Body);
            Assert.Contains(invalidPath, result.Body);
            Assert.True(result.Headers.ContainsKey("Content-Type"));
            Assert.Equal("application/json", result.Headers["Content-Type"]);

            // Verify that the service was not called
            _mockAtomServiceWrapper.Verify(x => x.GetAtomByIdAsync(It.IsAny<string>()), Times.Never);
        }

        [Fact]
        public void Constructor_WithNullAtomService_ThrowsArgumentNullException()
        {
            // Arrange & Act & Assert
            var exception = Assert.Throws<ArgumentNullException>(() => new GetAtomByIdHandlerWrapper(null));
            Assert.Equal("atomServiceWrapper", exception.ParamName);
        }
    }
} 
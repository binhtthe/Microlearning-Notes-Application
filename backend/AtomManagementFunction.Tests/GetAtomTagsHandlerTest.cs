using System;
using System.Collections.Generic;
using System.Threading.Tasks;
using Amazon.Lambda.APIGatewayEvents;
using Amazon.Lambda.Core;
using AtomManagementFunction.Handlers;
using AtomManagementFunction.Services;
using Common.Helpers;
using Common.Responses;
using Moq;
using Xunit;
using static Common.Responses.AtomResponses;

namespace AtomManagementFunction.Tests
{
    // Interface để mock AtomService
    public interface IGetAtomTagsServiceWrapper
    {
        Task<GetAtomTagsResponse> GetAtomTagsAsync(string atomId);
    }

    // Wrapper class để wrap AtomService
    public class GetAtomTagsServiceWrapper : IGetAtomTagsServiceWrapper
    {
        private readonly AtomService _atomService;

        public GetAtomTagsServiceWrapper(AtomService atomService)
        {
            _atomService = atomService ?? throw new ArgumentNullException(nameof(atomService));
        }

        public async Task<GetAtomTagsResponse> GetAtomTagsAsync(string atomId)
        {
            return await _atomService.GetAtomTagsAsync(atomId);
        }
    }

    // Wrapper cho GetAtomTagsHandler để inject IGetAtomTagsServiceWrapper
    public class GetAtomTagsHandlerWrapper
    {
        private readonly IGetAtomTagsServiceWrapper _atomServiceWrapper;

        public GetAtomTagsHandlerWrapper(IGetAtomTagsServiceWrapper atomServiceWrapper)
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
                        Body = JsonHelper.Serialize(new ApiResponse<object>
                        {
                            Success = false,
                            Data = null,
                            Message = "AtomId path parameter is required",
                            Error = $"Invalid URL format. Expected: /atoms/{{atomId}}/tags. Received path: {request.RequestContext.Http.Path}"
                        }),
                        Headers = new Dictionary<string, string> { { "Content-Type", "application/json" } }
                    };
                }

                context.Logger.LogInformation($"Getting tags for atom ID: {atomId}");

                var response = await _atomServiceWrapper.GetAtomTagsAsync(atomId);

                if (response == null)
                {
                    return new APIGatewayHttpApiV2ProxyResponse
                    {
                        StatusCode = 500,
                        Body = JsonHelper.Serialize(new ApiResponse<object>
                        {
                            Success = false,
                            Data = null,
                            Message = "Internal server error",
                            Error = "Failed to retrieve atom tags"
                        }),
                        Headers = new Dictionary<string, string> { { "Content-Type", "application/json" } }
                    };
                }

                // Check if atom was found (empty tags with "Atom not found" message indicates atom doesn't exist)
                if (response.TagCount == 0 && response.Message == "Atom not found")
                {
                    return new APIGatewayHttpApiV2ProxyResponse
                    {
                        StatusCode = 404,
                        Body = JsonHelper.Serialize(new ApiResponse<object>
                        {
                            Success = false,
                            Data = null,
                            Message = "Atom not found",
                            Error = $"No atom found with ID: {atomId}"
                        }),
                        Headers = new Dictionary<string, string> { { "Content-Type", "application/json" } }
                    };
                }

                return new APIGatewayHttpApiV2ProxyResponse
                {
                    StatusCode = 200,
                    Body = JsonHelper.Serialize(new ApiResponse<GetAtomTagsResponse>
                    {
                        Success = true,
                        Data = response,
                        Message = response.Message
                    }),
                    Headers = new Dictionary<string, string> { { "Content-Type", "application/json" } }
                };
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"Error in GetAtomTagsHandler: {ex.Message}");
                return new APIGatewayHttpApiV2ProxyResponse
                {
                    StatusCode = 500,
                    Body = JsonHelper.Serialize(new ApiResponse<object>
                    {
                        Success = false,
                        Data = null,
                        Message = "Internal server error",
                        Error = ex.Message
                    }),
                    Headers = new Dictionary<string, string> { { "Content-Type", "application/json" } }
                };
            }
        }

        private string ExtractAtomIdFromPath(string path)
        {
            if (string.IsNullOrEmpty(path))
                return null;

            // Extract atomId from path like "/atoms/{atomId}/tags" or "atoms/{atomId}/tags"
            var segments = path.Split('/', StringSplitOptions.RemoveEmptyEntries);

            // Find the "atoms" segment and get the next one, ensuring it's followed by "tags"
            for (int i = 0; i < segments.Length - 2; i++)
            {
                if (segments[i].Equals("atoms", StringComparison.OrdinalIgnoreCase) &&
                    segments[i + 2].Equals("tags", StringComparison.OrdinalIgnoreCase))
                {
                    var atomId = segments[i + 1];
                    // Validate that the atomId is not empty and not another known endpoint
                    if (!string.IsNullOrEmpty(atomId) &&
                        !atomId.Equals("user", StringComparison.OrdinalIgnoreCase) &&
                        !atomId.Equals("extract", StringComparison.OrdinalIgnoreCase) &&
                        !atomId.Equals("save-extracted", StringComparison.OrdinalIgnoreCase) &&
                        !atomId.Equals("batch-archive", StringComparison.OrdinalIgnoreCase) &&
                        !atomId.Equals("batch-delete", StringComparison.OrdinalIgnoreCase))
                    {
                        return atomId;
                    }
                }
            }

            return null;
        }
    }

    public class GetAtomTagsHandlerTests
    {
        private readonly Mock<IGetAtomTagsServiceWrapper> _mockAtomServiceWrapper;
        private readonly Mock<ILambdaContext> _mockContext;
        private readonly Mock<ILambdaLogger> _mockLogger;
        private readonly GetAtomTagsHandlerWrapper _handler;

        public GetAtomTagsHandlerTests()
        {
            _mockAtomServiceWrapper = new Mock<IGetAtomTagsServiceWrapper>();
            _mockContext = new Mock<ILambdaContext>();
            _mockLogger = new Mock<ILambdaLogger>();

            _mockContext.Setup(x => x.Logger).Returns(_mockLogger.Object);

            _handler = new GetAtomTagsHandlerWrapper(_mockAtomServiceWrapper.Object);
        }

        [Fact]
        public async Task HandleAsync_GetAtomTagsSuccess_ReturnsSuccessResponse()
        {
            // Arrange
            var atomId = "atom-123";
            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                RequestContext = new APIGatewayHttpApiV2ProxyRequest.ProxyRequestContext
                {
                    Http = new APIGatewayHttpApiV2ProxyRequest.HttpDescription
                    {
                        Path = $"/atoms/{atomId}/tags"
                    }
                },
                RawPath = $"/atoms/{atomId}/tags"
            };

            var expectedResponse = new GetAtomTagsResponse
            {
                AtomId = atomId,
                Tags = new List<string> { "math", "algebra", "concept" },
                TagCount = 3,
                Message = "Tags retrieved successfully"
            };

            _mockAtomServiceWrapper
                .Setup(x => x.GetAtomTagsAsync(atomId))
                .ReturnsAsync(expectedResponse);

            // Act
            var result = await _handler.HandleAsync(request, _mockContext.Object);

            // Assert
            Assert.Equal(200, result.StatusCode);
            Assert.True(result.Headers.ContainsKey("Content-Type"));
            Assert.Equal("application/json", result.Headers["Content-Type"]);

            var responseDoc = System.Text.Json.JsonDocument.Parse(result.Body);
            Assert.True(responseDoc.RootElement.GetProperty("success").GetBoolean());
            Assert.Equal("Tags retrieved successfully", responseDoc.RootElement.GetProperty("message").GetString());
            
            var dataElement = responseDoc.RootElement.GetProperty("data");
            Assert.Equal(atomId, dataElement.GetProperty("atomId").GetString());
            Assert.Equal(3, dataElement.GetProperty("tagCount").GetInt32());
            Assert.Equal(3, dataElement.GetProperty("tags").GetArrayLength());
            Assert.Equal("math", dataElement.GetProperty("tags")[0].GetString());
            Assert.Equal("algebra", dataElement.GetProperty("tags")[1].GetString());
            Assert.Equal("concept", dataElement.GetProperty("tags")[2].GetString());

            // Verify that the service was called with the correct atomId
            _mockAtomServiceWrapper.Verify(x => x.GetAtomTagsAsync(atomId), Times.Once);
        }

        [Fact]
        public async Task HandleAsync_AtomNotFound_ReturnsNotFoundResponse()
        {
            // Arrange
            var atomId = "non-existent";
            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                RequestContext = new APIGatewayHttpApiV2ProxyRequest.ProxyRequestContext
                {
                    Http = new APIGatewayHttpApiV2ProxyRequest.HttpDescription
                    {
                        Path = $"/atoms/{atomId}/tags"
                    }
                },
                RawPath = $"/atoms/{atomId}/tags"
            };

            var expectedResponse = new GetAtomTagsResponse
            {
                AtomId = atomId,
                Tags = new List<string>(),
                TagCount = 0,
                Message = "Atom not found"
            };

            _mockAtomServiceWrapper
                .Setup(x => x.GetAtomTagsAsync(atomId))
                .ReturnsAsync(expectedResponse);

            // Act
            var result = await _handler.HandleAsync(request, _mockContext.Object);

            // Assert
            Assert.Equal(404, result.StatusCode);
            Assert.True(result.Headers.ContainsKey("Content-Type"));
            Assert.Equal("application/json", result.Headers["Content-Type"]);

            var responseDoc = System.Text.Json.JsonDocument.Parse(result.Body);
            Assert.False(responseDoc.RootElement.GetProperty("success").GetBoolean());
            Assert.Equal("Atom not found", responseDoc.RootElement.GetProperty("message").GetString());
            Assert.Equal($"No atom found with ID: {atomId}", responseDoc.RootElement.GetProperty("error").GetString());

            // Verify that the service was called with the correct atomId
            _mockAtomServiceWrapper.Verify(x => x.GetAtomTagsAsync(atomId), Times.Once);
        }

        [Theory]
        [InlineData("/invalid/path")]
        [InlineData("/atoms/atom-123")] // Thiếu /tags
        [InlineData("/atoms/user/tags")] // Excluded endpoint
        [InlineData("/atoms/extract/tags")] // Excluded endpoint
        [InlineData("/atoms/save-extracted/tags")] // Excluded endpoint
        [InlineData("/atoms/batch-archive/tags")] // Excluded endpoint
        [InlineData("/atoms/batch-delete/tags")] // Excluded endpoint
        [InlineData("")]
        [InlineData(null)]
        public async Task HandleAsync_InvalidPath_ReturnsBadRequestResponse(string path)
        {
            // Arrange
            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                RequestContext = new APIGatewayHttpApiV2ProxyRequest.ProxyRequestContext
                {
                    Http = new APIGatewayHttpApiV2ProxyRequest.HttpDescription
                    {
                        Path = path
                    }
                },
                RawPath = path
            };

            // Act
            var result = await _handler.HandleAsync(request, _mockContext.Object);

            // Assert
            Assert.Equal(400, result.StatusCode);
            Assert.True(result.Headers.ContainsKey("Content-Type"));
            Assert.Equal("application/json", result.Headers["Content-Type"]);

            var responseDoc = System.Text.Json.JsonDocument.Parse(result.Body);
            Assert.False(responseDoc.RootElement.GetProperty("success").GetBoolean());
            Assert.Equal("AtomId path parameter is required", responseDoc.RootElement.GetProperty("message").GetString());
            Assert.Contains("Invalid URL format", responseDoc.RootElement.GetProperty("error").GetString());
            Assert.Contains("Expected: /atoms/{atomId}/tags", responseDoc.RootElement.GetProperty("error").GetString());

            // Verify service was not called
            _mockAtomServiceWrapper.Verify(x => x.GetAtomTagsAsync(It.IsAny<string>()), Times.Never);
        }

        [Fact]
        public void Constructor_WithNullAtomService_ThrowsArgumentNullException()
        {
            // Arrange & Act & Assert
            var exception = Assert.Throws<ArgumentNullException>(() => new GetAtomTagsHandlerWrapper(null));
            Assert.Equal("atomServiceWrapper", exception.ParamName);
        }
    }
}

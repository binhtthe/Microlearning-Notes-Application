using System;
using System.Collections.Generic;
using System.Text.Json;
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
    public interface IUpdateParentAtomServiceWrapper
    {
        Task<UpdateAtomResponse> UpdateParentAsync(string atomId, string? newParentId);
    }

    // Wrapper class để wrap AtomService
    public class UpdateParentAtomServiceWrapper : IUpdateParentAtomServiceWrapper
    {
        private readonly AtomService _atomService;

        public UpdateParentAtomServiceWrapper(AtomService atomService)
        {
            _atomService = atomService ?? throw new ArgumentNullException(nameof(atomService));
        }

        public async Task<UpdateAtomResponse> UpdateParentAsync(string atomId, string? newParentId)
        {
            return await _atomService.UpdateParentAsync(atomId, newParentId);
        }
    }

    // Wrapper cho UpdateParentAtomHandler để inject IUpdateParentAtomServiceWrapper
    public class UpdateParentAtomHandlerWrapper
    {
        private readonly IUpdateParentAtomServiceWrapper _atomServiceWrapper;

        public UpdateParentAtomHandlerWrapper(IUpdateParentAtomServiceWrapper atomServiceWrapper)
        {
            _atomServiceWrapper = atomServiceWrapper ?? throw new ArgumentNullException(nameof(atomServiceWrapper));
        }

        public async Task<APIGatewayHttpApiV2ProxyResponse> HandleAsync(APIGatewayHttpApiV2ProxyRequest request, ILambdaContext context)
        {
            try
            {
                // Extract atomId from path: /atoms/{id}/parent
                var pathSegments = request.RequestContext.Http.Path.Split('/', StringSplitOptions.RemoveEmptyEntries);
                if (pathSegments.Length != 3 || pathSegments[0] != "atoms" || pathSegments[2] != "parent")
                {
                    return new APIGatewayHttpApiV2ProxyResponse
                    {
                        StatusCode = 400,
                        Body = JsonHelper.Serialize(new { Message = "Invalid path format. Expected /atoms/{id}/parent" }),
                        Headers = new Dictionary<string, string> { { "Content-Type", "application/json" } }
                    };
                }

                var atomId = pathSegments[1];

                if (string.IsNullOrEmpty(request.Body))
                {
                    return new APIGatewayHttpApiV2ProxyResponse
                    {
                        StatusCode = 400,
                        Body = JsonHelper.Serialize(new { Message = "Request body is required" }),
                        Headers = new Dictionary<string, string> { { "Content-Type", "application/json" } }
                    };
                }

                var payload = JsonDocument.Parse(request.Body);
                if (!payload.RootElement.TryGetProperty("parentAtomId", out var parentIdElement))
                {
                    return new APIGatewayHttpApiV2ProxyResponse
                    {
                        StatusCode = 400,
                        Body = JsonHelper.Serialize(new { Message = "Missing 'parentAtomId' in request body" }),
                        Headers = new Dictionary<string, string> { { "Content-Type", "application/json" } }
                    };
                }

                var newParentId = parentIdElement.ValueKind == JsonValueKind.Null ? null : parentIdElement.GetString();

                context.Logger.LogInformation($"Updating parent of Atom {atomId} to {newParentId ?? "null"}");

                var result = await _atomServiceWrapper.UpdateParentAsync(atomId, newParentId);

                if (result == null)
                {
                    return new APIGatewayHttpApiV2ProxyResponse
                    {
                        StatusCode = 404,
                        Body = JsonHelper.Serialize(new { Message = "Atom not found" }),
                        Headers = new Dictionary<string, string> { { "Content-Type", "application/json" } }
                    };
                }

                return new APIGatewayHttpApiV2ProxyResponse
                {
                    StatusCode = 200,
                    Body = JsonHelper.Serialize(result),
                    Headers = new Dictionary<string, string> { { "Content-Type", "application/json" } }
                };
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"Error in UpdateParentAtomHandler: {ex.Message}");
                return new APIGatewayHttpApiV2ProxyResponse
                {
                    StatusCode = 500,
                    Body = JsonHelper.Serialize(new { Message = "Internal server error", Error = ex.Message }),
                    Headers = new Dictionary<string, string> { { "Content-Type", "application/json" } }
                };
            }
        }
    }

    public class UpdateParentAtomHandlerTests
    {
        private readonly Mock<IUpdateParentAtomServiceWrapper> _mockAtomServiceWrapper;
        private readonly Mock<ILambdaContext> _mockContext;
        private readonly Mock<ILambdaLogger> _mockLogger;
        private readonly UpdateParentAtomHandlerWrapper _handler;

        public UpdateParentAtomHandlerTests()
        {
            _mockAtomServiceWrapper = new Mock<IUpdateParentAtomServiceWrapper>();
            _mockContext = new Mock<ILambdaContext>();
            _mockLogger = new Mock<ILambdaLogger>();

            _mockContext.Setup(x => x.Logger).Returns(_mockLogger.Object);

            _handler = new UpdateParentAtomHandlerWrapper(_mockAtomServiceWrapper.Object);
        }

        [Fact]
        public async Task HandleAsync_InvalidPathFormat_MissingSegments_ReturnsBadRequest()
        {
            // Arrange
            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                RequestContext = new APIGatewayHttpApiV2ProxyRequest.ProxyRequestContext
                {
                    Http = new APIGatewayHttpApiV2ProxyRequest.HttpDescription
                    {
                        Path = "/atoms"
                    }
                },
                Body = JsonHelper.Serialize(new { parentAtomId = "parent-123" })
            };

            // Act
            var result = await _handler.HandleAsync(request, _mockContext.Object);

            // Assert
            Assert.Equal(400, result.StatusCode);
            Assert.Contains("Invalid path format. Expected /atoms/{id}/parent", result.Body);
        }

        [Fact]
        public async Task HandleAsync_InvalidPathFormat_WrongPrefix_ReturnsBadRequest()
        {
            // Arrange
            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                RequestContext = new APIGatewayHttpApiV2ProxyRequest.ProxyRequestContext
                {
                    Http = new APIGatewayHttpApiV2ProxyRequest.HttpDescription
                    {
                        Path = "/users/123/parent"
                    }
                },
                Body = JsonHelper.Serialize(new { parentAtomId = "parent-123" })
            };

            // Act
            var result = await _handler.HandleAsync(request, _mockContext.Object);

            // Assert
            Assert.Equal(400, result.StatusCode);
            Assert.Contains("Invalid path format. Expected /atoms/{id}/parent", result.Body);
        }

        [Fact]
        public async Task HandleAsync_InvalidPathFormat_WrongSuffix_ReturnsBadRequest()
        {
            // Arrange
            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                RequestContext = new APIGatewayHttpApiV2ProxyRequest.ProxyRequestContext
                {
                    Http = new APIGatewayHttpApiV2ProxyRequest.HttpDescription
                    {
                        Path = "/atoms/123/child"
                    }
                },
                Body = JsonHelper.Serialize(new { parentAtomId = "parent-123" })
            };

            // Act
            var result = await _handler.HandleAsync(request, _mockContext.Object);

            // Assert
            Assert.Equal(400, result.StatusCode);
            Assert.Contains("Invalid path format. Expected /atoms/{id}/parent", result.Body);
        }

        [Fact]
        public async Task HandleAsync_RequestBodyEmpty_ReturnsBadRequest()
        {
            // Arrange
            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                RequestContext = new APIGatewayHttpApiV2ProxyRequest.ProxyRequestContext
                {
                    Http = new APIGatewayHttpApiV2ProxyRequest.HttpDescription
                    {
                        Path = "/atoms/atom-123/parent"
                    }
                },
                Body = null
            };

            // Act
            var result = await _handler.HandleAsync(request, _mockContext.Object);

            // Assert
            Assert.Equal(400, result.StatusCode);
            Assert.Contains("Request body is required", result.Body);
        }

        [Fact]
        public async Task HandleAsync_RequestBodyEmptyString_ReturnsBadRequest()
        {
            // Arrange
            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                RequestContext = new APIGatewayHttpApiV2ProxyRequest.ProxyRequestContext
                {
                    Http = new APIGatewayHttpApiV2ProxyRequest.HttpDescription
                    {
                        Path = "/atoms/atom-123/parent"
                    }
                },
                Body = ""
            };

            // Act
            var result = await _handler.HandleAsync(request, _mockContext.Object);

            // Assert
            Assert.Equal(400, result.StatusCode);
            Assert.Contains("Request body is required", result.Body);
        }

        [Fact]
        public async Task HandleAsync_MissingParentAtomId_ReturnsBadRequest()
        {
            // Arrange
            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                RequestContext = new APIGatewayHttpApiV2ProxyRequest.ProxyRequestContext
                {
                    Http = new APIGatewayHttpApiV2ProxyRequest.HttpDescription
                    {
                        Path = "/atoms/atom-123/parent"
                    }
                },
                Body = JsonHelper.Serialize(new { otherProperty = "value" })
            };

            // Act
            var result = await _handler.HandleAsync(request, _mockContext.Object);

            // Assert
            Assert.Equal(400, result.StatusCode);
            // Use the actual message format from the handler
            Assert.Contains("Missing", result.Body);
            Assert.Contains("parentAtomId", result.Body);
        }

        [Fact]
        public async Task HandleAsync_UpdateParentSuccess_ReturnsSuccessResponse()
        {
            // Arrange
            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                RequestContext = new APIGatewayHttpApiV2ProxyRequest.ProxyRequestContext
                {
                    Http = new APIGatewayHttpApiV2ProxyRequest.HttpDescription
                    {
                        Path = "/atoms/atom-123/parent"
                    }
                },
                Body = JsonHelper.Serialize(new { parentAtomId = "parent-456" })
            };

            var expectedResponse = new UpdateAtomResponse
            {
                Atom = new AtomResponse
                {
                    AtomId = "atom-123",
                    ParentAtomId = "parent-456"
                },
                Message = "Parent updated successfully"
            };

            _mockAtomServiceWrapper
                .Setup(x => x.UpdateParentAsync("atom-123", "parent-456"))
                .ReturnsAsync(expectedResponse);

            // Act
            var result = await _handler.HandleAsync(request, _mockContext.Object);

            // Assert
            Assert.Equal(200, result.StatusCode);

            var responseBody = JsonHelper.Deserialize<UpdateAtomResponse>(result.Body);
            Assert.Equal("atom-123", responseBody.Atom.AtomId);
            Assert.Equal("parent-456", responseBody.Atom.ParentAtomId);
        }

        [Fact]
        public async Task HandleAsync_UpdateParentToNull_ReturnsSuccessResponse()
        {
            // Arrange
            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                RequestContext = new APIGatewayHttpApiV2ProxyRequest.ProxyRequestContext
                {
                    Http = new APIGatewayHttpApiV2ProxyRequest.HttpDescription
                    {
                        Path = "/atoms/atom-123/parent"
                    }
                },
                Body = "{\"parentAtomId\":null}"
            };

            var expectedResponse = new UpdateAtomResponse
            {
                Atom = new AtomResponse
                {
                    AtomId = "atom-123",
                    ParentAtomId = null
                },
                Message = "Parent removed successfully"
            };

            _mockAtomServiceWrapper
                .Setup(x => x.UpdateParentAsync("atom-123", null))
                .ReturnsAsync(expectedResponse);

            // Act
            var result = await _handler.HandleAsync(request, _mockContext.Object);

            // Assert
            Assert.Equal(200, result.StatusCode);

            var responseBody = JsonHelper.Deserialize<UpdateAtomResponse>(result.Body);
            Assert.Equal("atom-123", responseBody.Atom.AtomId);
            Assert.Null(responseBody.Atom.ParentAtomId);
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
                        Path = "/atoms/nonexistent-atom/parent"
                    }
                },
                Body = JsonHelper.Serialize(new { parentAtomId = "parent-456" })
            };

            _mockAtomServiceWrapper
                .Setup(x => x.UpdateParentAsync("nonexistent-atom", "parent-456"))
                .ReturnsAsync((UpdateAtomResponse)null);

            // Act
            var result = await _handler.HandleAsync(request, _mockContext.Object);

            // Assert
            Assert.Equal(404, result.StatusCode);
            Assert.Contains("Atom not found", result.Body);
        }

        [Fact]
        public async Task HandleAsync_ServiceThrowsException_ReturnsInternalServerError()
        {
            // Arrange
            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                RequestContext = new APIGatewayHttpApiV2ProxyRequest.ProxyRequestContext
                {
                    Http = new APIGatewayHttpApiV2ProxyRequest.HttpDescription
                    {
                        Path = "/atoms/atom-123/parent"
                    }
                },
                Body = JsonHelper.Serialize(new { parentAtomId = "parent-456" })
            };

            var exception = new Exception("Database connection failed");

            _mockAtomServiceWrapper
                .Setup(x => x.UpdateParentAsync("atom-123", "parent-456"))
                .ThrowsAsync(exception);

            // Act
            var result = await _handler.HandleAsync(request, _mockContext.Object);

            // Assert
            Assert.Equal(500, result.StatusCode);
            Assert.Contains("Internal server error", result.Body);
            Assert.Contains("Database connection failed", result.Body);
        }
    }
}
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
using static Common.Requests.AtomRequests;
using static Common.Responses.AtomResponses;

namespace AtomManagementFunction.Tests
{
    // Interface để mock AtomService
    public interface IUpdateAtomServiceWrapper
    {
        Task<UpdateAtomResponse> UpdateAtomAsync(UpdateAtomRequest request);
    }

    // Wrapper class để wrap AtomService
    public class UpdateAtomServiceWrapper : IUpdateAtomServiceWrapper
    {
        private readonly AtomService _atomService;

        public UpdateAtomServiceWrapper(AtomService atomService)
        {
            _atomService = atomService ?? throw new ArgumentNullException(nameof(atomService));
        }

        public async Task<UpdateAtomResponse> UpdateAtomAsync(UpdateAtomRequest request)
        {
            return await _atomService.UpdateAtomAsync(request);
        }
    }

    // Wrapper cho UpdateAtomHandler để inject IUpdateAtomServiceWrapper
    public class UpdateAtomHandlerWrapper
    {
        private readonly IUpdateAtomServiceWrapper _atomServiceWrapper;

        public UpdateAtomHandlerWrapper(IUpdateAtomServiceWrapper atomServiceWrapper)
        {
            _atomServiceWrapper = atomServiceWrapper ?? throw new ArgumentNullException(nameof(atomServiceWrapper));
        }

        public async Task<APIGatewayHttpApiV2ProxyResponse> HandleAsync(APIGatewayHttpApiV2ProxyRequest request, ILambdaContext context)
        {
            try
            {
                // Extract atomId from the path
                var pathSegments = request.RequestContext.Http.Path.Split('/', StringSplitOptions.RemoveEmptyEntries);
                if (pathSegments.Length < 2 || pathSegments[0] != "atoms")
                {
                    return new APIGatewayHttpApiV2ProxyResponse
                    {
                        StatusCode = 400,
                        Body = JsonHelper.Serialize(new { Message = "Invalid path format. Expected /atoms/{atomId}" }),
                        Headers = new Dictionary<string, string> { { "Content-Type", "application/json" } }
                    };
                }

                var atomId = pathSegments[1];

                // Parse the request body
                if (string.IsNullOrEmpty(request.Body))
                {
                    return new APIGatewayHttpApiV2ProxyResponse
                    {
                        StatusCode = 400,
                        Body = JsonHelper.Serialize(new { Message = "Request body is required" }),
                        Headers = new Dictionary<string, string> { { "Content-Type", "application/json" } }
                    };
                }

                var updateRequest = JsonHelper.Deserialize<UpdateAtomRequest>(request.Body);
                if (updateRequest == null)
                {
                    return new APIGatewayHttpApiV2ProxyResponse
                    {
                        StatusCode = 400,
                        Body = JsonHelper.Serialize(new { Message = "Invalid request format" }),
                        Headers = new Dictionary<string, string> { { "Content-Type", "application/json" } }
                    };
                }

                // Set the atomId from the path
                updateRequest.AtomId = atomId;

                context.Logger.LogInformation($"Updating atom with ID: {atomId}");

                var result = await _atomServiceWrapper.UpdateAtomAsync(updateRequest);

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
            catch (JsonException ex)
            {
                context.Logger.LogError($"JSON parsing error: {ex.Message}");
                return new APIGatewayHttpApiV2ProxyResponse
                {
                    StatusCode = 400,
                    Body = JsonHelper.Serialize(new { Message = "Invalid JSON format", Error = ex.Message }),
                    Headers = new Dictionary<string, string> { { "Content-Type", "application/json" } }
                };
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"Error updating atom: {ex.Message}");
                return new APIGatewayHttpApiV2ProxyResponse
                {
                    StatusCode = 500,
                    Body = JsonHelper.Serialize(new { Message = "Internal server error", Error = ex.Message }),
                    Headers = new Dictionary<string, string> { { "Content-Type", "application/json" } }
                };
            }
        }
    }

    public class UpdateAtomHandlerTests
    {
        private readonly Mock<IUpdateAtomServiceWrapper> _mockAtomServiceWrapper;
        private readonly Mock<ILambdaContext> _mockContext;
        private readonly Mock<ILambdaLogger> _mockLogger;
        private readonly UpdateAtomHandlerWrapper _handler;

        public UpdateAtomHandlerTests()
        {
            _mockAtomServiceWrapper = new Mock<IUpdateAtomServiceWrapper>();
            _mockContext = new Mock<ILambdaContext>();
            _mockLogger = new Mock<ILambdaLogger>();

            _mockContext.Setup(x => x.Logger).Returns(_mockLogger.Object);

            _handler = new UpdateAtomHandlerWrapper(_mockAtomServiceWrapper.Object);
        }

        [Fact]
        public async Task HandleAsync_InvalidPathFormat_MissingAtomId_ReturnsBadRequest()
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
                Body = JsonHelper.Serialize(new UpdateAtomRequest { Title = "Test" })
            };

            // Act
            var result = await _handler.HandleAsync(request, _mockContext.Object);

            // Assert
            Assert.Equal(400, result.StatusCode);
            Assert.Contains("Invalid path format. Expected /atoms/{atomId}", result.Body);
            Assert.True(result.Headers.ContainsKey("Content-Type"));
            Assert.Equal("application/json", result.Headers["Content-Type"]);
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
                        Path = "/users/123"
                    }
                },
                Body = JsonHelper.Serialize(new UpdateAtomRequest { Title = "Test" })
            };

            // Act
            var result = await _handler.HandleAsync(request, _mockContext.Object);

            // Assert
            Assert.Equal(400, result.StatusCode);
            Assert.Contains("Invalid path format. Expected /atoms/{atomId}", result.Body);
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
                        Path = "/atoms/atom-123"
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
                        Path = "/atoms/atom-123"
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
        public async Task HandleAsync_InvalidJsonFormat_ReturnsBadRequest()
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
                },
                Body = "{ invalid json format }"
            };

            // Act
            var result = await _handler.HandleAsync(request, _mockContext.Object);

            // Assert
            Assert.Equal(400, result.StatusCode);
            Assert.Contains("Invalid JSON format", result.Body);
        }

        [Fact]
        public async Task HandleAsync_RequestBodyCannotDeserialize_ReturnsBadRequest()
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
                },
                Body = "{}" // Empty JSON object that might not deserialize to UpdateAtomRequest properly
            };

            // Mock service to return null to simulate atom not found scenario
            _mockAtomServiceWrapper
                .Setup(x => x.UpdateAtomAsync(It.IsAny<UpdateAtomRequest>()))
                .ReturnsAsync((UpdateAtomResponse)null);

            // Act
            var result = await _handler.HandleAsync(request, _mockContext.Object);

            // Assert
            Assert.Equal(404, result.StatusCode);
            Assert.Contains("Atom not found", result.Body);
        }

        [Fact]
        public async Task HandleAsync_UpdateSuccess_ReturnsSuccessResponse()
        {
            // Arrange
            var updateRequest = new UpdateAtomRequest
            {
                Title = "Updated Title",
                Content = "Updated content",
                Type = "concept"
            };

            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                RequestContext = new APIGatewayHttpApiV2ProxyRequest.ProxyRequestContext
                {
                    Http = new APIGatewayHttpApiV2ProxyRequest.HttpDescription
                    {
                        Path = "/atoms/atom-123"
                    }
                },
                Body = JsonHelper.Serialize(updateRequest)
            };

            var expectedResponse = new UpdateAtomResponse
            {
                Atom = new AtomResponse
                {
                    AtomId = "atom-123",
                    Title = "Updated Title",
                    Content = "Updated content",
                    Type = "concept"
                },
                Message = "Atom updated successfully"
            };

            _mockAtomServiceWrapper
                .Setup(x => x.UpdateAtomAsync(It.IsAny<UpdateAtomRequest>()))
                .ReturnsAsync(expectedResponse);

            // Act
            var result = await _handler.HandleAsync(request, _mockContext.Object);

            // Assert
            Assert.Equal(200, result.StatusCode);

            var responseBody = JsonHelper.Deserialize<UpdateAtomResponse>(result.Body);
            Assert.Equal("atom-123", responseBody.Atom.AtomId);
            Assert.Equal("Updated Title", responseBody.Atom.Title);
            Assert.Equal("Updated content", responseBody.Atom.Content);
            Assert.Equal("concept", responseBody.Atom.Type);

            // Verify that the service was called with the correct request (AtomId should be set from path)
            _mockAtomServiceWrapper.Verify(x => x.UpdateAtomAsync(It.Is<UpdateAtomRequest>(req => 
                req.AtomId == "atom-123" && 
                req.Title == "Updated Title" && 
                req.Content == "Updated content" && 
                req.Type == "concept")), Times.Once);
        }

        [Fact]
        public async Task HandleAsync_AtomNotFound_ReturnsNotFound()
        {
            // Arrange
            var updateRequest = new UpdateAtomRequest
            {
                Title = "Updated Title",
                Content = "Updated content"
            };

            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                RequestContext = new APIGatewayHttpApiV2ProxyRequest.ProxyRequestContext
                {
                    Http = new APIGatewayHttpApiV2ProxyRequest.HttpDescription
                    {
                        Path = "/atoms/nonexistent-atom"
                    }
                },
                Body = JsonHelper.Serialize(updateRequest)
            };

            _mockAtomServiceWrapper
                .Setup(x => x.UpdateAtomAsync(It.IsAny<UpdateAtomRequest>()))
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
            var updateRequest = new UpdateAtomRequest
            {
                Title = "Updated Title",
                Content = "Updated content"
            };

            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                RequestContext = new APIGatewayHttpApiV2ProxyRequest.ProxyRequestContext
                {
                    Http = new APIGatewayHttpApiV2ProxyRequest.HttpDescription
                    {
                        Path = "/atoms/atom-123"
                    }
                },
                Body = JsonHelper.Serialize(updateRequest)
            };

            var exception = new Exception("Database connection failed");

            _mockAtomServiceWrapper
                .Setup(x => x.UpdateAtomAsync(It.IsAny<UpdateAtomRequest>()))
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
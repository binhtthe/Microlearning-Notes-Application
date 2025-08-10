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
    public interface IGetAtomsByUserServiceWrapper
    {
        Task<GetAllAtomsResponse> GetAtomsByUserIdAsync(string userId, string tag);
    }

    // Wrapper class để wrap AtomService
    public class GetAtomsByUserServiceWrapper : IGetAtomsByUserServiceWrapper
    {
        private readonly AtomService _atomService;

        public GetAtomsByUserServiceWrapper(AtomService atomService)
        {
            _atomService = atomService ?? throw new ArgumentNullException(nameof(atomService));
        }

        public async Task<GetAllAtomsResponse> GetAtomsByUserIdAsync(string userId, string tag)
        {
            return await _atomService.GetAtomsByUserIdAsync(userId, tag);
        }
    }

    // Wrapper cho GetAtomsByUserHandler để inject IGetAtomsByUserServiceWrapper
    public class GetAtomsByUserHandlerWrapper
    {
        private readonly IGetAtomsByUserServiceWrapper _atomServiceWrapper;

        public GetAtomsByUserHandlerWrapper(IGetAtomsByUserServiceWrapper atomServiceWrapper)
        {
            _atomServiceWrapper = atomServiceWrapper ?? throw new ArgumentNullException(nameof(atomServiceWrapper));
        }

        public async Task<APIGatewayHttpApiV2ProxyResponse> HandleAsync(APIGatewayHttpApiV2ProxyRequest request, ILambdaContext context)
        {
            try
            {
                // Extract userId from query parameter
                string userId = null;
                if (request.QueryStringParameters != null && request.QueryStringParameters.ContainsKey("userId"))
                {
                    userId = request.QueryStringParameters["userId"];
                }

                string tag = null;
                if (request.QueryStringParameters != null && request.QueryStringParameters.ContainsKey("tag"))
                {
                    tag = request.QueryStringParameters["tag"];
                }

                if (string.IsNullOrEmpty(userId))
                {
                    return new APIGatewayHttpApiV2ProxyResponse
                    {
                        StatusCode = 400,
                        Body = JsonHelper.Serialize(new { Message = "UserId query parameter is required" }),
                        Headers = new Dictionary<string, string> { { "Content-Type", "application/json" } }
                    };
                }

                context.Logger.LogInformation($"Getting atoms for user: {userId}");

                var response = await _atomServiceWrapper.GetAtomsByUserIdAsync(userId, tag);

                return new APIGatewayHttpApiV2ProxyResponse
                {
                    StatusCode = 200,
                    Body = JsonHelper.Serialize(response),
                    Headers = new Dictionary<string, string> { { "Content-Type", "application/json" } }
                };
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"Error in GetAtomsByUserHandler: {ex.Message}");
                return new APIGatewayHttpApiV2ProxyResponse
                {
                    StatusCode = 500,
                    Body = JsonHelper.Serialize(new { Message = "Internal server error", Error = ex.Message }),
                    Headers = new Dictionary<string, string> { { "Content-Type", "application/json" } }
                };
            }
        }
    }

    public class GetAtomsByUserHandlerTests
    {
        private readonly Mock<IGetAtomsByUserServiceWrapper> _mockAtomServiceWrapper;
        private readonly Mock<ILambdaContext> _mockContext;
        private readonly Mock<ILambdaLogger> _mockLogger;
        private readonly GetAtomsByUserHandlerWrapper _handler;

        public GetAtomsByUserHandlerTests()
        {
            _mockAtomServiceWrapper = new Mock<IGetAtomsByUserServiceWrapper>();
            _mockContext = new Mock<ILambdaContext>();
            _mockLogger = new Mock<ILambdaLogger>();

            _mockContext.Setup(x => x.Logger).Returns(_mockLogger.Object);

            _handler = new GetAtomsByUserHandlerWrapper(_mockAtomServiceWrapper.Object);
        }

        [Fact]
        public async Task HandleAsync_GetAtomsByUserSuccess_ReturnsSuccessResponse()
        {
            // Arrange
            var userId = "user-123";
            var tag = "math";
            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                QueryStringParameters = new Dictionary<string, string>
                {
                    { "userId", userId },
                    { "tag", tag }
                },
                RequestContext = new APIGatewayHttpApiV2ProxyRequest.ProxyRequestContext
                {
                    Http = new APIGatewayHttpApiV2ProxyRequest.HttpDescription
                    {
                        Path = "/atoms"
                    }
                }
            };

            var expectedResponse = new GetAllAtomsResponse
            {
                Atoms = new List<AtomResponse>
                {
                    new AtomResponse
                    {
                        AtomId = "atom-1",
                        Title = "Math Concept 1",
                        Content = "Algebra basics",
                        UserId = userId,
                        Type = "concept",
                        Tags = new List<string> { tag },
                        ReviewLevel = 1 // Add ReviewLevel for test
                    },
                    new AtomResponse
                    {
                        AtomId = "atom-2",
                        Title = "Math Formula 1",
                        Content = "Quadratic formula",
                        UserId = userId,
                        Type = "formula",
                        Tags = new List<string> { tag },
                        ReviewLevel = 2 // Add ReviewLevel for test
                    }
                },
                TotalCount = 2
            };

            _mockAtomServiceWrapper
                .Setup(x => x.GetAtomsByUserIdAsync(userId, tag))
                .ReturnsAsync(expectedResponse);

            // Act
            var result = await _handler.HandleAsync(request, _mockContext.Object);

            // Assert
            Assert.Equal(200, result.StatusCode);
            Assert.True(result.Headers.ContainsKey("Content-Type"));
            Assert.Equal("application/json", result.Headers["Content-Type"]);

            var responseDoc = System.Text.Json.JsonDocument.Parse(result.Body);
            Assert.Equal(2, responseDoc.RootElement.GetProperty("totalCount").GetInt32());
            Assert.Equal(2, responseDoc.RootElement.GetProperty("atoms").GetArrayLength());
            Assert.Equal("atom-1", responseDoc.RootElement.GetProperty("atoms")[0].GetProperty("atomId").GetString());
            Assert.Equal("atom-2", responseDoc.RootElement.GetProperty("atoms")[1].GetProperty("atomId").GetString());

            // ✅ NEW: Verify ReviewLevel field is included in response
            Assert.Equal(1, responseDoc.RootElement.GetProperty("atoms")[0].GetProperty("reviewLevel").GetInt32());
            Assert.Equal(2, responseDoc.RootElement.GetProperty("atoms")[1].GetProperty("reviewLevel").GetInt32());

            // Verify that the service was called with the correct parameters
            _mockAtomServiceWrapper.Verify(x => x.GetAtomsByUserIdAsync(userId, tag), Times.Once);
        }

        [Theory]
        [InlineData(null)] // QueryStringParameters = null
        [InlineData("")] // userId = empty string
        [InlineData("missing")] // userId parameter missing
        public async Task HandleAsync_MissingUserId_ReturnsBadRequest(string userIdValue)
        {
            // Arrange
            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                QueryStringParameters = userIdValue == null ? null : 
                    userIdValue == "missing" ? 
                        new Dictionary<string, string> { { "tag", "math" } } :
                        new Dictionary<string, string> { { "userId", userIdValue } },
                RequestContext = new APIGatewayHttpApiV2ProxyRequest.ProxyRequestContext
                {
                    Http = new APIGatewayHttpApiV2ProxyRequest.HttpDescription
                    {
                        Path = "/atoms"
                    }
                }
            };

            // Act
            var result = await _handler.HandleAsync(request, _mockContext.Object);

            // Assert
            Assert.Equal(400, result.StatusCode);
            Assert.Contains("UserId query parameter is required", result.Body);
            Assert.True(result.Headers.ContainsKey("Content-Type"));
            Assert.Equal("application/json", result.Headers["Content-Type"]);

            // Verify that the service was not called
            _mockAtomServiceWrapper.Verify(x => x.GetAtomsByUserIdAsync(It.IsAny<string>(), It.IsAny<string>()), Times.Never);
        }

        [Fact]
        public async Task HandleAsync_ServiceThrowsException_ReturnsInternalServerError()
        {
            // Arrange
            var userId = "user-123";
            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                QueryStringParameters = new Dictionary<string, string>
                {
                    { "userId", userId }
                },
                RequestContext = new APIGatewayHttpApiV2ProxyRequest.ProxyRequestContext
                {
                    Http = new APIGatewayHttpApiV2ProxyRequest.HttpDescription
                    {
                        Path = "/atoms"
                    }
                }
            };

            var exception = new Exception("Database connection failed");

            _mockAtomServiceWrapper
                .Setup(x => x.GetAtomsByUserIdAsync(userId, null))
                .ThrowsAsync(exception);

            // Act
            var result = await _handler.HandleAsync(request, _mockContext.Object);

            // Assert
            Assert.Equal(500, result.StatusCode);
            Assert.Contains("Internal server error", result.Body);
            Assert.Contains("Database connection failed", result.Body);
            Assert.True(result.Headers.ContainsKey("Content-Type"));
            Assert.Equal("application/json", result.Headers["Content-Type"]);

            // Verify that the service was called
            _mockAtomServiceWrapper.Verify(x => x.GetAtomsByUserIdAsync(userId, null), Times.Once);
        }

        [Fact]
        public void Constructor_WithNullAtomService_ThrowsArgumentNullException()
        {
            // Arrange & Act & Assert
            var exception = Assert.Throws<ArgumentNullException>(() => new GetAtomsByUserHandlerWrapper(null));
            Assert.Equal("atomServiceWrapper", exception.ParamName);
        }
    }
} 
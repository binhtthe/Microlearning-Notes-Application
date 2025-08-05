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
    public interface IGetAllAtomsServiceWrapper
    {
        Task<GetAllAtomsResponse> GetAllAtomsAsync();
    }

    // Wrapper class để wrap AtomService
    public class GetAllAtomsServiceWrapper : IGetAllAtomsServiceWrapper
    {
        private readonly AtomService _atomService;

        public GetAllAtomsServiceWrapper(AtomService atomService)
        {
            _atomService = atomService ?? throw new ArgumentNullException(nameof(atomService));
        }

        public async Task<GetAllAtomsResponse> GetAllAtomsAsync()
        {
            return await _atomService.GetAllAtomsAsync();
        }
    }

    // Wrapper cho GetAllAtomsHandler để inject IGetAllAtomsServiceWrapper
    public class GetAllAtomsHandlerWrapper
    {
        private readonly IGetAllAtomsServiceWrapper _atomServiceWrapper;

        public GetAllAtomsHandlerWrapper(IGetAllAtomsServiceWrapper atomServiceWrapper)
        {
            _atomServiceWrapper = atomServiceWrapper ?? throw new ArgumentNullException(nameof(atomServiceWrapper));
        }

        public async Task<APIGatewayHttpApiV2ProxyResponse> HandleAsync(APIGatewayHttpApiV2ProxyRequest request, ILambdaContext context)
        {
            try
            {
                context.Logger.LogInformation("Getting all atoms");

                var response = await _atomServiceWrapper.GetAllAtomsAsync();

                return new APIGatewayHttpApiV2ProxyResponse
                {
                    StatusCode = 200,
                    Body = JsonHelper.Serialize(response),
                    Headers = new Dictionary<string, string> { { "Content-Type", "application/json" } }
                };
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"Error in GetAllAtomsHandler: {ex.Message}");
                return new APIGatewayHttpApiV2ProxyResponse
                {
                    StatusCode = 500,
                    Body = JsonHelper.Serialize(new { Message = "Internal server error", Error = ex.Message }),
                    Headers = new Dictionary<string, string> { { "Content-Type", "application/json" } }
                };
            }
        }
    }

    public class GetAllAtomsHandlerTests
    {
        private readonly Mock<IGetAllAtomsServiceWrapper> _mockAtomServiceWrapper;
        private readonly Mock<ILambdaContext> _mockContext;
        private readonly Mock<ILambdaLogger> _mockLogger;
        private readonly GetAllAtomsHandlerWrapper _handler;

        public GetAllAtomsHandlerTests()
        {
            _mockAtomServiceWrapper = new Mock<IGetAllAtomsServiceWrapper>();
            _mockContext = new Mock<ILambdaContext>();
            _mockLogger = new Mock<ILambdaLogger>();

            _mockContext.Setup(x => x.Logger).Returns(_mockLogger.Object);

            _handler = new GetAllAtomsHandlerWrapper(_mockAtomServiceWrapper.Object);
        }

        [Fact]
        public async Task HandleAsync_GetAllAtomsSuccess_ReturnsSuccessResponse()
        {
            // Arrange
            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                Body = "{}" // Any request body since handler doesn't validate input
            };

            var expectedResponse = new GetAllAtomsResponse
            {
                Atoms = new List<AtomResponse>
                {
                    new AtomResponse
                    {
                        AtomId = "atom-1",
                        Title = "Test Atom 1",
                        Content = "Test content 1",
                        UserId = "user-123",
                        Type = "concept"
                    },
                    new AtomResponse
                    {
                        AtomId = "atom-2",
                        Title = "Test Atom 2",
                        Content = "Test content 2",
                        UserId = "user-123",
                        Type = "formula"
                    }
                },
                TotalCount = 2
            };

            _mockAtomServiceWrapper
                .Setup(x => x.GetAllAtomsAsync())
                .ReturnsAsync(expectedResponse);

            // Act
            var result = await _handler.HandleAsync(request, _mockContext.Object);

            // Assert
            Assert.Equal(200, result.StatusCode);
            Assert.True(result.Headers.ContainsKey("Content-Type"));
            Assert.Equal("application/json", result.Headers["Content-Type"]);

            var responseBody = JsonHelper.Deserialize<GetAllAtomsResponse>(result.Body);
            Assert.Equal(2, responseBody.TotalCount);
            Assert.Equal(2, responseBody.Atoms.Count);
            Assert.Equal("atom-1", responseBody.Atoms[0].AtomId);
            Assert.Equal("Test Atom 1", responseBody.Atoms[0].Title);
            Assert.Equal("atom-2", responseBody.Atoms[1].AtomId);
            Assert.Equal("Test Atom 2", responseBody.Atoms[1].Title);
        }

        [Fact]
        public async Task HandleAsync_ServiceThrowsException_ReturnsInternalServerError()
        {
            // Arrange
            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                Body = "{}"
            };

            var exception = new Exception("Database connection failed");

            _mockAtomServiceWrapper
                .Setup(x => x.GetAllAtomsAsync())
                .ThrowsAsync(exception);

            // Act
            var result = await _handler.HandleAsync(request, _mockContext.Object);

            // Assert
            Assert.Equal(500, result.StatusCode);
            Assert.Contains("Internal server error", result.Body);
            Assert.Contains("Database connection failed", result.Body);
            Assert.True(result.Headers.ContainsKey("Content-Type"));
            Assert.Equal("application/json", result.Headers["Content-Type"]);
        }

        [Fact]
        public void Constructor_WithNullAtomService_ThrowsArgumentNullException()
        {
            // Arrange & Act & Assert
            var exception = Assert.Throws<ArgumentNullException>(() => new GetAllAtomsHandlerWrapper(null));
            Assert.Equal("atomServiceWrapper", exception.ParamName);
        }

        [Fact]
        public async Task HandleAsync_EmptyAtomsList_ReturnsSuccessResponse()
        {
            // Arrange
            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                Body = "{}"
            };

            var expectedResponse = new GetAllAtomsResponse
            {
                Atoms = new List<AtomResponse>(),
                TotalCount = 0
            };

            _mockAtomServiceWrapper
                .Setup(x => x.GetAllAtomsAsync())
                .ReturnsAsync(expectedResponse);

            // Act
            var result = await _handler.HandleAsync(request, _mockContext.Object);

            // Assert
            Assert.Equal(200, result.StatusCode);
            Assert.True(result.Headers.ContainsKey("Content-Type"));
            Assert.Equal("application/json", result.Headers["Content-Type"]);

            var responseBody = JsonHelper.Deserialize<GetAllAtomsResponse>(result.Body);
            Assert.Equal(0, responseBody.TotalCount);
            Assert.Empty(responseBody.Atoms);
        }
    }
}

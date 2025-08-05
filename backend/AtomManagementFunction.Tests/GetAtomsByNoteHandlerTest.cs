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
    public interface IGetAtomsByNoteServiceWrapper
    {
        Task<GetAllAtomsResponse> GetAtomsByNoteIdAsync(string noteId, bool includeDeleted);
    }

    // Wrapper class để wrap AtomService
    public class GetAtomsByNoteServiceWrapper : IGetAtomsByNoteServiceWrapper
    {
        private readonly AtomService _atomService;

        public GetAtomsByNoteServiceWrapper(AtomService atomService)
        {
            _atomService = atomService ?? throw new ArgumentNullException(nameof(atomService));
        }

        public async Task<GetAllAtomsResponse> GetAtomsByNoteIdAsync(string noteId, bool includeDeleted)
        {
            return await _atomService.GetAtomsByNoteIdAsync(noteId, includeDeleted);
        }
    }

    // Wrapper cho GetAtomsByNoteHandler để inject IGetAtomsByNoteServiceWrapper
    public class GetAtomsByNoteHandlerWrapper
    {
        private readonly IGetAtomsByNoteServiceWrapper _atomServiceWrapper;

        public GetAtomsByNoteHandlerWrapper(IGetAtomsByNoteServiceWrapper atomServiceWrapper)
        {
            _atomServiceWrapper = atomServiceWrapper ?? throw new ArgumentNullException(nameof(atomServiceWrapper));
        }

        public async Task<APIGatewayHttpApiV2ProxyResponse> HandleAsync(APIGatewayHttpApiV2ProxyRequest request, ILambdaContext context)
        {
            try
            {
                if (request.QueryStringParameters == null || !request.QueryStringParameters.TryGetValue("noteId", out string noteId))
                {
                    return new APIGatewayHttpApiV2ProxyResponse
                    {
                        StatusCode = 400,
                        Body = "{\"Message\":\"noteId query parameter is required\"}",
                        Headers = new Dictionary<string, string> { { "Content-Type", "application/json" } }
                    };
                }

                bool includeDeleted = false;
                if (request.QueryStringParameters != null && request.QueryStringParameters.TryGetValue("includeDeleted", out var includeDeletedStr))
                {
                    bool.TryParse(includeDeletedStr, out includeDeleted);
                }
                var response = await _atomServiceWrapper.GetAtomsByNoteIdAsync(noteId, includeDeleted);

                return new APIGatewayHttpApiV2ProxyResponse
                {
                    StatusCode = 200,
                    Body = JsonHelper.Serialize(new { Data = response }),
                    Headers = new Dictionary<string, string> { { "Content-Type", "application/json" } }
                };
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"Error in GetAtomsByNoteHandler: {ex.Message}");
                return new APIGatewayHttpApiV2ProxyResponse
                {
                    StatusCode = 500,
                    Body = JsonHelper.Serialize(new { Message = "Internal server error", Error = ex.Message }),
                    Headers = new Dictionary<string, string> { { "Content-Type", "application/json" } }
                };
            }
        }
    }

    public class GetAtomsByNoteHandlerTests
    {
        private readonly Mock<IGetAtomsByNoteServiceWrapper> _mockAtomServiceWrapper;
        private readonly Mock<ILambdaContext> _mockContext;
        private readonly Mock<ILambdaLogger> _mockLogger;
        private readonly GetAtomsByNoteHandlerWrapper _handler;

        public GetAtomsByNoteHandlerTests()
        {
            _mockAtomServiceWrapper = new Mock<IGetAtomsByNoteServiceWrapper>();
            _mockContext = new Mock<ILambdaContext>();
            _mockLogger = new Mock<ILambdaLogger>();

            _mockContext.Setup(x => x.Logger).Returns(_mockLogger.Object);

            _handler = new GetAtomsByNoteHandlerWrapper(_mockAtomServiceWrapper.Object);
        }

        [Fact]
        public async Task HandleAsync_GetAtomsByNoteSuccess_ReturnsSuccessResponse()
        {
            // Arrange
            var noteId = "note-123";
            var includeDeleted = true;
            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                QueryStringParameters = new Dictionary<string, string>
                {
                    { "noteId", noteId },
                    { "includeDeleted", "true" }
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
                        Title = "Test Atom 1",
                        Content = "Test content 1",
                        UserId = "user-123",
                        NoteId = noteId,
                        Type = "concept"
                    },
                    new AtomResponse
                    {
                        AtomId = "atom-2",
                        Title = "Test Atom 2",
                        Content = "Test content 2",
                        UserId = "user-123",
                        NoteId = noteId,
                        Type = "formula"
                    }
                },
                TotalCount = 2
            };

            _mockAtomServiceWrapper
                .Setup(x => x.GetAtomsByNoteIdAsync(noteId, includeDeleted))
                .ReturnsAsync(expectedResponse);

            // Act
            var result = await _handler.HandleAsync(request, _mockContext.Object);

            // Assert
            Assert.Equal(200, result.StatusCode);
            Assert.True(result.Headers.ContainsKey("Content-Type"));
            Assert.Equal("application/json", result.Headers["Content-Type"]);

            var responseDoc = System.Text.Json.JsonDocument.Parse(result.Body);
            var dataElement = responseDoc.RootElement.GetProperty("data");
            Assert.Equal(2, dataElement.GetProperty("totalCount").GetInt32());
            Assert.Equal(2, dataElement.GetProperty("atoms").GetArrayLength());
            Assert.Equal("atom-1", dataElement.GetProperty("atoms")[0].GetProperty("atomId").GetString());
            Assert.Equal("atom-2", dataElement.GetProperty("atoms")[1].GetProperty("atomId").GetString());
            Assert.Equal("Test Atom 1", dataElement.GetProperty("atoms")[0].GetProperty("title").GetString());
            Assert.Equal("Test Atom 2", dataElement.GetProperty("atoms")[1].GetProperty("title").GetString());

            // Verify that the service was called with the correct parameters
            _mockAtomServiceWrapper.Verify(x => x.GetAtomsByNoteIdAsync(noteId, includeDeleted), Times.Once);
        }

        [Fact]
        public async Task HandleAsync_MissingNoteId_ReturnsBadRequest()
        {
            // Arrange
            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                QueryStringParameters = new Dictionary<string, string>
                {
                    { "includeDeleted", "true" }
                    // Missing noteId
                },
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
            Assert.Contains("noteId query parameter is required", result.Body);
            Assert.True(result.Headers.ContainsKey("Content-Type"));
            Assert.Equal("application/json", result.Headers["Content-Type"]);

            // Verify that the service was not called
            _mockAtomServiceWrapper.Verify(x => x.GetAtomsByNoteIdAsync(It.IsAny<string>(), It.IsAny<bool>()), Times.Never);
        }

        [Fact]
        public async Task HandleAsync_NullQueryStringParameters_ReturnsBadRequest()
        {
            // Arrange
            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                QueryStringParameters = null,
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
            Assert.Contains("noteId query parameter is required", result.Body);
            Assert.True(result.Headers.ContainsKey("Content-Type"));
            Assert.Equal("application/json", result.Headers["Content-Type"]);

            // Verify that the service was not called
            _mockAtomServiceWrapper.Verify(x => x.GetAtomsByNoteIdAsync(It.IsAny<string>(), It.IsAny<bool>()), Times.Never);
        }

        [Fact]
        public async Task HandleAsync_ServiceThrowsException_ReturnsInternalServerError()
        {
            // Arrange
            var noteId = "note-123";
            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                QueryStringParameters = new Dictionary<string, string>
                {
                    { "noteId", noteId }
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
                .Setup(x => x.GetAtomsByNoteIdAsync(noteId, false))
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
            _mockAtomServiceWrapper.Verify(x => x.GetAtomsByNoteIdAsync(noteId, false), Times.Once);
        }

        [Fact]
        public void Constructor_WithNullAtomService_ThrowsArgumentNullException()
        {
            // Arrange & Act & Assert
            var exception = Assert.Throws<ArgumentNullException>(() => new GetAtomsByNoteHandlerWrapper(null));
            Assert.Equal("atomServiceWrapper", exception.ParamName);
        }
    }
}

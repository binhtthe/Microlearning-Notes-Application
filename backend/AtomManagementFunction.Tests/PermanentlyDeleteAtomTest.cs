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
    // Interface để mock AtomService
    public interface IPermanentlyDeleteAtomServiceWrapper
    {
        Task<AtomResponse> GetAtomByIdAsync(string atomId);
        Task<bool> PermanentlyDeleteAtomAsync(string atomId);
    }

    // Wrapper class để wrap AtomService
    public class PermanentlyDeleteAtomServiceWrapper : IPermanentlyDeleteAtomServiceWrapper
    {
        private readonly AtomService _atomService;

        public PermanentlyDeleteAtomServiceWrapper(AtomService atomService)
        {
            _atomService = atomService ?? throw new ArgumentNullException(nameof(atomService));
        }

        public async Task<AtomResponse> GetAtomByIdAsync(string atomId)
        {
            return await _atomService.GetAtomByIdAsync(atomId);
        }

        public async Task<bool> PermanentlyDeleteAtomAsync(string atomId)
        {
            return await _atomService.PermanentlyDeleteAtomAsync(atomId);
        }
    }

    // Wrapper cho PermanentlyDeleteAtomHandler để inject IPermanentlyDeleteAtomServiceWrapper
    public class PermanentlyDeleteAtomHandlerWrapper
    {
        private readonly IPermanentlyDeleteAtomServiceWrapper _atomServiceWrapper;

        public PermanentlyDeleteAtomHandlerWrapper(IPermanentlyDeleteAtomServiceWrapper atomServiceWrapper)
        {
            _atomServiceWrapper = atomServiceWrapper ?? throw new ArgumentNullException(nameof(atomServiceWrapper));
        }

        public async Task<APIGatewayHttpApiV2ProxyResponse> HandleAsync(APIGatewayHttpApiV2ProxyRequest request)
        {
            Console.WriteLine("=== ATOM LAMBDA VERSION TEST ===");
            Console.WriteLine($"[DEBUG] Raw request.Body: {request.Body}");
            var body = System.Text.Json.JsonSerializer.Deserialize<AtomRequests.PermanentlyDeleteAtomRequest>(request.Body, new System.Text.Json.JsonSerializerOptions
            {
                PropertyNameCaseInsensitive = true
            });
            string atomId = body?.AtomId;
            string userId = body?.UserId;

            Console.WriteLine($"[DEBUG] Permanent delete request: AtomId={atomId}, UserId={userId}");

            if (string.IsNullOrEmpty(atomId) || string.IsNullOrEmpty(userId))
            {
                return new APIGatewayHttpApiV2ProxyResponse
                {
                    StatusCode = 400,
                    Body = JsonHelper.Serialize(new { message = "AtomId and UserId are required" }),
                    Headers = new Dictionary<string, string> { { "Content-Type", "application/json" } }
                };
            }
            var atom = await _atomServiceWrapper.GetAtomByIdAsync(atomId);
            if (atom == null)
            {
                Console.WriteLine($"[DEBUG] AtomId {atomId} not found in DB");
                return new APIGatewayHttpApiV2ProxyResponse
                {
                    StatusCode = 404,
                    Body = JsonHelper.Serialize(new { message = "Atom not found" }),
                    Headers = new Dictionary<string, string> { { "Content-Type", "application/json" } }
                };
            }
            Console.WriteLine($"[DEBUG] Atom found: AtomId={atom.AtomId}, UserId={atom.UserId}, IsDeleted={(atom.GetType().GetProperty("IsDeleted") != null ? atom.GetType().GetProperty("IsDeleted").GetValue(atom) : "N/A")}");
            if (atom.UserId != userId)
            {
                Console.WriteLine($"[DEBUG] AtomId {atomId} does not belong to user {userId}");
                return new APIGatewayHttpApiV2ProxyResponse
                {
                    StatusCode = 403,
                    Body = JsonHelper.Serialize(new { message = "Forbidden: You do not own this atom." }),
                    Headers = new Dictionary<string, string> { { "Content-Type", "application/json" } }
                };
            }
            var result = await _atomServiceWrapper.PermanentlyDeleteAtomAsync(atomId);
            return new APIGatewayHttpApiV2ProxyResponse
            {
                StatusCode = result ? 200 : 404,
                Body = JsonHelper.Serialize(new { success = result }),
                Headers = new Dictionary<string, string> { { "Content-Type", "application/json" } }
            };
        }
    }

    public class PermanentlyDeleteAtomHandlerTests
    {
        private readonly Mock<IPermanentlyDeleteAtomServiceWrapper> _mockAtomServiceWrapper;
        private readonly PermanentlyDeleteAtomHandlerWrapper _handler;

        public PermanentlyDeleteAtomHandlerTests()
        {
            _mockAtomServiceWrapper = new Mock<IPermanentlyDeleteAtomServiceWrapper>();
            _handler = new PermanentlyDeleteAtomHandlerWrapper(_mockAtomServiceWrapper.Object);
        }

        [Fact]
        public async Task HandleAsync_PermanentlyDeleteAtomSuccess_ReturnsSuccessResponse()
        {
            // Arrange
            var atomId = "atom-123";
            var userId = "user-123";
            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                Body = JsonHelper.Serialize(new AtomRequests.PermanentlyDeleteAtomRequest
                {
                    AtomId = atomId,
                    UserId = userId
                })
            };

            var atom = new AtomResponse
            {
                AtomId = atomId,
                UserId = userId,
                Title = "Test Atom",
                Content = "Test content",
                Type = "concept"
            };

            _mockAtomServiceWrapper
                .Setup(x => x.GetAtomByIdAsync(atomId))
                .ReturnsAsync(atom);

            _mockAtomServiceWrapper
                .Setup(x => x.PermanentlyDeleteAtomAsync(atomId))
                .ReturnsAsync(true);

            // Act
            var result = await _handler.HandleAsync(request);

            // Assert
            Assert.Equal(200, result.StatusCode);
            Assert.True(result.Headers.ContainsKey("Content-Type"));
            Assert.Equal("application/json", result.Headers["Content-Type"]);

            var responseDoc = System.Text.Json.JsonDocument.Parse(result.Body);
            Assert.True(responseDoc.RootElement.GetProperty("success").GetBoolean());

            // Verify that the service was called with the correct parameters
            _mockAtomServiceWrapper.Verify(x => x.GetAtomByIdAsync(atomId), Times.Once);
            _mockAtomServiceWrapper.Verify(x => x.PermanentlyDeleteAtomAsync(atomId), Times.Once);
        }

        [Fact]
        public async Task HandleAsync_MissingAtomIdOrUserId_ReturnsBadRequest()
        {
            // Arrange
            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                Body = JsonHelper.Serialize(new AtomRequests.PermanentlyDeleteAtomRequest
                {
                    AtomId = null, // Thiếu AtomId
                    UserId = "user-123"
                })
            };

            // Act
            var result = await _handler.HandleAsync(request);

            // Assert
            Assert.Equal(400, result.StatusCode);
            Assert.True(result.Headers.ContainsKey("Content-Type"));
            Assert.Equal("application/json", result.Headers["Content-Type"]);

            var responseDoc = System.Text.Json.JsonDocument.Parse(result.Body);
            Assert.Equal("AtomId and UserId are required", responseDoc.RootElement.GetProperty("message").GetString());

            // Verify that the service was not called
            _mockAtomServiceWrapper.Verify(x => x.GetAtomByIdAsync(It.IsAny<string>()), Times.Never);
            _mockAtomServiceWrapper.Verify(x => x.PermanentlyDeleteAtomAsync(It.IsAny<string>()), Times.Never);
        }

        [Fact]
        public async Task HandleAsync_ForbiddenAtomNotOwnedByUser_ReturnsForbiddenResponse()
        {
            // Arrange
            var atomId = "atom-123";
            var requestUserId = "user-123";
            var atomUserId = "user-456"; // Different user
            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                Body = JsonHelper.Serialize(new AtomRequests.PermanentlyDeleteAtomRequest
                {
                    AtomId = atomId,
                    UserId = requestUserId
                })
            };

            var atom = new AtomResponse
            {
                AtomId = atomId,
                UserId = atomUserId, // Different user owns this atom
                Title = "Test Atom",
                Content = "Test content",
                Type = "concept"
            };

            _mockAtomServiceWrapper
                .Setup(x => x.GetAtomByIdAsync(atomId))
                .ReturnsAsync(atom);

            // Act
            var result = await _handler.HandleAsync(request);

            // Assert
            Assert.Equal(403, result.StatusCode);
            Assert.True(result.Headers.ContainsKey("Content-Type"));
            Assert.Equal("application/json", result.Headers["Content-Type"]);

            var responseDoc = System.Text.Json.JsonDocument.Parse(result.Body);
            Assert.Equal("Forbidden: You do not own this atom.", responseDoc.RootElement.GetProperty("message").GetString());

            // Verify that GetAtomByIdAsync was called but PermanentlyDeleteAtomAsync was not
            _mockAtomServiceWrapper.Verify(x => x.GetAtomByIdAsync(atomId), Times.Once);
            _mockAtomServiceWrapper.Verify(x => x.PermanentlyDeleteAtomAsync(It.IsAny<string>()), Times.Never);
        }


    }
}

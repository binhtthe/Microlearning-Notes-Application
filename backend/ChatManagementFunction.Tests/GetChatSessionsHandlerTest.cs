using Amazon.Lambda.APIGatewayEvents;
using Amazon.Lambda.Core;
using ChatManagementFunction.Handlers;
using ChatManagementFunction.Services;
using Common.Models;
using Common.Repositories;
using Moq;
using Xunit;

namespace ChatManagementFunction.Tests.Handlers
{
    public class GetChatSessionsHandlerTests
    {
        private readonly Mock<IChatRepository> _mockRepository;
        private readonly Mock<ILambdaContext> _mockContext;
        private readonly Mock<ILambdaLogger> _mockLogger;
        private readonly ChatService _chatService;
        private readonly GetChatSessionsHandler _handler;

        public GetChatSessionsHandlerTests()
        {
            _mockRepository = new Mock<IChatRepository>();
            _mockContext = new Mock<ILambdaContext>();
            _mockLogger = new Mock<ILambdaLogger>();
            _mockContext.Setup(c => c.Logger).Returns(_mockLogger.Object);
            _chatService = new ChatService(_mockRepository.Object);
            _handler = new GetChatSessionsHandler(_chatService);
        }

        [Fact]
        public async Task Handle_WithValidUserId_ReturnsSuccess()
        {
            // Arrange
            var userId = "user123";
            var expectedSessions = new List<ChatMessage>
            {
                new ChatMessage
                {
                    ChatId = "chat1",
                    UserId = userId,
                    UserMessage = "Hello",
                    AgentReply = "Hi there!"
                }
            };

            _mockRepository.Setup(r => r.GetChatSessionsByUserIdAsync(userId))
                          .ReturnsAsync(expectedSessions);

            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                PathParameters = new Dictionary<string, string> { { "userId", userId } }
            };

            // Act
            var result = await _handler.Handle(request, _mockContext.Object);

            // Assert
            Assert.Equal(200, result.StatusCode);
            Assert.NotNull(result.Body);
            Assert.Equal("application/json", result.Headers["Content-Type"]);
            _mockRepository.Verify(r => r.GetChatSessionsByUserIdAsync(userId), Times.Once);
        }

        [Fact]
        public async Task Handle_WithNullPathParameters_ReturnsBadRequest()
        {
            // Arrange
            var request = new APIGatewayHttpApiV2ProxyRequest { PathParameters = null };

            // Act
            var result = await _handler.Handle(request, _mockContext.Object);

            // Assert
            Assert.Equal(400, result.StatusCode);
            Assert.Equal("{\"message\": \"userId is required\"}", result.Body);
            _mockRepository.Verify(r => r.GetChatSessionsByUserIdAsync(It.IsAny<string>()), Times.Never);
        }

        [Fact]
        public async Task Handle_WithEmptyUserId_ReturnsBadRequest()
        {
            // Arrange
            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                PathParameters = new Dictionary<string, string> { { "userId", "" } }
            };

            // Act
            var result = await _handler.Handle(request, _mockContext.Object);

            // Assert
            Assert.Equal(400, result.StatusCode);
            Assert.Equal("{\"message\": \"userId is required\"}", result.Body);
            _mockRepository.Verify(r => r.GetChatSessionsByUserIdAsync(It.IsAny<string>()), Times.Never);
        }

        [Fact]
        public async Task Handle_WhenRepositoryThrowsException_ReturnsInternalServerError()
        {
            // Arrange
            var userId = "user123";
            var expectedException = new Exception("Database connection failed");

            _mockRepository.Setup(r => r.GetChatSessionsByUserIdAsync(userId))
                          .ThrowsAsync(expectedException);

            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                PathParameters = new Dictionary<string, string> { { "userId", userId } }
            };

            // Act
            var result = await _handler.Handle(request, _mockContext.Object);

            // Assert
            Assert.Equal(500, result.StatusCode);
            Assert.Equal("{\"message\": \"Internal server error\"}", result.Body);
            _mockLogger.Verify(l => l.LogError(It.IsAny<string>()), Times.Once);
            _mockRepository.Verify(r => r.GetChatSessionsByUserIdAsync(userId), Times.Once);
        }
    }
}
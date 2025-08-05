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
    public class GetChatHistoryHandlerTests
    {
        private readonly Mock<IChatRepository> _mockRepository;
        private readonly Mock<ILambdaContext> _mockContext;
        private readonly ChatService _chatService;
        private readonly GetChatHistoryHandler _handler;

        public GetChatHistoryHandlerTests()
        {
            _mockRepository = new Mock<IChatRepository>();
            _mockContext = new Mock<ILambdaContext>();
            _chatService = new ChatService(_mockRepository.Object);
            _handler = new GetChatHistoryHandler(_chatService);
        }

        [Fact]
        public async Task Handle_WithValidChatId_ReturnsSuccess()
        {
            // Arrange
            var chatId = "test-chat-id";
            var expectedMessages = new List<ChatMessage>
            {
                new ChatMessage
                {
                    ChatId = chatId,
                    UserId = "user1",
                    UserMessage = "Hello",
                    AgentReply = "Hi there!"
                }
            };

            _mockRepository.Setup(r => r.GetChatHistory(chatId))
                          .ReturnsAsync(expectedMessages);

            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                PathParameters = new Dictionary<string, string> { { "chatId", chatId } }
            };

            // Act
            var result = await _handler.Handle(request, _mockContext.Object);

            // Assert
            Assert.Equal(200, result.StatusCode);
            Assert.NotNull(result.Body);
            Assert.Equal("application/json", result.Headers["Content-Type"]);
            _mockRepository.Verify(r => r.GetChatHistory(chatId), Times.Once);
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
            Assert.Equal("{\"message\": \"chatId is required\"}", result.Body);
            _mockRepository.Verify(r => r.GetChatHistory(It.IsAny<string>()), Times.Never);
        }

        [Fact]
        public async Task Handle_WithEmptyChatId_ReturnsBadRequest()
        {
            // Arrange
            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                PathParameters = new Dictionary<string, string> { { "chatId", "" } }
            };

            // Act
            var result = await _handler.Handle(request, _mockContext.Object);

            // Assert
            Assert.Equal(400, result.StatusCode);
            Assert.Equal("{\"message\": \"chatId is required\"}", result.Body);
            _mockRepository.Verify(r => r.GetChatHistory(It.IsAny<string>()), Times.Never);
        }
    }
}
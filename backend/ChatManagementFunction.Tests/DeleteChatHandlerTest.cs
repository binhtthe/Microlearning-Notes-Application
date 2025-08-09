using Amazon.Lambda.APIGatewayEvents;
using Amazon.Lambda.Core;
using ChatManagementFunction.Handlers;
using ChatManagementFunction.Services;
using Common.Repositories;
using Moq;
using Xunit;

namespace ChatManagementFunction.Tests.Handlers
{
    public class DeleteChatHandlerTests
    {
        private readonly Mock<IChatRepository> _mockRepository;
        private readonly Mock<ILambdaContext> _mockContext;
        private readonly Mock<ILambdaLogger> _mockLogger;
        private readonly ChatService _chatService;
        private readonly DeleteChatHandler _handler;

        public DeleteChatHandlerTests()
        {
            _mockRepository = new Mock<IChatRepository>();
            _mockContext = new Mock<ILambdaContext>();
            _mockLogger = new Mock<ILambdaLogger>();
            _mockContext.Setup(c => c.Logger).Returns(_mockLogger.Object);
            _chatService = new ChatService(_mockRepository.Object);
            _handler = new DeleteChatHandler(_chatService);
        }

        [Fact]
        public async Task Handle_WithValidChatId_ReturnsSuccessWithDeletedCount()
        {
            // Arrange
            var chatId = Guid.NewGuid().ToString();
            var deletedCount = 5;

            _mockRepository.Setup(r => r.DeleteChatAsync(chatId))
                          .ReturnsAsync(deletedCount);

            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                PathParameters = new Dictionary<string, string> { { "chatId", chatId } }
            };

            // Act
            var result = await _handler.Handle(request, _mockContext.Object);

            // Assert
            Assert.Equal(200, result.StatusCode);
            Assert.Contains("Chat deleted successfully", result.Body);
            Assert.Contains($"\"deletedCount\": {deletedCount}", result.Body);
            _mockRepository.Verify(r => r.DeleteChatAsync(chatId), Times.Once);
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
        }

        [Fact]
        public async Task Handle_WhenChatNotFound_ReturnsNotFound()
        {
            // Arrange
            var chatId = Guid.NewGuid().ToString();

            _mockRepository.Setup(r => r.DeleteChatAsync(chatId))
                          .ReturnsAsync(0);

            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                PathParameters = new Dictionary<string, string> { { "chatId", chatId } }
            };

            // Act
            var result = await _handler.Handle(request, _mockContext.Object);

            // Assert
            Assert.Equal(404, result.StatusCode);
            Assert.Equal("{\"message\": \"Chat not found\"}", result.Body);
        }

        [Fact]
        public async Task Handle_WhenRepositoryThrowsException_ReturnsInternalServerError()
        {
            // Arrange
            var chatId = Guid.NewGuid().ToString();

            _mockRepository.Setup(r => r.DeleteChatAsync(chatId))
                          .ThrowsAsync(new Exception("Database error"));

            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                PathParameters = new Dictionary<string, string> { { "chatId", chatId } }
            };

            // Act
            var result = await _handler.Handle(request, _mockContext.Object);

            // Assert
            Assert.Equal(500, result.StatusCode);
            Assert.Equal("{\"message\": \"Internal server error\"}", result.Body);
            _mockLogger.Verify(l => l.LogError(It.Is<string>(s => s.Contains("Error deleting chat:"))), Times.Once);
            _mockRepository.Verify(r => r.DeleteChatAsync(chatId), Times.Once);
        }
    }
}
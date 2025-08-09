using Amazon.Lambda.APIGatewayEvents;
using Amazon.Lambda.Core;
using ChatManagementFunction.Handlers;
using ChatManagementFunction.Services;
using Common.Models;
using Common.Repositories;
using Moq;
using System.Text.Json;
using Xunit;

namespace ChatManagementFunction.Tests.Handlers
{
    public class SaveMessageHandlerTests
    {
        private readonly Mock<IChatRepository> _mockRepository;
        private readonly Mock<ILambdaContext> _mockContext;
        private readonly Mock<ILambdaLogger> _mockLogger;
        private readonly ChatService _chatService;
        private readonly SaveMessageHandler _handler;

        public SaveMessageHandlerTests()
        {
            _mockRepository = new Mock<IChatRepository>();
            _mockContext = new Mock<ILambdaContext>();
            _mockLogger = new Mock<ILambdaLogger>();
            _mockContext.Setup(c => c.Logger).Returns(_mockLogger.Object);
            _chatService = new ChatService(_mockRepository.Object);
            _handler = new SaveMessageHandler(_chatService);
        }

        [Fact]
        public async Task Handle_WithValidMessage_ReturnsSuccess()
        {
            // Arrange
            var validMessage = new ChatMessage
            {
                ChatId = Guid.NewGuid().ToString(),
                UserId = "user123",
                UserMessage = "Hello",
                AgentReply = "Hi there!"
            };

            var requestBody = JsonSerializer.Serialize(validMessage);
            var request = new APIGatewayHttpApiV2ProxyRequest { Body = requestBody };

            _mockRepository.Setup(r => r.SaveMessage(It.IsAny<ChatMessage>()))
                          .Returns(Task.CompletedTask);

            // Act
            var result = await _handler.Handle(request, _mockContext.Object);

            // Assert
            Assert.Equal(200, result.StatusCode);
            Assert.Contains("Saved successfully", result.Body);
            Assert.Contains(validMessage.ChatId, result.Body);
            _mockRepository.Verify(r => r.SaveMessage(It.IsAny<ChatMessage>()), Times.Once);
        }

        [Fact]
        public async Task Handle_WithoutUserId_ReturnsBadRequest()
        {
            // Arrange
            var invalidMessage = new ChatMessage
            {
                ChatId = Guid.NewGuid().ToString(),
                UserMessage = "Hello"
                // UserId is missing
            };

            var requestBody = JsonSerializer.Serialize(invalidMessage);
            var request = new APIGatewayHttpApiV2ProxyRequest { Body = requestBody };

            // Act
            var result = await _handler.Handle(request, _mockContext.Object);

            // Assert
            Assert.Equal(400, result.StatusCode);
            Assert.Equal("{\"message\": \"UserId is required\"}", result.Body);
            _mockRepository.Verify(r => r.SaveMessage(It.IsAny<ChatMessage>()), Times.Never);
        }

        [Fact]
        public async Task Handle_WithInvalidChatIdGuid_ReturnsBadRequest()
        {
            // Arrange
            var invalidMessage = new ChatMessage
            {
                ChatId = "invalid-guid",
                UserId = "user123",
                UserMessage = "Hello"
            };

            var requestBody = JsonSerializer.Serialize(invalidMessage);
            var request = new APIGatewayHttpApiV2ProxyRequest { Body = requestBody };

            // Act
            var result = await _handler.Handle(request, _mockContext.Object);

            // Assert
            Assert.Equal(400, result.StatusCode);
            Assert.Equal("{\"message\": \"ChatId must be a valid GUID\"}", result.Body);
            _mockRepository.Verify(r => r.SaveMessage(It.IsAny<ChatMessage>()), Times.Never);
        }

        [Fact]
        public async Task Handle_WithoutChatId_GeneratesNewGuidAndReturnsSuccess()
        {
            // Arrange
            var messageWithoutChatId = new ChatMessage
            {
                UserId = "user123",
                UserMessage = "Hello"
                // ChatId is missing - should be generated
            };

            var requestBody = JsonSerializer.Serialize(messageWithoutChatId);
            var request = new APIGatewayHttpApiV2ProxyRequest { Body = requestBody };

            _mockRepository.Setup(r => r.SaveMessage(It.IsAny<ChatMessage>()))
                          .Returns(Task.CompletedTask);

            // Act
            var result = await _handler.Handle(request, _mockContext.Object);

            // Assert
            Assert.Equal(200, result.StatusCode);
            Assert.Contains("Saved successfully", result.Body);
            _mockRepository.Verify(r => r.SaveMessage(It.IsAny<ChatMessage>()), Times.Once);
        }

        [Fact]
        public async Task Handle_WithInvalidJson_ReturnsBadRequest()
        {
            // Arrange
            var request = new APIGatewayHttpApiV2ProxyRequest { Body = "invalid json" };

            // Act
            var result = await _handler.Handle(request, _mockContext.Object);

            // Assert
            Assert.Equal(400, result.StatusCode);
            Assert.Equal("{\"message\": \"Invalid JSON format\"}", result.Body);
            _mockLogger.Verify(l => l.LogError(It.Is<string>(s => s.Contains("JSON parsing error:"))), Times.Once);
            _mockRepository.Verify(r => r.SaveMessage(It.IsAny<ChatMessage>()), Times.Never);
        }

        [Fact]
        public async Task Handle_WhenRepositoryThrowsException_ReturnsInternalServerError()
        {
            // Arrange
            var validMessage = new ChatMessage
            {
                ChatId = Guid.NewGuid().ToString(),
                UserId = "user123",
                UserMessage = "Hello"
            };

            var requestBody = JsonSerializer.Serialize(validMessage);
            var request = new APIGatewayHttpApiV2ProxyRequest { Body = requestBody };

            _mockRepository.Setup(r => r.SaveMessage(It.IsAny<ChatMessage>()))
                          .ThrowsAsync(new Exception("Database error"));

            // Act
            var result = await _handler.Handle(request, _mockContext.Object);

            // Assert
            Assert.Equal(500, result.StatusCode);
            Assert.Equal("{\"message\": \"Internal server error\"}", result.Body);
            _mockLogger.Verify(l => l.LogError(It.Is<string>(s => s.Contains("Error saving message:"))), Times.Once);
            _mockRepository.Verify(r => r.SaveMessage(It.IsAny<ChatMessage>()), Times.Once);
        }
    }
}
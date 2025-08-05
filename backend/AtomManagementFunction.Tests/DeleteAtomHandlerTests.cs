using System;
using System.Collections.Generic;
using System.Threading.Tasks;
using Amazon.Lambda.APIGatewayEvents;
using Amazon.Lambda.Core;
using Amazon.Lambda.TestUtilities;
using Common.Responses;
using Moq;
using Xunit;
using static Common.Responses.AtomResponses;

namespace AtomManagementFunction.Tests
{
    public class DeleteAtomHandlerTests
    {
        private readonly Mock<ILambdaContext> _mockContext;
        private readonly Mock<ILambdaLogger> _mockLogger;
        private readonly Mock<IAtomService> _mockAtomService;

        public DeleteAtomHandlerTests()
        {
            _mockContext = new Mock<ILambdaContext>();
            _mockLogger = new Mock<ILambdaLogger>();
            _mockAtomService = new Mock<IAtomService>();
            
            _mockContext.Setup(x => x.Logger).Returns(_mockLogger.Object);
        }

        [Fact]
        public async Task HandleAsync_ValidAtomId_ReturnsSuccessResponse()
        {
            // Arrange
            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                RequestContext = new APIGatewayHttpApiV2ProxyRequest.ProxyRequestContext
                {
                    Http = new APIGatewayHttpApiV2ProxyRequest.HttpDescription
                    {
                        Path = "/atoms/atom123"
                    }
                }
            };

            var expectedResponse = new DeleteAtomResponse
            {
                Success = true,
                Message = "Atom deleted successfully"
            };

            _mockAtomService.Setup(x => x.DeleteAtomAsync("atom123"))
                .ReturnsAsync(expectedResponse);

            var handler = new DeleteAtomHandlerWrapper(_mockAtomService.Object);

            // Act
            var result = await handler.HandleAsync(request, _mockContext.Object);

            // Assert
            Assert.Equal(200, result.StatusCode);
            Assert.Equal("application/json", result.Headers["Content-Type"]);
            
            using var doc = System.Text.Json.JsonDocument.Parse(result.Body);
            var success = doc.RootElement.GetProperty("success").GetBoolean();
            var message = doc.RootElement.GetProperty("message").GetString();
            
            Assert.True(success);
            Assert.Equal("Atom deleted successfully", message);
        }

        [Fact]
        public async Task HandleAsync_InvalidPathFormat_ReturnsBadRequest()
        {
            // Arrange
            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                RequestContext = new APIGatewayHttpApiV2ProxyRequest.ProxyRequestContext
                {
                    Http = new APIGatewayHttpApiV2ProxyRequest.HttpDescription
                    {
                        Path = "/invalid/path"
                    }
                }
            };

            var handler = new DeleteAtomHandlerWrapper(_mockAtomService.Object);

            // Act
            var result = await handler.HandleAsync(request, _mockContext.Object);

            // Assert
            Assert.Equal(400, result.StatusCode);
            Assert.Equal("application/json", result.Headers["Content-Type"]);
            
            using var doc = System.Text.Json.JsonDocument.Parse(result.Body);
            var message = doc.RootElement.GetProperty("message").GetString();
            Assert.Equal("Invalid path format. Expected /atoms/{atomId}", message);
        }

        [Fact]
        public async Task HandleAsync_AtomNotFound_ReturnsNotFoundResponse()
        {
            // Arrange
            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                RequestContext = new APIGatewayHttpApiV2ProxyRequest.ProxyRequestContext
                {
                    Http = new APIGatewayHttpApiV2ProxyRequest.HttpDescription
                    {
                        Path = "/atoms/nonexistent"
                    }
                }
            };

            var expectedResponse = new DeleteAtomResponse
            {
                Success = false,
                Message = "Atom not found"
            };

            _mockAtomService.Setup(x => x.DeleteAtomAsync("nonexistent"))
                .ReturnsAsync(expectedResponse);

            var handler = new DeleteAtomHandlerWrapper(_mockAtomService.Object);

            // Act
            var result = await handler.HandleAsync(request, _mockContext.Object);

            // Assert
            Assert.Equal(404, result.StatusCode);
            Assert.Equal("application/json", result.Headers["Content-Type"]);
            
            using var doc = System.Text.Json.JsonDocument.Parse(result.Body);
            var message = doc.RootElement.GetProperty("message").GetString();
            Assert.Equal("Atom not found", message);
        }
    }
}

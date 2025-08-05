using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;
using Amazon.Lambda.APIGatewayEvents;
using Amazon.Lambda.Core;
using Amazon.Lambda.TestUtilities;
using Common.Enums;
using Common.Requests;
using Common.Responses;
using Moq;
using Newtonsoft.Json;
using Newtonsoft.Json.Linq;
using ReviewSystemFunction.Handlers.Reports;
using ReviewSystemFunction.Services;
using Xunit;

namespace ReviewSystemFunction.Tests
{
    public class SubmitReportHandlerTest
    {
        private readonly Mock<IReportService> _mockReportService;
        private readonly SubmitReportHandler _handler;
        private readonly TestLambdaContext _context;

        public SubmitReportHandlerTest()
        {
            _mockReportService = new Mock<IReportService>();
            _handler = new SubmitReportHandler(_mockReportService.Object);
            _context = new TestLambdaContext();
        }

        [Fact]
        public async Task HandleAsync_SubmitReportSuccess_ReturnsCreatedResponse()
        {
            // Arrange
            var request = CreateValidRequest();
            var expectedResponse = CreateMockSubmitReportResponse();
            
            _mockReportService
                .Setup(x => x.SubmitReportAsync(It.IsAny<SubmitReportRequest>(), It.IsAny<string>(), It.IsAny<ILambdaContext>()))
                .ReturnsAsync(expectedResponse);

            // Act
            var result = await _handler.HandleAsync(request, _context);

            // Assert
            Assert.Equal(201, result.StatusCode); // Created
            Assert.NotNull(result.Body);
            
            var response = JsonConvert.DeserializeObject<SubmitReportResponse>(result.Body);
            Assert.NotNull(response);
            Assert.Equal(expectedResponse.ReportId, response.ReportId);
            Assert.Equal(expectedResponse.Status, response.Status);
            Assert.Equal(expectedResponse.Message, response.Message);
            
            // Verify CORS headers
            Assert.True(result.Headers.ContainsKey("Content-Type"));
            Assert.True(result.Headers.ContainsKey("Access-Control-Allow-Origin"));
            Assert.Equal("application/json", result.Headers["Content-Type"]);
            Assert.Equal("*", result.Headers["Access-Control-Allow-Origin"]);
            
            // Verify service was called with correct parameters
            _mockReportService.Verify(x => x.SubmitReportAsync(
                It.Is<SubmitReportRequest>(r => 
                    r.UserId == "user123" &&
                    r.Title == "Test Report Title" &&
                    r.Description == "Test report description with sufficient length to meet validation requirements" &&
                    r.Reason == ReportReason.QuestionUnclear &&
                    r.EntityType == "atom" &&
                    r.EntityId == "entity-123" &&
                    r.AtomId == "atom-123" &&
                    r.SessionId == "session-123" &&
                    r.Level == 1),
                "user123",
                _context), Times.Once);
        }

        [Fact]
        public async Task HandleAsync_RequestBodyEmpty_ReturnsBadRequestError()
        {
            // Arrange
            var request = CreateEmptyBodyRequest();

            // Act
            var result = await _handler.HandleAsync(request, _context);

            // Assert
            Assert.Equal(400, result.StatusCode);
            Assert.NotNull(result.Body);
            
            var errorResponse = JsonConvert.DeserializeObject<JObject>(result.Body);
            Assert.NotNull(errorResponse);
            Assert.Equal("Request body is required", errorResponse["error"].ToString());
            Assert.Equal(400, (int)errorResponse["statusCode"]);
            
            // Verify service was not called
            _mockReportService.Verify(x => x.SubmitReportAsync(It.IsAny<SubmitReportRequest>(), It.IsAny<string>(), It.IsAny<ILambdaContext>()), Times.Never);
        }

        [Fact]
        public async Task HandleAsync_InvalidJsonFormat_ReturnsBadRequestError()
        {
            // Arrange
            var request = CreateInvalidJsonRequest();

            // Act
            var result = await _handler.HandleAsync(request, _context);

            // Assert
            Assert.Equal(400, result.StatusCode);
            Assert.NotNull(result.Body);
            
            var errorResponse = JsonConvert.DeserializeObject<JObject>(result.Body);
            Assert.NotNull(errorResponse);
            Assert.Equal("Invalid JSON format", errorResponse["error"].ToString());
            Assert.Equal(400, (int)errorResponse["statusCode"]);
            
            // Verify service was not called
            _mockReportService.Verify(x => x.SubmitReportAsync(It.IsAny<SubmitReportRequest>(), It.IsAny<string>(), It.IsAny<ILambdaContext>()), Times.Never);
        }

        [Fact]
        public async Task HandleAsync_MissingUserId_ReturnsBadRequestError()
        {
            // Arrange
            var request = CreateRequestWithoutUserId();

            // Act
            var result = await _handler.HandleAsync(request, _context);

            // Assert
            Assert.Equal(400, result.StatusCode);
            Assert.NotNull(result.Body);
            
            var errorResponse = JsonConvert.DeserializeObject<JObject>(result.Body);
            Assert.NotNull(errorResponse);
            Assert.Equal("UserId is required", errorResponse["error"].ToString());
            Assert.Equal(400, (int)errorResponse["statusCode"]);
            
            // Verify service was not called
            _mockReportService.Verify(x => x.SubmitReportAsync(It.IsAny<SubmitReportRequest>(), It.IsAny<string>(), It.IsAny<ILambdaContext>()), Times.Never);
        }

        [Fact]
        public async Task HandleAsync_ValidationErrors_ReturnsBadRequestError()
        {
            // Arrange
            var request = CreateRequestWithValidationErrors();

            // Act
            var result = await _handler.HandleAsync(request, _context);

            // Assert
            Assert.Equal(400, result.StatusCode);
            Assert.NotNull(result.Body);
            
            var errorResponse = JsonConvert.DeserializeObject<JObject>(result.Body);
            Assert.NotNull(errorResponse);
            Assert.Contains("Validation errors:", errorResponse["error"].ToString());
            Assert.Equal(400, (int)errorResponse["statusCode"]);
            
            // Verify service was not called
            _mockReportService.Verify(x => x.SubmitReportAsync(It.IsAny<SubmitReportRequest>(), It.IsAny<string>(), It.IsAny<ILambdaContext>()), Times.Never);
        }

        [Fact]
        public async Task HandleAsync_ServiceThrowsException_ReturnsInternalServerError()
        {
            // Arrange
            var request = CreateValidRequest();
            var exceptionMessage = "Database connection failed";
            
            _mockReportService
                .Setup(x => x.SubmitReportAsync(It.IsAny<SubmitReportRequest>(), It.IsAny<string>(), It.IsAny<ILambdaContext>()))
                .ThrowsAsync(new Exception(exceptionMessage));

            // Act
            var result = await _handler.HandleAsync(request, _context);

            // Assert
            Assert.Equal(500, result.StatusCode);
            Assert.NotNull(result.Body);
            
            var errorResponse = JsonConvert.DeserializeObject<JObject>(result.Body);
            Assert.NotNull(errorResponse);
            Assert.Equal("Failed to submit report", errorResponse["error"].ToString());
            Assert.Equal(500, (int)errorResponse["statusCode"]);
            
            // Verify service was called
            _mockReportService.Verify(x => x.SubmitReportAsync(It.IsAny<SubmitReportRequest>(), It.IsAny<string>(), It.IsAny<ILambdaContext>()), Times.Once);
        }

        [Fact]
        public async Task HandleAsync_NullRequest_ReturnsBadRequestError()
        {
            // Arrange
            var request = CreateNullRequestRequest();

            // Act
            var result = await _handler.HandleAsync(request, _context);

            // Assert
            Assert.Equal(400, result.StatusCode);
            Assert.NotNull(result.Body);
            
            var errorResponse = JsonConvert.DeserializeObject<JObject>(result.Body);
            Assert.NotNull(errorResponse);
            Assert.Equal("Invalid request format", errorResponse["error"].ToString());
            Assert.Equal(400, (int)errorResponse["statusCode"]);
            
            // Verify service was not called
            _mockReportService.Verify(x => x.SubmitReportAsync(It.IsAny<SubmitReportRequest>(), It.IsAny<string>(), It.IsAny<ILambdaContext>()), Times.Never);
        }

        [Fact]
        public async Task HandleAsync_InvalidTitle_ReturnsValidationError()
        {
            // Arrange
            var request = CreateRequestWithInvalidTitle();

            // Act
            var result = await _handler.HandleAsync(request, _context);

            // Assert
            Assert.Equal(400, result.StatusCode);
            Assert.NotNull(result.Body);
            
            var errorResponse = JsonConvert.DeserializeObject<JObject>(result.Body);
            Assert.NotNull(errorResponse);
            Assert.Contains("Title must be between 5 and 200 characters", errorResponse["error"].ToString());
            
            // Verify service was not called
            _mockReportService.Verify(x => x.SubmitReportAsync(It.IsAny<SubmitReportRequest>(), It.IsAny<string>(), It.IsAny<ILambdaContext>()), Times.Never);
        }

        #region Helper Methods

        private APIGatewayHttpApiV2ProxyRequest CreateValidRequest()
        {
            var submitRequest = new SubmitReportRequest
            {
                UserId = "user123",
                Title = "Test Report Title",
                Description = "Test report description with sufficient length to meet validation requirements",
                Reason = ReportReason.QuestionUnclear,
                EntityType = "atom",
                EntityId = "entity-123",
                AtomId = "atom-123",
                SessionId = "session-123",
                Level = 1,
                Metadata = new Dictionary<string, object>
                {
                    ["testKey"] = "testValue"
                }
            };

            return new APIGatewayHttpApiV2ProxyRequest
            {
                Body = JsonConvert.SerializeObject(submitRequest)
            };
        }

        private APIGatewayHttpApiV2ProxyRequest CreateEmptyBodyRequest()
        {
            return new APIGatewayHttpApiV2ProxyRequest
            {
                Body = null
            };
        }

        private APIGatewayHttpApiV2ProxyRequest CreateInvalidJsonRequest()
        {
            return new APIGatewayHttpApiV2ProxyRequest
            {
                Body = "{ invalid json format"
            };
        }

        private APIGatewayHttpApiV2ProxyRequest CreateRequestWithoutUserId()
        {
            var submitRequest = new SubmitReportRequest
            {
                UserId = null, // Missing UserId
                Title = "Test Report Title",
                Description = "Test report description with sufficient length to meet validation requirements",
                Reason = ReportReason.QuestionUnclear,
                EntityType = "atom",
                EntityId = "entity-123",
                Level = 1
            };

            return new APIGatewayHttpApiV2ProxyRequest
            {
                Body = JsonConvert.SerializeObject(submitRequest)
            };
        }

        private APIGatewayHttpApiV2ProxyRequest CreateRequestWithValidationErrors()
        {
            var submitRequest = new SubmitReportRequest
            {
                UserId = "user123",
                Title = "", // Invalid: empty title
                Description = "", // Invalid: empty description
                Reason = ReportReason.QuestionUnclear,
                EntityType = "", // Invalid: empty entity type
                EntityId = "", // Invalid: empty entity id
                Level = 1
            };

            return new APIGatewayHttpApiV2ProxyRequest
            {
                Body = JsonConvert.SerializeObject(submitRequest)
            };
        }

        private APIGatewayHttpApiV2ProxyRequest CreateRequestWithInvalidTitle()
        {
            var submitRequest = new SubmitReportRequest
            {
                UserId = "user123",
                Title = "abc", // Too short
                Description = "Test report description with sufficient length to meet validation requirements",
                Reason = ReportReason.QuestionUnclear,
                EntityType = "atom",
                EntityId = "entity-123",
                Level = 1
            };

            return new APIGatewayHttpApiV2ProxyRequest
            {
                Body = JsonConvert.SerializeObject(submitRequest)
            };
        }

        private APIGatewayHttpApiV2ProxyRequest CreateNullRequestRequest()
        {
            return new APIGatewayHttpApiV2ProxyRequest
            {
                Body = "null"
            };
        }

        private SubmitReportResponse CreateMockSubmitReportResponse()
        {
            return new SubmitReportResponse
            {
                ReportId = "report-123",
                CreatedAt = DateTime.UtcNow,
                Status = "Pending",
                Message = "Report submitted successfully. Thank you for your feedback!"
            };
        }

        #endregion
    }
}

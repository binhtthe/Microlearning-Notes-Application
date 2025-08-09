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
using ReviewSystemFunction.Handlers.Reports;
using ReviewSystemFunction.Services;
using Xunit;

namespace ReviewSystemFunction.Tests
{
    public class GetReportHandlerTest
    {
        private readonly Mock<IReportService> _mockReportService;
        private readonly GetReportsHandler _handler;
        private readonly TestLambdaContext _context;

        public GetReportHandlerTest()
        {
            _mockReportService = new Mock<IReportService>();
            _handler = new GetReportsHandler(_mockReportService.Object);
            _context = new TestLambdaContext();
        }

        [Fact]
        public async Task HandleAsync_GetReportsSuccessWithFullParameters_ReturnsSuccessResponse()
        {
            // Arrange
            var request = CreateRequestWithFullParameters();
            var expectedResponse = CreateMockGetReportsResponse();
            
            _mockReportService
                .Setup(x => x.GetReportsAsync(It.IsAny<GetReportsRequest>(), It.IsAny<string>(), It.IsAny<ILambdaContext>()))
                .ReturnsAsync(expectedResponse);

            // Act
            var result = await _handler.HandleAsync(request, _context);

            // Assert
            Assert.Equal(200, result.StatusCode);
            Assert.NotNull(result.Body);
            
            var response = JsonConvert.DeserializeObject<GetReportsResponse>(result.Body);
            Assert.NotNull(response);
            Assert.Equal(expectedResponse.Reports.Count, response.Reports.Count);
            Assert.Equal(expectedResponse.TotalCount, response.TotalCount);
            
            // Verify CORS headers
            Assert.True(result.Headers.ContainsKey("Content-Type"));
            Assert.True(result.Headers.ContainsKey("Access-Control-Allow-Origin"));
            Assert.Equal("application/json", result.Headers["Content-Type"]);
            Assert.Equal("*", result.Headers["Access-Control-Allow-Origin"]);
            
            // Verify service was called with correct parameters
            _mockReportService.Verify(x => x.GetReportsAsync(
                It.Is<GetReportsRequest>(r => 
                    r.UserId == "user123" &&
                    r.Status == "pending" &&
                    r.EntityType == "atom" &&
                    r.Limit == 50 &&
                    r.NextToken == "next-token-123" &&
                    r.Reason == ReportReason.QuestionUnclear &&
                    r.StartDate == DateTime.Parse("2024-01-01") &&
                    r.EndDate == DateTime.Parse("2024-12-31")),
                "user123",
                _context), Times.Once);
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
            
            var errorResponse = JsonConvert.DeserializeObject<dynamic>(result.Body);
            Assert.NotNull(errorResponse);
            Assert.Equal("UserId is required in query parameters", errorResponse.error.ToString());
            Assert.Equal(400, (int)errorResponse.statusCode);
            
            // Verify service was not called
            _mockReportService.Verify(x => x.GetReportsAsync(It.IsAny<GetReportsRequest>(), It.IsAny<string>(), It.IsAny<ILambdaContext>()), Times.Never);
        }

        [Fact]
        public async Task HandleAsync_GetReportsSuccessWithMinimalParameters_ReturnsSuccessResponse()
        {
            // Arrange
            var request = CreateRequestWithMinimalParameters();
            var expectedResponse = CreateMockGetReportsResponse();
            
            _mockReportService
                .Setup(x => x.GetReportsAsync(It.IsAny<GetReportsRequest>(), It.IsAny<string>(), It.IsAny<ILambdaContext>()))
                .ReturnsAsync(expectedResponse);

            // Act
            var result = await _handler.HandleAsync(request, _context);

            // Assert
            Assert.Equal(200, result.StatusCode);
            Assert.NotNull(result.Body);
            
            var response = JsonConvert.DeserializeObject<GetReportsResponse>(result.Body);
            Assert.NotNull(response);
            Assert.Equal(expectedResponse.Reports.Count, response.Reports.Count);
            
            // Verify service was called with minimal parameters
            _mockReportService.Verify(x => x.GetReportsAsync(
                It.Is<GetReportsRequest>(r => 
                    r.UserId == "user123" &&
                    string.IsNullOrEmpty(r.Status) &&
                    string.IsNullOrEmpty(r.EntityType) &&
                    r.Limit == 50 && // Default value
                    string.IsNullOrEmpty(r.NextToken) &&
                    r.Reason == null &&
                    r.StartDate == null &&
                    r.EndDate == null),
                "user123",
                _context), Times.Once);
        }

        [Fact]
        public async Task HandleAsync_QueryParameterParsingLogic_HandlesAllParametersCorrectly()
        {
            // Arrange
            var request = CreateRequestWithAllParameterTypes();
            var expectedResponse = CreateMockGetReportsResponse();
            
            _mockReportService
                .Setup(x => x.GetReportsAsync(It.IsAny<GetReportsRequest>(), It.IsAny<string>(), It.IsAny<ILambdaContext>()))
                .ReturnsAsync(expectedResponse);

            // Act
            var result = await _handler.HandleAsync(request, _context);

            // Assert
            Assert.Equal(200, result.StatusCode);
            
            // Verify service was called with correctly parsed parameters
            _mockReportService.Verify(x => x.GetReportsAsync(
                It.Is<GetReportsRequest>(r => 
                    r.UserId == "user123" &&
                    r.Status == "resolved" &&
                    r.EntityType == "session" &&
                    r.Limit == 25 && // Should be capped at 100, but we're testing the parsing
                    r.NextToken == "token-456" &&
                    r.Reason == ReportReason.EvaluationIncorrect &&
                    r.StartDate == DateTime.Parse("2024-06-01") &&
                    r.EndDate == DateTime.Parse("2024-06-30")),
                "user123",
                _context), Times.Once);
        }

        [Fact]
        public async Task HandleAsync_ServiceThrowsException_ReturnsInternalServerError()
        {
            // Arrange
            var request = CreateRequestWithMinimalParameters();
            var exceptionMessage = "Database connection failed";
            
            _mockReportService
                .Setup(x => x.GetReportsAsync(It.IsAny<GetReportsRequest>(), It.IsAny<string>(), It.IsAny<ILambdaContext>()))
                .ThrowsAsync(new Exception(exceptionMessage));

            // Act
            var result = await _handler.HandleAsync(request, _context);

            // Assert
            Assert.Equal(500, result.StatusCode);
            Assert.NotNull(result.Body);
            
            var errorResponse = JsonConvert.DeserializeObject<dynamic>(result.Body);
            Assert.NotNull(errorResponse);
            Assert.Equal("Failed to retrieve reports", errorResponse.error.ToString());
            Assert.Equal(500, (int)errorResponse.statusCode);
            
            // Verify service was called
            _mockReportService.Verify(x => x.GetReportsAsync(It.IsAny<GetReportsRequest>(), It.IsAny<string>(), It.IsAny<ILambdaContext>()), Times.Once);
        }

        [Theory]
        [InlineData("invalid-limit", 50)] // Should default to 50 when parsing fails
        [InlineData("150", 100)] // Should cap at 100
        [InlineData("25", 25)] // Should accept valid number
        public async Task HandleAsync_LimitParameterParsing_HandlesVariousInputs(string limitInput, int expectedLimit)
        {
            // Arrange
            var request = CreateRequestWithCustomLimit(limitInput);
            var expectedResponse = CreateMockGetReportsResponse();
            
            _mockReportService
                .Setup(x => x.GetReportsAsync(It.IsAny<GetReportsRequest>(), It.IsAny<string>(), It.IsAny<ILambdaContext>()))
                .ReturnsAsync(expectedResponse);

            // Act
            var result = await _handler.HandleAsync(request, _context);

            // Assert
            Assert.Equal(200, result.StatusCode);
            
            // Verify service was called with correct limit
            _mockReportService.Verify(x => x.GetReportsAsync(
                It.Is<GetReportsRequest>(r => r.Limit == expectedLimit),
                It.IsAny<string>(),
                It.IsAny<ILambdaContext>()), Times.Once);
        }

        [Theory]
        [InlineData("QuestionUnclear", ReportReason.QuestionUnclear)]
        [InlineData("EvaluationIncorrect", ReportReason.EvaluationIncorrect)]
        [InlineData("InvalidReason", null)] // Should be null when parsing fails
        public async Task HandleAsync_ReasonParameterParsing_HandlesVariousInputs(string reasonInput, ReportReason? expectedReason)
        {
            // Arrange
            var request = CreateRequestWithCustomReason(reasonInput);
            var expectedResponse = CreateMockGetReportsResponse();
            
            _mockReportService
                .Setup(x => x.GetReportsAsync(It.IsAny<GetReportsRequest>(), It.IsAny<string>(), It.IsAny<ILambdaContext>()))
                .ReturnsAsync(expectedResponse);

            // Act
            var result = await _handler.HandleAsync(request, _context);

            // Assert
            Assert.Equal(200, result.StatusCode);
            
            // Verify service was called with correct reason
            _mockReportService.Verify(x => x.GetReportsAsync(
                It.Is<GetReportsRequest>(r => r.Reason == expectedReason),
                It.IsAny<string>(),
                It.IsAny<ILambdaContext>()), Times.Once);
        }

        [Theory]
        [InlineData("2024-01-01", true)]
        [InlineData("invalid-date", false)]
        public async Task HandleAsync_DateParameterParsing_HandlesVariousInputs(string dateInput, bool shouldParse)
        {
            // Arrange
            var request = CreateRequestWithCustomDate(dateInput);
            var expectedResponse = CreateMockGetReportsResponse();
            
            _mockReportService
                .Setup(x => x.GetReportsAsync(It.IsAny<GetReportsRequest>(), It.IsAny<string>(), It.IsAny<ILambdaContext>()))
                .ReturnsAsync(expectedResponse);

            // Act
            var result = await _handler.HandleAsync(request, _context);

            // Assert
            Assert.Equal(200, result.StatusCode);
            
            // Verify service was called with correct date parsing
            _mockReportService.Verify(x => x.GetReportsAsync(
                It.Is<GetReportsRequest>(r => 
                    shouldParse ? r.StartDate == DateTime.Parse("2024-01-01") : r.StartDate == null),
                It.IsAny<string>(),
                It.IsAny<ILambdaContext>()), Times.Once);
        }

        #region Helper Methods

        private APIGatewayHttpApiV2ProxyRequest CreateRequestWithFullParameters()
        {
            return new APIGatewayHttpApiV2ProxyRequest
            {
                QueryStringParameters = new Dictionary<string, string>
                {
                    ["userId"] = "user123",
                    ["status"] = "pending",
                    ["entityType"] = "atom",
                    ["limit"] = "50",
                    ["nextToken"] = "next-token-123",
                    ["reason"] = "QuestionUnclear",
                    ["startDate"] = "2024-01-01",
                    ["endDate"] = "2024-12-31"
                }
            };
        }

        private APIGatewayHttpApiV2ProxyRequest CreateRequestWithoutUserId()
        {
            return new APIGatewayHttpApiV2ProxyRequest
            {
                QueryStringParameters = new Dictionary<string, string>
                {
                    ["status"] = "pending",
                    ["entityType"] = "atom"
                }
            };
        }

        private APIGatewayHttpApiV2ProxyRequest CreateRequestWithMinimalParameters()
        {
            return new APIGatewayHttpApiV2ProxyRequest
            {
                QueryStringParameters = new Dictionary<string, string>
                {
                    ["userId"] = "user123"
                }
            };
        }

        private APIGatewayHttpApiV2ProxyRequest CreateRequestWithAllParameterTypes()
        {
            return new APIGatewayHttpApiV2ProxyRequest
            {
                QueryStringParameters = new Dictionary<string, string>
                {
                    ["userId"] = "user123",
                    ["status"] = "resolved",
                    ["entityType"] = "session",
                    ["limit"] = "25",
                    ["nextToken"] = "token-456",
                    ["reason"] = "EvaluationIncorrect",
                    ["startDate"] = "2024-06-01",
                    ["endDate"] = "2024-06-30"
                }
            };
        }

        private APIGatewayHttpApiV2ProxyRequest CreateRequestWithCustomLimit(string limit)
        {
            return new APIGatewayHttpApiV2ProxyRequest
            {
                QueryStringParameters = new Dictionary<string, string>
                {
                    ["userId"] = "user123",
                    ["limit"] = limit
                }
            };
        }

        private APIGatewayHttpApiV2ProxyRequest CreateRequestWithCustomReason(string reason)
        {
            return new APIGatewayHttpApiV2ProxyRequest
            {
                QueryStringParameters = new Dictionary<string, string>
                {
                    ["userId"] = "user123",
                    ["reason"] = reason
                }
            };
        }

        private APIGatewayHttpApiV2ProxyRequest CreateRequestWithCustomDate(string date)
        {
            return new APIGatewayHttpApiV2ProxyRequest
            {
                QueryStringParameters = new Dictionary<string, string>
                {
                    ["userId"] = "user123",
                    ["startDate"] = date
                }
            };
        }

        private GetReportsResponse CreateMockGetReportsResponse()
        {
            return new GetReportsResponse
            {
                Reports = new List<ReportResponse>
                {
                    new ReportResponse
                    {
                        ReportId = "report-1",
                        UserId = "user123",
                        Title = "Test Report",
                        Description = "Test Description",
                        Reason = ReportReason.QuestionUnclear,
                        ReasonDisplayName = "Question is unclear or ambiguous",
                        ReasonCategory = "Question Issue",
                        EntityType = "atom",
                        EntityId = "atom-1",
                        CreatedAt = DateTime.UtcNow,
                        Status = "pending",
                        Priority = "medium",
                        UpdatedAt = DateTime.UtcNow
                    }
                },
                TotalCount = 1,
                HasMore = false,
                NextToken = null,
                Summary = new ReportSummary
                {
                    Total = 1,
                    Pending = 1,
                    InReview = 0,
                    Resolved = 0,
                    Dismissed = 0
                }
            };
        }

        #endregion
    }
}

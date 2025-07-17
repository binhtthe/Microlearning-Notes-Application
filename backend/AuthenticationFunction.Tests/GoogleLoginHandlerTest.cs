using Amazon.DynamoDBv2;
using Amazon.DynamoDBv2.DataModel;
using Amazon.Lambda.APIGatewayEvents;
using AuthenticationFunction.Handlers;
using System;
using System.Collections.Generic;
using System.Text.Json;
using System.Threading.Tasks;
using Xunit;
using Xunit.Abstractions;

namespace AuthenticationFunction.Tests
{
    public class GoogleLoginHandlerMinimalTests : IDisposable
    {
        private readonly DynamoDBContext _dbContext;
        private readonly GoogleLoginHandler _googleLoginHandler;
        private readonly string _jwtSecret;
        private readonly ITestOutputHelper _output;

        public GoogleLoginHandlerMinimalTests(ITestOutputHelper output)
        {
            _output = output;
            _jwtSecret = "test-jwt-secret-key-for-unit-testing-minimum-32-characters-long";

            var config = new AmazonDynamoDBConfig
            {
                RegionEndpoint = Amazon.RegionEndpoint.APSoutheast1
            };

            var client = new AmazonDynamoDBClient(config);
            _dbContext = new DynamoDBContext(client);
            _googleLoginHandler = new GoogleLoginHandler(_dbContext, _jwtSecret);
        }

        [Fact]
        public async Task HandleAsync_MissingCredential_ReturnsBadRequest()
        {
            // ✅ CRITICAL - Most common frontend error
            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                Body = JsonSerializer.Serialize(new { wrongField = "value" })
            };

            var response = await _googleLoginHandler.HandleAsync(request, new Dictionary<string, string>());
            var (statusCode, body) = ExtractResponse(response);

            Assert.Equal(400, statusCode);
            var bodyJson = JsonSerializer.Deserialize<JsonElement>(body);
            Assert.Equal("Missing credential", bodyJson.GetProperty("message").GetString());
        }

        [Fact]
        public async Task HandleAsync_InvalidGoogleToken_ReturnsUnauthorized()
        {
            // ✅ CRITICAL - Security validation
            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                Body = JsonSerializer.Serialize(new { credential = "fake_invalid_token_12345" })
            };

            var response = await _googleLoginHandler.HandleAsync(request, new Dictionary<string, string>());
            var (statusCode, body) = ExtractResponse(response);

            Assert.Equal(401, statusCode);
            var bodyJson = JsonSerializer.Deserialize<JsonElement>(body);
            Assert.Equal("Invalid Google token", bodyJson.GetProperty("message").GetString());
        }

        [Fact]
        public async Task HandleAsync_EmptyCredential_ReturnsUnauthorized()
        {
            // ✅ HIGH - Common edge case
            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                Body = JsonSerializer.Serialize(new { credential = "" })
            };

            var response = await _googleLoginHandler.HandleAsync(request, new Dictionary<string, string>());
            var (statusCode, body) = ExtractResponse(response);

            Assert.Equal(401, statusCode);
            var bodyJson = JsonSerializer.Deserialize<JsonElement>(body);
            Assert.Equal("Invalid Google token", bodyJson.GetProperty("message").GetString());
        }

        [Fact]
        public async Task HandleAsync_NullCredential_ReturnsUnauthorized()
        {
            // ✅ HIGH - Null handling
            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                Body = JsonSerializer.Serialize(new { credential = (string)null })
            };

            var response = await _googleLoginHandler.HandleAsync(request, new Dictionary<string, string>());
            var (statusCode, body) = ExtractResponse(response);

            Assert.Equal(401, statusCode);
            var bodyJson = JsonSerializer.Deserialize<JsonElement>(body);
            Assert.Equal("Invalid Google token", bodyJson.GetProperty("message").GetString());
        }

        [Fact]
        public async Task HandleAsync_InvalidJsonBody_ThrowsException()
        {
            // ✅ HIGH - Error handling
            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                Body = "invalid json string"
            };

            var exception = await Assert.ThrowsAnyAsync<Exception>(async () =>
            {
                await _googleLoginHandler.HandleAsync(request, new Dictionary<string, string>());
            });

            Assert.True(exception is JsonException || exception.GetType().Name.Contains("Json"));
        }

        private (int statusCode, string body) ExtractResponse(object response)
        {
            var responseType = response.GetType();
            var statusCodeProperty = responseType.GetProperty("statusCode");
            var bodyProperty = responseType.GetProperty("body");

            var statusCode = (int)statusCodeProperty.GetValue(response);
            var body = (string)bodyProperty.GetValue(response);

            return (statusCode, body);
        }

        public void Dispose()
        {
            _dbContext?.Dispose();
        }
    }
}
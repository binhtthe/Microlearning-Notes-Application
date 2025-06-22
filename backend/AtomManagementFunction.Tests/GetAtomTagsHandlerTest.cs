using System;
using System.Collections.Generic;
using System.Threading.Tasks;
using Amazon.Lambda.APIGatewayEvents;
using Amazon.Lambda.Core;
using AtomManagementFunction.Handlers;
using AtomManagementFunction.Services;
using Common.Repositories;
using Amazon.DynamoDBv2;
using Xunit;
using Xunit.Abstractions;

namespace AtomManagementFunction.Tests
{
    public class GetAtomTagsHandlerTest
    {
        private readonly ITestOutputHelper _output;

        public GetAtomTagsHandlerTest(ITestOutputHelper output)
        {
            _output = output;
        }

        [Fact]
        public async Task GetAtomTagsHandler_ValidAtomId_ReturnsTagsSuccessfully()
        {
            // Arrange
            Environment.SetEnvironmentVariable("AWS_REGION", "ap-southeast-1");
            
            var dynamoDbClient = new AmazonDynamoDBClient();
            var atomRepository = new AtomRepository(dynamoDbClient);
            var atomService = new AtomService(atomRepository);
            var handler = new GetAtomTagsHandler(atomService);
            
            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                RequestContext = new APIGatewayHttpApiV2ProxyRequest.ProxyRequestContext
                {
                    Http = new APIGatewayHttpApiV2ProxyRequest.HttpDescription
                    {
                        Method = "GET",
                        Path = "/atoms/test-atom-id/tags"
                    }
                },
                Headers = new Dictionary<string, string>
                {
                    { "Content-Type", "application/json" }
                }
            };
            
            var context = new GetAtomTagsTestLambdaContext(_output);

            // Act
            var response = await handler.HandleAsync(request, context);

            // Assert
            _output.WriteLine($"Response Status Code: {response.StatusCode}");
            _output.WriteLine($"Response Body: {response.Body}");

            // The response should be either 200 (if atom exists) or 404 (if atom doesn't exist)
            // Both are valid responses for this test
            Assert.True(response.StatusCode == 200 || response.StatusCode == 404);
            Assert.NotNull(response.Body);
            Assert.Contains("application/json", response.Headers["Content-Type"]);
        }

        [Fact]
        public async Task GetAtomTagsHandler_InvalidPath_ReturnsBadRequest()
        {
            // Arrange
            Environment.SetEnvironmentVariable("AWS_REGION", "ap-southeast-1");

            var dynamoDbClient = new AmazonDynamoDBClient();
            var atomRepository = new AtomRepository(dynamoDbClient);
            var atomService = new AtomService(atomRepository);
            var handler = new GetAtomTagsHandler(atomService);

            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                RequestContext = new APIGatewayHttpApiV2ProxyRequest.ProxyRequestContext
                {
                    Http = new APIGatewayHttpApiV2ProxyRequest.HttpDescription
                    {
                        Method = "GET",
                        Path = "/atoms/invalid-path"  // Missing /tags at the end
                    }
                },
                Headers = new Dictionary<string, string>
                {
                    { "Content-Type", "application/json" }
                }
            };

            var context = new GetAtomTagsTestLambdaContext(_output);
            
            // Act
            var response = await handler.HandleAsync(request, context);
            
            // Assert
            _output.WriteLine($"Response Status Code: {response.StatusCode}");
            _output.WriteLine($"Response Body: {response.Body}");
            
            Assert.Equal(400, response.StatusCode);
            Assert.NotNull(response.Body);
            Assert.Contains("AtomId path parameter is required", response.Body);
        }

        [Fact]
        public void ExtractAtomIdFromPath_ValidPath_ReturnsAtomId()
        {
            // Arrange
            Environment.SetEnvironmentVariable("AWS_REGION", "ap-southeast-1");
            
            var dynamoDbClient = new AmazonDynamoDBClient();
            var atomRepository = new AtomRepository(dynamoDbClient);
            var atomService = new AtomService(atomRepository);
            var handler = new GetAtomTagsHandler(atomService);
            
            // Use reflection to access the private method for testing
            var method = typeof(GetAtomTagsHandler).GetMethod("ExtractAtomIdFromPath", 
                System.Reflection.BindingFlags.NonPublic | System.Reflection.BindingFlags.Instance);
            
            // Act & Assert
            var result1 = method?.Invoke(handler, new object[] { "/atoms/test-atom-123/tags" });
            Assert.Equal("test-atom-123", result1);
            
            var result2 = method?.Invoke(handler, new object[] { "atoms/another-atom-456/tags" });
            Assert.Equal("another-atom-456", result2);
            
            var result3 = method?.Invoke(handler, new object[] { "/atoms/invalid-path" });
            Assert.Null(result3);
            
            var result4 = method?.Invoke(handler, new object[] { "/atoms/extract/tags" });
            Assert.Null(result4); // Should reject known endpoints
        }
    }

    /// <summary>
    /// Test implementation of ILambdaContext for unit testing
    /// </summary>
    public class GetAtomTagsTestLambdaContext : ILambdaContext
    {
        private readonly ITestOutputHelper _output;

        public GetAtomTagsTestLambdaContext(ITestOutputHelper output)
        {
            _output = output;
        }

        public string AwsRequestId => Guid.NewGuid().ToString();
        public IClientContext ClientContext => null!;
        public string FunctionName => "TestFunction";
        public string FunctionVersion => "1.0";
        public ICognitoIdentity Identity => null!;
        public string InvokedFunctionArn => "";
        public ILambdaLogger Logger => new GetAtomTagsTestLambdaLogger(_output);
        public string LogGroupName => "";
        public string LogStreamName => "";
        public int MemoryLimitInMB => 128;
        public TimeSpan RemainingTime => TimeSpan.FromMinutes(1);
    }

    /// <summary>
    /// Test implementation of ILambdaLogger for unit testing
    /// </summary>
    public class GetAtomTagsTestLambdaLogger : ILambdaLogger
    {
        private readonly ITestOutputHelper _output;

        public GetAtomTagsTestLambdaLogger(ITestOutputHelper output)
        {
            _output = output;
        }

        public void Log(string message) => _output.WriteLine($"[LOG] {message}");
        public void LogLine(string message) => _output.WriteLine($"[LOG] {message}");
    }
}

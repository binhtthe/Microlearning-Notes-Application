using System;
using System.Collections.Generic;
using System.Threading.Tasks;
using Amazon.DynamoDBv2;
using Amazon.Lambda.APIGatewayEvents;
using Amazon.Lambda.Core;
using Amazon.Lambda.TestUtilities;
using Common.Helpers;
using Common.Requests;
using Common.Responses;
using Common.Repositories;
using NoteManagementFunction.Handlers;
using NoteManagementFunction.Services;
using Xunit;
using Xunit.Abstractions;
using Amazon.DynamoDBv2;
using Moq;

namespace NoteManagementFunction.Tests
{
    public class CreateNoteHandlerTests
    {
        private readonly ITestOutputHelper _output;

        public CreateNoteHandlerTests(ITestOutputHelper output)
        {
            _output = output;
            Environment.SetEnvironmentVariable("AWS_REGION", "ap-southeast-1");
        }

        [Fact]
        public async Task CreateNoteHandler_ValidRequest_ReturnsSuccess()
        {
            // Arrange
            var context = new TestLambdaContext();
            var dynamoDb = new AmazonDynamoDBClient();
            var noteRepository = new NoteRepository(dynamoDb);
            var luceneSearchService = new LuceneSearchService("/tmp/lucene-index", "micronotes-lucene-index", "lucene-index");
            var atomRepository = new AtomRepository(dynamoDb);
            var noteService = new NoteService(noteRepository, luceneSearchService, atomRepository);
            var textExtractionService = new TextExtractionService();
            var handler = new CreateNoteHandler(noteService, textExtractionService, context);

            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                RequestContext = new APIGatewayHttpApiV2ProxyRequest.ProxyRequestContext
                {
                    Http = new APIGatewayHttpApiV2ProxyRequest.HttpDescription
                    {
                        Method = "POST",
                        Path = "/notes"
                    }
                },
                Headers = new Dictionary<string, string>
                {
                    { "Content-Type", "application/json" }
                },
                Body = JsonHelper.Serialize(new CreateNoteRequest
                {
                    Title = "Test Note",
                    Content = "This is a test note content for auto-save functionality.",
                    Format = "plain",
                    Tags = new List<string> { "test", "auto-save" },
                    SourceType = "manual"
                })
            };

            // Act
            var response = await handler.HandleAsync(request);

            // Assert
            _output.WriteLine($"Response Status: {response.StatusCode}");
            _output.WriteLine($"Response Body: {response.Body}");

            Assert.Equal(201, response.StatusCode);

            var apiResponse = JsonHelper.Deserialize<ApiResponse<NoteResponse>>(response.Body);
            Assert.True(apiResponse.Success);
            Assert.NotNull(apiResponse.Data);
            Assert.Equal("Test Note", apiResponse.Data.Title);
            Assert.Equal("This is a test note content for auto-save functionality.", apiResponse.Data.Content);
            Assert.NotNull(apiResponse.Data.NoteId);
        }

        [Fact]
        public async Task CreateNoteHandler_MobileAutoSaveRequest_ReturnsSuccess()
        {
            // Arrange - Test the exact format sent by mobile auto-save
            var context = new TestLambdaContext();
            var dynamoDb = new AmazonDynamoDBClient();
            var noteRepository = new NoteRepository(dynamoDb);
            var luceneSearchService = new LuceneSearchService("/tmp/lucene-index", "micronotes-lucene-index", "lucene-index");
            var atomRepository = new AtomRepository(dynamoDb);
            var noteService = new NoteService(noteRepository, luceneSearchService, atomRepository);
            var textExtractionService = new TextExtractionService();
            var handler = new CreateNoteHandler(noteService, textExtractionService, context);

            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                RequestContext = new APIGatewayHttpApiV2ProxyRequest.ProxyRequestContext
                {
                    Http = new APIGatewayHttpApiV2ProxyRequest.HttpDescription
                    {
                        Method = "POST",
                        Path = "/notes"
                    }
                },
                Headers = new Dictionary<string, string>
                {
                    { "Content-Type", "application/json" }
                },
                Body = JsonHelper.Serialize(new CreateNoteRequest
                {
                    Title = "Auto-saved Note",
                    Content = "This note was automatically saved from the mobile app after 2 seconds of inactivity.",
                    Format = "plain",
                    Tags = new List<string>(),
                    SourceType = "manual"
                })
            };

            // Act
            var response = await handler.HandleAsync(request);

            // Assert
            _output.WriteLine($"Mobile Auto-Save Response Status: {response.StatusCode}");
            _output.WriteLine($"Mobile Auto-Save Response Body: {response.Body}");

            Assert.Equal(201, response.StatusCode);

            var apiResponse = JsonHelper.Deserialize<ApiResponse<NoteResponse>>(response.Body);
            Assert.True(apiResponse.Success);
            Assert.NotNull(apiResponse.Data);
            Assert.Equal("Auto-saved Note", apiResponse.Data.Title);
            Assert.Contains("automatically saved", apiResponse.Data.Content);
            Assert.NotNull(apiResponse.Data.NoteId);

            _output.WriteLine($"Created Note ID: {apiResponse.Data.NoteId}");
            _output.WriteLine($"Note Word Count: {apiResponse.Data.WordCount}");
            _output.WriteLine($"Note Quality Score: {apiResponse.Data.QualityScore}");
        }

        [Fact]
        public async Task CreateNoteHandler_EmptyBody_ReturnsBadRequest()
        {
            // Arrange
            var context = new TestLambdaContext();
            var dynamoDb = new AmazonDynamoDBClient();
            var noteRepository = new NoteRepository(dynamoDb);
            var luceneSearchService = new LuceneSearchService("/tmp/lucene-index", "micronotes-lucene-index", "lucene-index");
            var atomRepository = new AtomRepository(dynamoDb);
            var noteService = new NoteService(noteRepository, luceneSearchService, atomRepository);
            var textExtractionService = new TextExtractionService();
            var handler = new CreateNoteHandler(noteService, textExtractionService, context);

            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                RequestContext = new APIGatewayHttpApiV2ProxyRequest.ProxyRequestContext
                {
                    Http = new APIGatewayHttpApiV2ProxyRequest.HttpDescription
                    {
                        Method = "POST",
                        Path = "/notes"
                    }
                },
                Headers = new Dictionary<string, string>
                {
                    { "Content-Type", "application/json" }
                },
                Body = null
            };

            // Act
            var response = await handler.HandleAsync(request);

            // Assert
            _output.WriteLine($"Response Status: {response.StatusCode}");
            _output.WriteLine($"Response Body: {response.Body}");

            Assert.Equal(400, response.StatusCode);

            var apiResponse = JsonHelper.Deserialize<ApiResponse<object>>(response.Body);
            Assert.False(apiResponse.Success);
            Assert.Equal("Request body is required", apiResponse.Message);
        }

        [Fact]
        public async Task CreateNoteHandler_MissingTitleAndContent_ReturnsBadRequest()
        {
            // Arrange
            var context = new TestLambdaContext();
            var dynamoDb = new AmazonDynamoDBClient();
            var noteRepository = new NoteRepository(dynamoDb);
            var luceneSearchService = new LuceneSearchService("/tmp/lucene-index", "micronotes-lucene-index", "lucene-index");
            var atomRepository = new AtomRepository(dynamoDb);
            var noteService = new NoteService(noteRepository, luceneSearchService, atomRepository);
            var textExtractionService = new TextExtractionService();
            var handler = new CreateNoteHandler(noteService, textExtractionService, context);

            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                RequestContext = new APIGatewayHttpApiV2ProxyRequest.ProxyRequestContext
                {
                    Http = new APIGatewayHttpApiV2ProxyRequest.HttpDescription
                    {
                        Method = "POST",
                        Path = "/notes"
                    }
                },
                Headers = new Dictionary<string, string>
                {
                    { "Content-Type", "application/json" }
                },
                Body = JsonHelper.Serialize(new CreateNoteRequest
                {
                    Title = "",
                    Content = "",
                    Format = "plain"
                })
            };

            // Act
            var response = await handler.HandleAsync(request);

            // Assert
            _output.WriteLine($"Response Status: {response.StatusCode}");
            _output.WriteLine($"Response Body: {response.Body}");

            Assert.Equal(400, response.StatusCode);

            var apiResponse = JsonHelper.Deserialize<ApiResponse<object>>(response.Body);
            Assert.False(apiResponse.Success);
            Assert.Equal("Title and Content are required", apiResponse.Message);
        }
    }
}
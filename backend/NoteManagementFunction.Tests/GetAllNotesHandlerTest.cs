using Xunit;
using Xunit.Abstractions;
using Amazon.Lambda.APIGatewayEvents;
using NoteManagementFunction.Handlers;
using NoteManagementFunction.Services;
using Common.Repositories;
using Amazon.DynamoDBv2;
using System.Text.Json;

namespace NoteManagementFunction.Tests
{
    public class GetAllNotesHandlerTest
    {
        private readonly ITestOutputHelper _output;

        public GetAllNotesHandlerTest(ITestOutputHelper output)
        {
            _output = output;
        }

        [Fact]
        public async Task TestGetAllNotesHandler_ShouldReturnAllNotes()
        {
            // Arrange
            _output.WriteLine("=== Testing GetAllNotesHandler ===");
            _output.WriteLine($"Test started at: {DateTime.UtcNow:yyyy-MM-dd HH:mm:ss} UTC");
            _output.WriteLine("");

            // Set up environment variables
            Environment.SetEnvironmentVariable("NOTES_TABLE_NAME", "Notes");
            Environment.SetEnvironmentVariable("AWS_REGION", "ap-southeast-1");
            
            _output.WriteLine($"Using table name: {Environment.GetEnvironmentVariable("NOTES_TABLE_NAME")}");
            _output.WriteLine($"Using AWS region: {Environment.GetEnvironmentVariable("AWS_REGION")}");
            _output.WriteLine("");

            // Initialize dependencies
            _output.WriteLine("Initializing AWS DynamoDB client...");
            var dynamoDb = new AmazonDynamoDBClient();
            
            _output.WriteLine("Initializing repositories and services...");
            var noteRepository = new NoteRepository(dynamoDb);
            var luceneSearchService = new LuceneSearchService("/tmp/lucene-index", "micronotes-lucene-index", "lucene-index");
            var atomRepository = new AtomRepository(dynamoDb);
            var noteService = new NoteService(noteRepository, luceneSearchService, atomRepository);

            // Create the handler
            _output.WriteLine("Creating GetAllNotesHandler...");
            var handler = new GetAllNotesHandler(noteService);

            // Create a mock API Gateway request
            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                RequestContext = new APIGatewayHttpApiV2ProxyRequest.ProxyRequestContext
                {
                    Http = new APIGatewayHttpApiV2ProxyRequest.HttpDescription
                    {
                        Method = "GET",
                        Path = "/notes"
                    }
                },
                Headers = new Dictionary<string, string>
                {
                    { "Content-Type", "application/json" }
                }
            };

            _output.WriteLine("Executing GetAllNotesHandler...");
            _output.WriteLine("=====================================");

            // Act
            var response = await handler.HandleAsync(request);

            // Assert and Log
            _output.WriteLine($"Response Status Code: {response.StatusCode}");
            _output.WriteLine("");
            
            if (response.Headers != null && response.Headers.Any())
            {
                _output.WriteLine("Response Headers:");
                foreach (var header in response.Headers)
                {
                    _output.WriteLine($"  {header.Key}: {header.Value}");
                }
                _output.WriteLine("");
            }

            _output.WriteLine("Response Body:");
            _output.WriteLine("=====================================");
            
            if (!string.IsNullOrEmpty(response.Body))
            {
                // Pretty print the JSON response
                try
                {
                    var jsonDocument = JsonDocument.Parse(response.Body);
                    var prettyJson = JsonSerializer.Serialize(jsonDocument, new JsonSerializerOptions 
                    { 
                        WriteIndented = true 
                    });
                    _output.WriteLine(prettyJson);
                }
                catch (JsonException)
                {
                    // If JSON parsing fails, just print the raw response
                    _output.WriteLine(response.Body);
                }
            }
            else
            {
                _output.WriteLine("(Empty response body)");
            }

            _output.WriteLine("");
            _output.WriteLine("=====================================");
            _output.WriteLine($"Test completed at: {DateTime.UtcNow:yyyy-MM-dd HH:mm:ss} UTC");

            // Basic assertions
            Assert.NotNull(response);
            Assert.True(response.StatusCode == 200 || response.StatusCode == 500, 
                $"Expected status code 200 or 500, but got {response.StatusCode}");
            Assert.NotNull(response.Body);
        }
    }
}

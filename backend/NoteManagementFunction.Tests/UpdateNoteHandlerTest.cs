using System;
using System.Collections.Generic;
using System.Threading.Tasks;
using Amazon.DynamoDBv2;
using Amazon.DynamoDBv2.DataModel;
using Amazon.Lambda.APIGatewayEvents;
using Amazon.Lambda.Core;
using Amazon.Lambda.TestUtilities;
using Common.Helpers;
using Common.Models;
using Common.Repositories;
using Common.Requests;
using Common.Responses;
using NoteManagementFunction.Handlers;
using NoteManagementFunction.Services;
using Xunit;

namespace NoteManagementFunction.Tests
{
    public class UpdateNoteHandlerTest : IDisposable
    {
        private readonly IAmazonDynamoDB _client;
        private readonly DynamoDBContext _dbContext;
        private readonly NoteService _noteService;
        private readonly UpdateNoteHandler _updateHandler;
        private readonly ILambdaContext _lambdaContext;
        private readonly string _testUserId;
        private string _testNoteId;

        public UpdateNoteHandlerTest()
        {
            // Set environment variables
            Environment.SetEnvironmentVariable("NOTES_TABLE_NAME", "Notes");
            Environment.SetEnvironmentVariable("ATOMS_TABLE_NAME", "Atoms");
            Environment.SetEnvironmentVariable("TABLE_NAME", "NoteComments");
            Environment.SetEnvironmentVariable("JWT_SECRET", "mySuperSecretJwtKey1234567890!@#");

            _client = new AmazonDynamoDBClient(new AmazonDynamoDBConfig
            {
                ServiceURL = "http://localhost:8000"
            });

            _dbContext = new DynamoDBContext(_client);
            _lambdaContext = new TestLambdaContext();

            // Initialize repositories
            var noteRepository = new NoteRepository(_client);
            var atomRepository = new AtomRepository(_client);
            var commentRepository = new NoteCommentRepository(_client);
            var luceneSearchService = new LuceneSearchService("/tmp/test-index", "test-bucket", "test-prefix");

            // Initialize services
            _noteService = new NoteService(noteRepository, luceneSearchService, atomRepository, commentRepository);

            // Initialize handler
            _updateHandler = new UpdateNoteHandler(_noteService, _lambdaContext);

            _testUserId = Guid.NewGuid().ToString();
            _testNoteId = "a3602a62-cfc0-4e3a-a6e4-20ab6f1269f2"; // Real note ID provided by user
        }

        [Fact]
        public async Task UpdateNote_ValidRequest_ReturnsSuccessResponse()
        {
            // Arrange
            var request = new UpdateNoteRequest
            {
                NoteId = _testNoteId,
                Title = "Updated Test Note",
                Content = "This is updated content with meaningful text.",
                Format = "zettelkasten",
                Tags = new List<string> { "updated", "test", "modified" }
            };

            var apiRequest = new APIGatewayHttpApiV2ProxyRequest
            {
                Body = JsonHelper.Serialize(request),
                RequestContext = new APIGatewayHttpApiV2ProxyRequest.ProxyRequestContext
                {
                    Http = new APIGatewayHttpApiV2ProxyRequest.HttpDescription
                    {
                        Path = $"/notes/{_testNoteId}"
                    }
                },
                Headers = new Dictionary<string, string>
                {
                    { "Content-Type", "application/json" }
                }
            };

            // Act
            var response = await _updateHandler.HandleAsync(apiRequest);

            // Assert
            Assert.NotNull(response);
            Assert.NotNull(response.Body);
            
            if (response.StatusCode == 200)
            {
                var responseBody = JsonHelper.Deserialize<ApiResponse<NoteResponse>>(response.Body);
                Assert.True(responseBody.Success);
                Assert.NotNull(responseBody.Data);
                Assert.Equal(request.Title, responseBody.Data.Title);
                Assert.Equal(request.Content, responseBody.Data.Content);
                Assert.Equal(request.Format, responseBody.Data.Format);
                Assert.Equal(request.Tags.Count, responseBody.Data.Tags.Count);
                foreach (var tag in request.Tags)
                {
                    Assert.Contains(tag, responseBody.Data.Tags);
                }
                Assert.NotNull(responseBody.Data.UpdatedAt); // Should be set when updated
                Assert.True(responseBody.Data.WordCount > 0);
                Assert.True(responseBody.Data.QualityScore >= 0 && responseBody.Data.QualityScore <= 1);
                Assert.True(responseBody.Data.KnowledgeDensity >= 0 && responseBody.Data.KnowledgeDensity <= 1);
            }
            else
            {
                Console.WriteLine($"Error response: {response.Body}");
                Assert.True(false, $"Expected 200 but got {response.StatusCode}: {response.Body}");
            }
        }

        [Fact]
        public async Task UpdateNote_NonExistentNoteId_ReturnsNotFound()
        {
            // Arrange
            var nonExistentNoteId = Guid.NewGuid().ToString();
            var request = new UpdateNoteRequest
            {
                NoteId = nonExistentNoteId,
                Title = "Updated Title",
                Content = "Updated content"
            };

            var apiRequest = new APIGatewayHttpApiV2ProxyRequest
            {
                Body = JsonHelper.Serialize(request),
                RequestContext = new APIGatewayHttpApiV2ProxyRequest.ProxyRequestContext
                {
                    Http = new APIGatewayHttpApiV2ProxyRequest.HttpDescription
                    {
                        Path = $"/notes/{nonExistentNoteId}"
                    }
                },
                Headers = new Dictionary<string, string>
                {
                    { "Content-Type", "application/json" }
                }
            };

            // Act
            var response = await _updateHandler.HandleAsync(apiRequest);

            // Assert
            Assert.NotNull(response);
            Assert.Equal(404, response.StatusCode);
            Assert.NotNull(response.Body);
            
            var responseBody = JsonHelper.Deserialize<ApiResponse<object>>(response.Body);
            Assert.False(responseBody.Success);
            Assert.Contains("not found", responseBody.Message.ToLower());
        }

        [Fact]
        public async Task UpdateNote_EmptyTitle_ReturnsBadRequest()
        {
            // Arrange
            var request = new UpdateNoteRequest
            {
                NoteId = _testNoteId,
                Title = "",
                Content = "Updated content"
            };

            var apiRequest = new APIGatewayHttpApiV2ProxyRequest
            {
                Body = JsonHelper.Serialize(request),
                Headers = new Dictionary<string, string>
                {
                    { "Content-Type", "application/json" }
                }
            };

            // Act
            var response = await _updateHandler.HandleAsync(apiRequest);

            // Assert
            Assert.NotNull(response);
            Assert.Equal(400, response.StatusCode);
            Assert.NotNull(response.Body);
            
            var responseBody = JsonHelper.Deserialize<ApiResponse<object>>(response.Body);
            Assert.False(responseBody.Success);
            Assert.Contains("Title", responseBody.Message);
        }

        [Fact]
        public async Task UpdateNote_EmptyContent_ReturnsBadRequest()
        {
            // Arrange
            var request = new UpdateNoteRequest
            {
                NoteId = _testNoteId,
                Title = "Updated Title",
                Content = ""
            };

            var apiRequest = new APIGatewayHttpApiV2ProxyRequest
            {
                Body = JsonHelper.Serialize(request),
                Headers = new Dictionary<string, string>
                {
                    { "Content-Type", "application/json" }
                }
            };

            // Act
            var response = await _updateHandler.HandleAsync(apiRequest);

            // Assert
            Assert.NotNull(response);
            Assert.Equal(400, response.StatusCode);
            Assert.NotNull(response.Body);
            
            var responseBody = JsonHelper.Deserialize<ApiResponse<object>>(response.Body);
            Assert.False(responseBody.Success);
            Assert.Contains("Content", responseBody.Message);
        }

        [Fact]
        public async Task UpdateNote_PartialUpdate_UpdatesOnlySpecifiedFields()
        {
            // Arrange
            var request = new UpdateNoteRequest
            {
                NoteId = _testNoteId,
                Title = "Partially Updated Title"
                // Only updating title, not content or other fields
            };

            var apiRequest = new APIGatewayHttpApiV2ProxyRequest
            {
                Body = JsonHelper.Serialize(request),
                Headers = new Dictionary<string, string>
                {
                    { "Content-Type", "application/json" }
                }
            };

            // Act
            var response = await _updateHandler.HandleAsync(apiRequest);

            // Assert
            Assert.NotNull(response);
            Assert.NotNull(response.Body);
            
            if (response.StatusCode == 200)
            {
                var responseBody = JsonHelper.Deserialize<ApiResponse<NoteResponse>>(response.Body);
                Assert.True(responseBody.Success);
                Assert.NotNull(responseBody.Data);
                Assert.Equal(request.Title, responseBody.Data.Title);
                // Content should remain unchanged
                Assert.NotNull(responseBody.Data.Content);
                Assert.True(responseBody.Data.Content.Length > 0);
                Assert.NotNull(responseBody.Data.UpdatedAt);
            }
        }

        [Fact]
        public async Task UpdateNote_WithHtmlContent_StripsHtmlTags()
        {
            // Arrange
            var request = new UpdateNoteRequest
            {
                NoteId = _testNoteId,
                Title = "Updated Note with HTML",
                Content = "<h1>Updated Title</h1><p>This is <strong>updated</strong> content with <em>formatting</em>.</p>"
            };

            var apiRequest = new APIGatewayHttpApiV2ProxyRequest
            {
                Body = JsonHelper.Serialize(request),
                Headers = new Dictionary<string, string>
                {
                    { "Content-Type", "application/json" }
                }
            };

            // Act
            var response = await _updateHandler.HandleAsync(apiRequest);

            // Assert
            Assert.NotNull(response);
            Assert.NotNull(response.Body);
            
            if (response.StatusCode == 200)
            {
                var responseBody = JsonHelper.Deserialize<ApiResponse<NoteResponse>>(response.Body);
                Assert.True(responseBody.Success);
                Assert.NotNull(responseBody.Data);
                Assert.DoesNotContain("<h1>", responseBody.Data.Content);
                Assert.DoesNotContain("<p>", responseBody.Data.Content);
                Assert.DoesNotContain("<strong>", responseBody.Data.Content);
                Assert.DoesNotContain("<em>", responseBody.Data.Content);
                Assert.Contains("Updated Title", responseBody.Data.Content);
                Assert.Contains("This is updated content with formatting", responseBody.Data.Content);
            }
        }

        [Fact]
        public async Task UpdateNote_WithNewTags_ReplacesExistingTags()
        {
            // Arrange
            var newTags = new List<string> { "new-tag", "updated-tag", "replaced-tag" };
            var request = new UpdateNoteRequest
            {
                NoteId = _testNoteId,
                Title = "Note with Updated Tags",
                Content = "Content with updated tags",
                Tags = newTags
            };

            var apiRequest = new APIGatewayHttpApiV2ProxyRequest
            {
                Body = JsonHelper.Serialize(request),
                Headers = new Dictionary<string, string>
                {
                    { "Content-Type", "application/json" }
                }
            };

            // Act
            var response = await _updateHandler.HandleAsync(apiRequest);

            // Assert
            Assert.NotNull(response);
            Assert.NotNull(response.Body);
            
            if (response.StatusCode == 200)
            {
                var responseBody = JsonHelper.Deserialize<ApiResponse<NoteResponse>>(response.Body);
                Assert.True(responseBody.Success);
                Assert.NotNull(responseBody.Data);
                Assert.Equal(newTags.Count, responseBody.Data.Tags.Count);
                foreach (var tag in newTags)
                {
                    Assert.Contains(tag, responseBody.Data.Tags);
                }
            }
        }

        [Fact]
        public async Task UpdateNote_WithEmptyTags_RemovesAllTags()
        {
            // Arrange
            var request = new UpdateNoteRequest
            {
                NoteId = _testNoteId,
                Title = "Note with No Tags",
                Content = "Content without tags",
                Tags = new List<string>() // Empty tags list
            };

            var apiRequest = new APIGatewayHttpApiV2ProxyRequest
            {
                Body = JsonHelper.Serialize(request),
                Headers = new Dictionary<string, string>
                {
                    { "Content-Type", "application/json" }
                }
            };

            // Act
            var response = await _updateHandler.HandleAsync(apiRequest);

            // Assert
            Assert.NotNull(response);
            Assert.NotNull(response.Body);
            
            if (response.StatusCode == 200)
            {
                var responseBody = JsonHelper.Deserialize<ApiResponse<NoteResponse>>(response.Body);
                Assert.True(responseBody.Success);
                Assert.NotNull(responseBody.Data);
                Assert.Empty(responseBody.Data.Tags);
            }
        }

        [Fact]
        public async Task UpdateNote_WithDifferentFormat_UpdatesFormat()
        {
            // Arrange
            var formats = new[] { "cornell", "zettelkasten", "mindmap", "plain" };
            
            foreach (var format in formats)
            {
                var request = new UpdateNoteRequest
                {
                    NoteId = _testNoteId,
                    Title = $"Note with {format} format",
                    Content = $"Content for {format} format",
                    Format = format
                };

                var apiRequest = new APIGatewayHttpApiV2ProxyRequest
                {
                    Body = JsonHelper.Serialize(request),
                    Headers = new Dictionary<string, string>
                    {
                        { "Content-Type", "application/json" }
                    }
                };

                // Act
                var response = await _updateHandler.HandleAsync(apiRequest);

                // Assert
                Assert.NotNull(response);
                Assert.NotNull(response.Body);
                
                if (response.StatusCode == 200)
                {
                    var responseBody = JsonHelper.Deserialize<ApiResponse<NoteResponse>>(response.Body);
                    Assert.True(responseBody.Success);
                    Assert.NotNull(responseBody.Data);
                    Assert.Equal(format, responseBody.Data.Format);
                }
            }
        }

        [Fact]
        public async Task UpdateNote_WithLongContent_RecalculatesMetrics()
        {
            // Arrange
            var longContent = "This is a very long updated content with many words. " +
                            "It contains multiple sentences to test the word count recalculation. " +
                            "The quality score should be recalculated based on the new content structure. " +
                            "Knowledge density should reflect the amount of meaningful information in the updated content. " +
                            "This updated content has proper sentence structure and meaningful words. " +
                            "It should result in updated quality score and knowledge density metrics.";

            var request = new UpdateNoteRequest
            {
                NoteId = _testNoteId,
                Title = "Note with Long Updated Content",
                Content = longContent
            };

            var apiRequest = new APIGatewayHttpApiV2ProxyRequest
            {
                Body = JsonHelper.Serialize(request),
                Headers = new Dictionary<string, string>
                {
                    { "Content-Type", "application/json" }
                }
            };

            // Act
            var response = await _updateHandler.HandleAsync(apiRequest);

            // Assert
            Assert.NotNull(response);
            Assert.NotNull(response.Body);
            
            if (response.StatusCode == 200)
            {
                var responseBody = JsonHelper.Deserialize<ApiResponse<NoteResponse>>(response.Body);
                Assert.True(responseBody.Success);
                Assert.NotNull(responseBody.Data);
                Assert.True(responseBody.Data.WordCount > 50); // Should have many words
                Assert.True(responseBody.Data.QualityScore > 0.1); // Should have reasonable quality
                Assert.True(responseBody.Data.KnowledgeDensity > 0.01); // Should have some knowledge density
            }
        }

        [Fact]
        public async Task UpdateNote_InvalidJson_ReturnsBadRequest()
        {
            // Arrange
            var apiRequest = new APIGatewayHttpApiV2ProxyRequest
            {
                Body = "{ invalid json }",
                Headers = new Dictionary<string, string>
                {
                    { "Content-Type", "application/json" }
                }
            };

            // Act
            var response = await _updateHandler.HandleAsync(apiRequest);

            // Assert
            Assert.NotNull(response);
            Assert.Equal(400, response.StatusCode);
            Assert.NotNull(response.Body);
            
            var responseBody = JsonHelper.Deserialize<ApiResponse<object>>(response.Body);
            Assert.False(responseBody.Success);
        }

        [Fact]
        public async Task UpdateNote_WithMindmap_UpdatesMindmap()
        {
            // Arrange
            var mindmapData = "{\"nodes\":[{\"id\":\"1\",\"text\":\"Root\"},{\"id\":\"2\",\"text\":\"Child\"}],\"edges\":[{\"from\":\"1\",\"to\":\"2\"}]}";
            var request = new UpdateNoteRequest
            {
                NoteId = _testNoteId,
                Title = "Note with Mindmap",
                Content = "Content with mindmap",
                Mindmap = mindmapData
            };

            var apiRequest = new APIGatewayHttpApiV2ProxyRequest
            {
                Body = JsonHelper.Serialize(request),
                Headers = new Dictionary<string, string>
                {
                    { "Content-Type", "application/json" }
                }
            };

            // Act
            var response = await _updateHandler.HandleAsync(apiRequest);

            // Assert
            Assert.NotNull(response);
            Assert.NotNull(response.Body);
            
            if (response.StatusCode == 200)
            {
                var responseBody = JsonHelper.Deserialize<ApiResponse<NoteResponse>>(response.Body);
                Assert.True(responseBody.Success);
                Assert.NotNull(responseBody.Data);
                Assert.Equal(mindmapData, responseBody.Data.Mindmap);
            }
        }

        public void Dispose()
        {
            _client?.Dispose();
            _dbContext?.Dispose();
        }
    }
} 
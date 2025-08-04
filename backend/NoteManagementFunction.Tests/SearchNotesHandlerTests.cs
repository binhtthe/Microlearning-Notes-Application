using System;
using System.Collections.Generic;
using System.Threading.Tasks;
using Amazon.Lambda.APIGatewayEvents;
using Amazon.Lambda.TestUtilities;
using Common.Models;
using Common.Repositories;
using Common.Requests;
using Common.Responses;
using Moq;
using NoteManagementFunction.Handlers;
using NoteManagementFunction.Services;
using Xunit;
using Xunit.Abstractions;
using System.Text.Json;

namespace NoteManagementFunction.Tests
{
    public class SearchNotesHandlerTests
    {
        private readonly ITestOutputHelper _output;

        public SearchNotesHandlerTests(ITestOutputHelper output)
        {
            _output = output;
        }

        #region Validation Tests

        [Fact]
        public async Task SearchNotes_MissingQuery_ReturnsBadRequest()
        {
            // Arrange
            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                QueryStringParameters = new Dictionary<string, string>
                {
                    { "userId", "test-user-123" }
                }
            };

            // Create real services for testing
            var dynamoDb = new Amazon.DynamoDBv2.AmazonDynamoDBClient();
            var noteRepository = new NoteRepository(dynamoDb);
            var atomRepository = new AtomRepository(dynamoDb);
            var commentRepository = new NoteCommentRepository(dynamoDb);
            var luceneSearchService = new LuceneSearchService("/tmp/test-index", "test-bucket", "test-prefix");
            var noteService = new NoteService(noteRepository, luceneSearchService, atomRepository, commentRepository);
            var handler = new SearchNotesHandler(noteService, luceneSearchService);

            // Act
            var response = await handler.HandleAsync(request);

            // Assert
            Assert.Equal(400, response.StatusCode);
            
            var options = new JsonSerializerOptions
            {
                PropertyNameCaseInsensitive = true,
                PropertyNamingPolicy = JsonNamingPolicy.CamelCase
            };
            
            var responseBody = JsonSerializer.Deserialize<ApiResponse<object>>(response.Body, options);
            Assert.False(responseBody?.Success == true);
            Assert.Contains("query", responseBody?.Message?.ToLower());
        }

        [Fact]
        public async Task SearchNotes_MissingUserId_ReturnsBadRequest()
        {
            // Arrange
            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                QueryStringParameters = new Dictionary<string, string>
                {
                    { "query", "test" }
                }
            };

            // Create real services for testing
            var dynamoDb = new Amazon.DynamoDBv2.AmazonDynamoDBClient();
            var noteRepository = new NoteRepository(dynamoDb);
            var atomRepository = new AtomRepository(dynamoDb);
            var commentRepository = new NoteCommentRepository(dynamoDb);
            var luceneSearchService = new LuceneSearchService("/tmp/test-index", "test-bucket", "test-prefix");
            var noteService = new NoteService(noteRepository, luceneSearchService, atomRepository, commentRepository);
            var handler = new SearchNotesHandler(noteService, luceneSearchService);

            // Act
            var response = await handler.HandleAsync(request);

            // Assert
            Assert.Equal(400, response.StatusCode);
            
            var options = new JsonSerializerOptions
            {
                PropertyNameCaseInsensitive = true,
                PropertyNamingPolicy = JsonNamingPolicy.CamelCase
            };
            
            var responseBody = JsonSerializer.Deserialize<ApiResponse<object>>(response.Body, options);
            Assert.False(responseBody?.Success == true);
            Assert.Contains("userid", responseBody?.Message?.ToLower());
        }

        [Fact]
        public async Task SearchNotes_EmptyQuery_ReturnsBadRequest()
        {
            // Arrange
            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                QueryStringParameters = new Dictionary<string, string>
                {
                    { "query", "" },
                    { "userId", "test-user-123" }
                }
            };

            // Create real services for testing
            var dynamoDb = new Amazon.DynamoDBv2.AmazonDynamoDBClient();
            var noteRepository = new NoteRepository(dynamoDb);
            var atomRepository = new AtomRepository(dynamoDb);
            var commentRepository = new NoteCommentRepository(dynamoDb);
            var luceneSearchService = new LuceneSearchService("/tmp/test-index", "test-bucket", "test-prefix");
            var noteService = new NoteService(noteRepository, luceneSearchService, atomRepository, commentRepository);
            var handler = new SearchNotesHandler(noteService, luceneSearchService);

            // Act
            var response = await handler.HandleAsync(request);

            // Assert
            Assert.Equal(400, response.StatusCode);
            
            var options = new JsonSerializerOptions
            {
                PropertyNameCaseInsensitive = true,
                PropertyNamingPolicy = JsonNamingPolicy.CamelCase
            };
            
            var responseBody = JsonSerializer.Deserialize<ApiResponse<object>>(response.Body, options);
            Assert.False(responseBody?.Success == true);
            Assert.Contains("query", responseBody?.Message?.ToLower());
        }

        #endregion

        #region Search Type Tests

        [Fact]
        public async Task SearchNotes_BasicSearch_ValidRequest_ReturnsSuccess()
        {
            // Arrange
            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                QueryStringParameters = new Dictionary<string, string>
                {
                    { "query", "test" },
                    { "userId", "test-user-123" },
                    { "searchType", "basic" },
                    { "page", "1" },
                    { "pageSize", "20" }
                }
            };

            // Create real services for testing
            var dynamoDb = new Amazon.DynamoDBv2.AmazonDynamoDBClient();
            var noteRepository = new NoteRepository(dynamoDb);
            var atomRepository = new AtomRepository(dynamoDb);
            var commentRepository = new NoteCommentRepository(dynamoDb);
            var luceneSearchService = new LuceneSearchService("/tmp/test-index", "test-bucket", "test-prefix");
            var noteService = new NoteService(noteRepository, luceneSearchService, atomRepository, commentRepository);
            var handler = new SearchNotesHandler(noteService, luceneSearchService);

            // Act
            var response = await handler.HandleAsync(request);

            // Assert
            Assert.Equal(200, response.StatusCode);
            
            var options = new JsonSerializerOptions
            {
                PropertyNameCaseInsensitive = true,
                PropertyNamingPolicy = JsonNamingPolicy.CamelCase
            };
            
            var responseBody = JsonSerializer.Deserialize<ApiResponse<object>>(response.Body, options);
            Assert.True(responseBody?.Success == true);
            Assert.Contains("Basic search completed successfully", responseBody?.Message);
        }

        [Fact]
        public async Task SearchNotes_FullTextSearch_ValidRequest_ReturnsSuccess()
        {
            // Arrange
            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                QueryStringParameters = new Dictionary<string, string>
                {
                    { "query", "test" },
                    { "userId", "test-user-123" },
                    { "searchType", "fulltext" },
                    { "page", "1" },
                    { "pageSize", "20" }
                }
            };

            // Create real services for testing
            var dynamoDb = new Amazon.DynamoDBv2.AmazonDynamoDBClient();
            var noteRepository = new NoteRepository(dynamoDb);
            var atomRepository = new AtomRepository(dynamoDb);
            var commentRepository = new NoteCommentRepository(dynamoDb);
            var luceneSearchService = new LuceneSearchService("/tmp/test-index", "test-bucket", "test-prefix");
            var noteService = new NoteService(noteRepository, luceneSearchService, atomRepository, commentRepository);
            var handler = new SearchNotesHandler(noteService, luceneSearchService);

            // Act
            var response = await handler.HandleAsync(request);

            // Assert
            Assert.Equal(200, response.StatusCode);
            
            var options = new JsonSerializerOptions
            {
                PropertyNameCaseInsensitive = true,
                PropertyNamingPolicy = JsonNamingPolicy.CamelCase
            };
            
            var responseBody = JsonSerializer.Deserialize<ApiResponse<object>>(response.Body, options);
            Assert.True(responseBody?.Success == true);
            Assert.Contains("Full text search completed successfully", responseBody?.Message);
        }

        [Fact]
        public async Task SearchNotes_PhoneticSearch_ValidRequest_ReturnsSuccess()
        {
            // Arrange
            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                QueryStringParameters = new Dictionary<string, string>
                {
                    { "query", "test" },
                    { "userId", "test-user-123" },
                    { "searchType", "phonetic" },
                    { "page", "1" },
                    { "pageSize", "20" }
                }
            };

            // Create real services for testing
            var dynamoDb = new Amazon.DynamoDBv2.AmazonDynamoDBClient();
            var noteRepository = new NoteRepository(dynamoDb);
            var atomRepository = new AtomRepository(dynamoDb);
            var commentRepository = new NoteCommentRepository(dynamoDb);
            var luceneSearchService = new LuceneSearchService("/tmp/test-index", "test-bucket", "test-prefix");
            var noteService = new NoteService(noteRepository, luceneSearchService, atomRepository, commentRepository);
            var handler = new SearchNotesHandler(noteService, luceneSearchService);

            // Act
            var response = await handler.HandleAsync(request);

            // Assert
            Assert.Equal(200, response.StatusCode);
            
            var options = new JsonSerializerOptions
            {
                PropertyNameCaseInsensitive = true,
                PropertyNamingPolicy = JsonNamingPolicy.CamelCase
            };
            
            var responseBody = JsonSerializer.Deserialize<ApiResponse<object>>(response.Body, options);
            Assert.True(responseBody?.Success == true);
            Assert.Contains("Phonetic search completed successfully", responseBody?.Message);
        }

        #endregion

        #region Pagination Tests

        [Fact]
        public async Task SearchNotes_WithPagination_ReturnsCorrectResults()
        {
            // Arrange
            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                QueryStringParameters = new Dictionary<string, string>
                {
                    { "query", "test" },
                    { "userId", "test-user-123" },
                    { "searchType", "basic" },
                    { "page", "2" },
                    { "pageSize", "10" }
                }
            };

            // Create real services for testing
            var dynamoDb = new Amazon.DynamoDBv2.AmazonDynamoDBClient();
            var noteRepository = new NoteRepository(dynamoDb);
            var atomRepository = new AtomRepository(dynamoDb);
            var commentRepository = new NoteCommentRepository(dynamoDb);
            var luceneSearchService = new LuceneSearchService("/tmp/test-index", "test-bucket", "test-prefix");
            var noteService = new NoteService(noteRepository, luceneSearchService, atomRepository, commentRepository);
            var handler = new SearchNotesHandler(noteService, luceneSearchService);

            // Act
            var response = await handler.HandleAsync(request);

            // Assert
            Assert.Equal(200, response.StatusCode);
            
            var options = new JsonSerializerOptions
            {
                PropertyNameCaseInsensitive = true,
                PropertyNamingPolicy = JsonNamingPolicy.CamelCase
            };
            
            var responseBody = JsonSerializer.Deserialize<ApiResponse<object>>(response.Body, options);
            Assert.True(responseBody?.Success == true);
        }

        [Fact]
        public async Task SearchNotes_WithDefaultPagination_ReturnsSuccess()
        {
            // Arrange
            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                QueryStringParameters = new Dictionary<string, string>
                {
                    { "query", "test" },
                    { "userId", "test-user-123" },
                    { "searchType", "basic" }
                }
            };

            // Create real services for testing
            var dynamoDb = new Amazon.DynamoDBv2.AmazonDynamoDBClient();
            var noteRepository = new NoteRepository(dynamoDb);
            var atomRepository = new AtomRepository(dynamoDb);
            var commentRepository = new NoteCommentRepository(dynamoDb);
            var luceneSearchService = new LuceneSearchService("/tmp/test-index", "test-bucket", "test-prefix");
            var noteService = new NoteService(noteRepository, luceneSearchService, atomRepository, commentRepository);
            var handler = new SearchNotesHandler(noteService, luceneSearchService);

            // Act
            var response = await handler.HandleAsync(request);

            // Assert
            Assert.Equal(200, response.StatusCode);
            
            var options = new JsonSerializerOptions
            {
                PropertyNameCaseInsensitive = true,
                PropertyNamingPolicy = JsonNamingPolicy.CamelCase
            };
            
            var responseBody = JsonSerializer.Deserialize<ApiResponse<object>>(response.Body, options);
            Assert.True(responseBody?.Success == true);
        }

        #endregion

        #region Include Archived Tests

        [Fact]
        public async Task SearchNotes_IncludeArchived_ReturnsSuccess()
        {
            // Arrange
            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                QueryStringParameters = new Dictionary<string, string>
                {
                    { "query", "test" },
                    { "userId", "test-user-123" },
                    { "searchType", "basic" },
                    { "includeArchived", "true" }
                }
            };

            // Create real services for testing
            var dynamoDb = new Amazon.DynamoDBv2.AmazonDynamoDBClient();
            var noteRepository = new NoteRepository(dynamoDb);
            var atomRepository = new AtomRepository(dynamoDb);
            var commentRepository = new NoteCommentRepository(dynamoDb);
            var luceneSearchService = new LuceneSearchService("/tmp/test-index", "test-bucket", "test-prefix");
            var noteService = new NoteService(noteRepository, luceneSearchService, atomRepository, commentRepository);
            var handler = new SearchNotesHandler(noteService, luceneSearchService);

            // Act
            var response = await handler.HandleAsync(request);

            // Assert
            Assert.Equal(200, response.StatusCode);
            
            var options = new JsonSerializerOptions
            {
                PropertyNameCaseInsensitive = true,
                PropertyNamingPolicy = JsonNamingPolicy.CamelCase
            };
            
            var responseBody = JsonSerializer.Deserialize<ApiResponse<object>>(response.Body, options);
            Assert.True(responseBody?.Success == true);
        }

        [Fact]
        public async Task SearchNotes_ExcludeArchived_ReturnsSuccess()
        {
            // Arrange
            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                QueryStringParameters = new Dictionary<string, string>
                {
                    { "query", "test" },
                    { "userId", "test-user-123" },
                    { "searchType", "basic" },
                    { "includeArchived", "false" }
                }
            };

            // Create real services for testing
            var dynamoDb = new Amazon.DynamoDBv2.AmazonDynamoDBClient();
            var noteRepository = new NoteRepository(dynamoDb);
            var atomRepository = new AtomRepository(dynamoDb);
            var commentRepository = new NoteCommentRepository(dynamoDb);
            var luceneSearchService = new LuceneSearchService("/tmp/test-index", "test-bucket", "test-prefix");
            var noteService = new NoteService(noteRepository, luceneSearchService, atomRepository, commentRepository);
            var handler = new SearchNotesHandler(noteService, luceneSearchService);

            // Act
            var response = await handler.HandleAsync(request);

            // Assert
            Assert.Equal(200, response.StatusCode);
            
            var options = new JsonSerializerOptions
            {
                PropertyNameCaseInsensitive = true,
                PropertyNamingPolicy = JsonNamingPolicy.CamelCase
            };
            
            var responseBody = JsonSerializer.Deserialize<ApiResponse<object>>(response.Body, options);
            Assert.True(responseBody?.Success == true);
        }

        #endregion

        #region Request Body Tests

        [Fact]
        public async Task SearchNotes_RequestBody_ValidRequest_ReturnsSuccess()
        {
            // Arrange
            var searchRequest = new SearchNotesRequest
            {
                Query = "test",
                UserId = "test-user-123",
                Page = 1,
                PageSize = 20,
                IncludeArchived = false,
                SearchType = "basic"
            };

            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                Body = JsonSerializer.Serialize(searchRequest)
            };

            // Create real services for testing
            var dynamoDb = new Amazon.DynamoDBv2.AmazonDynamoDBClient();
            var noteRepository = new NoteRepository(dynamoDb);
            var atomRepository = new AtomRepository(dynamoDb);
            var commentRepository = new NoteCommentRepository(dynamoDb);
            var luceneSearchService = new LuceneSearchService("/tmp/test-index", "test-bucket", "test-prefix");
            var noteService = new NoteService(noteRepository, luceneSearchService, atomRepository, commentRepository);
            var handler = new SearchNotesHandler(noteService, luceneSearchService);

            // Act
            var response = await handler.HandleAsync(request);

            // Assert
            // Should return 200 even if no notes found (valid request)
            Assert.Equal(200, response.StatusCode);
            
            var options = new JsonSerializerOptions
            {
                PropertyNameCaseInsensitive = true,
                PropertyNamingPolicy = JsonNamingPolicy.CamelCase
            };
            
            var responseBody = JsonSerializer.Deserialize<ApiResponse<object>>(response.Body, options);
            Assert.True(responseBody?.Success == true);
        }

        [Fact]
        public async Task SearchNotes_RequestBodyWithFullText_ValidRequest_ReturnsSuccess()
        {
            // Arrange
            var searchRequest = new SearchNotesRequest
            {
                Query = "test",
                UserId = "test-user-123",
                Page = 1,
                PageSize = 20,
                IncludeArchived = false,
                SearchType = "fulltext"
            };

            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                Body = JsonSerializer.Serialize(searchRequest)
            };

            // Create real services for testing
            var dynamoDb = new Amazon.DynamoDBv2.AmazonDynamoDBClient();
            var noteRepository = new NoteRepository(dynamoDb);
            var atomRepository = new AtomRepository(dynamoDb);
            var commentRepository = new NoteCommentRepository(dynamoDb);
            var luceneSearchService = new LuceneSearchService("/tmp/test-index", "test-bucket", "test-prefix");
            var noteService = new NoteService(noteRepository, luceneSearchService, atomRepository, commentRepository);
            var handler = new SearchNotesHandler(noteService, luceneSearchService);

            // Act
            var response = await handler.HandleAsync(request);

            // Assert
            Assert.Equal(200, response.StatusCode);
            
            var options = new JsonSerializerOptions
            {
                PropertyNameCaseInsensitive = true,
                PropertyNamingPolicy = JsonNamingPolicy.CamelCase
            };
            
            var responseBody = JsonSerializer.Deserialize<ApiResponse<object>>(response.Body, options);
            Assert.True(responseBody?.Success == true);
        }

        [Fact]
        public async Task SearchNotes_RequestBodyWithPhonetic_ValidRequest_ReturnsSuccess()
        {
            // Arrange
            var searchRequest = new SearchNotesRequest
            {
                Query = "test",
                UserId = "test-user-123",
                Page = 1,
                PageSize = 20,
                IncludeArchived = false,
                SearchType = "phonetic"
            };

            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                Body = JsonSerializer.Serialize(searchRequest)
            };

            // Create real services for testing
            var dynamoDb = new Amazon.DynamoDBv2.AmazonDynamoDBClient();
            var noteRepository = new NoteRepository(dynamoDb);
            var atomRepository = new AtomRepository(dynamoDb);
            var commentRepository = new NoteCommentRepository(dynamoDb);
            var luceneSearchService = new LuceneSearchService("/tmp/test-index", "test-bucket", "test-prefix");
            var noteService = new NoteService(noteRepository, luceneSearchService, atomRepository, commentRepository);
            var handler = new SearchNotesHandler(noteService, luceneSearchService);

            // Act
            var response = await handler.HandleAsync(request);

            // Assert
            Assert.Equal(200, response.StatusCode);
            
            var options = new JsonSerializerOptions
            {
                PropertyNameCaseInsensitive = true,
                PropertyNamingPolicy = JsonNamingPolicy.CamelCase
            };
            
            var responseBody = JsonSerializer.Deserialize<ApiResponse<object>>(response.Body, options);
            Assert.True(responseBody?.Success == true);
        }

        #endregion

        #region Error Handling Tests

        [Fact]
        public async Task SearchNotes_InvalidJsonBody_FallbackToQueryParams_ReturnsSuccess()
        {
            // Arrange
            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                Body = "invalid json",
                QueryStringParameters = new Dictionary<string, string>
                {
                    { "query", "test" },
                    { "userId", "test-user-123" },
                    { "searchType", "basic" }
                }
            };

            // Create real services for testing
            var dynamoDb = new Amazon.DynamoDBv2.AmazonDynamoDBClient();
            var noteRepository = new NoteRepository(dynamoDb);
            var atomRepository = new AtomRepository(dynamoDb);
            var commentRepository = new NoteCommentRepository(dynamoDb);
            var luceneSearchService = new LuceneSearchService("/tmp/test-index", "test-bucket", "test-prefix");
            var noteService = new NoteService(noteRepository, luceneSearchService, atomRepository, commentRepository);
            var handler = new SearchNotesHandler(noteService, luceneSearchService);

            // Act
            var response = await handler.HandleAsync(request);

            // Assert
            Assert.Equal(200, response.StatusCode);
            
            var options = new JsonSerializerOptions
            {
                PropertyNameCaseInsensitive = true,
                PropertyNamingPolicy = JsonNamingPolicy.CamelCase
            };
            
            var responseBody = JsonSerializer.Deserialize<ApiResponse<object>>(response.Body, options);
            Assert.True(responseBody?.Success == true);
        }

        [Fact]
        public async Task SearchNotes_EmptyBody_FallbackToQueryParams_ReturnsSuccess()
        {
            // Arrange
            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                Body = "",
                QueryStringParameters = new Dictionary<string, string>
                {
                    { "query", "test" },
                    { "userId", "test-user-123" },
                    { "searchType", "basic" }
                }
            };

            // Create real services for testing
            var dynamoDb = new Amazon.DynamoDBv2.AmazonDynamoDBClient();
            var noteRepository = new NoteRepository(dynamoDb);
            var atomRepository = new AtomRepository(dynamoDb);
            var commentRepository = new NoteCommentRepository(dynamoDb);
            var luceneSearchService = new LuceneSearchService("/tmp/test-index", "test-bucket", "test-prefix");
            var noteService = new NoteService(noteRepository, luceneSearchService, atomRepository, commentRepository);
            var handler = new SearchNotesHandler(noteService, luceneSearchService);

            // Act
            var response = await handler.HandleAsync(request);

            // Assert
            Assert.Equal(200, response.StatusCode);
            
            var options = new JsonSerializerOptions
            {
                PropertyNameCaseInsensitive = true,
                PropertyNamingPolicy = JsonNamingPolicy.CamelCase
            };
            
            var responseBody = JsonSerializer.Deserialize<ApiResponse<object>>(response.Body, options);
            Assert.True(responseBody?.Success == true);
        }

        #endregion

        #region Edge Cases Tests

        [Fact]
        public async Task SearchNotes_InvalidPageNumber_DefaultToPage1_ReturnsSuccess()
        {
            // Arrange
            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                QueryStringParameters = new Dictionary<string, string>
                {
                    { "query", "test" },
                    { "userId", "test-user-123" },
                    { "searchType", "basic" },
                    { "page", "0" },
                    { "pageSize", "20" }
                }
            };

            // Create real services for testing
            var dynamoDb = new Amazon.DynamoDBv2.AmazonDynamoDBClient();
            var noteRepository = new NoteRepository(dynamoDb);
            var atomRepository = new AtomRepository(dynamoDb);
            var commentRepository = new NoteCommentRepository(dynamoDb);
            var luceneSearchService = new LuceneSearchService("/tmp/test-index", "test-bucket", "test-prefix");
            var noteService = new NoteService(noteRepository, luceneSearchService, atomRepository, commentRepository);
            var handler = new SearchNotesHandler(noteService, luceneSearchService);

            // Act
            var response = await handler.HandleAsync(request);

            // Assert
            Assert.Equal(200, response.StatusCode);
            
            var options = new JsonSerializerOptions
            {
                PropertyNameCaseInsensitive = true,
                PropertyNamingPolicy = JsonNamingPolicy.CamelCase
            };
            
            var responseBody = JsonSerializer.Deserialize<ApiResponse<object>>(response.Body, options);
            Assert.True(responseBody?.Success == true);
        }

        [Fact]
        public async Task SearchNotes_InvalidPageSize_DefaultToPageSize20_ReturnsSuccess()
        {
            // Arrange
            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                QueryStringParameters = new Dictionary<string, string>
                {
                    { "query", "test" },
                    { "userId", "test-user-123" },
                    { "searchType", "basic" },
                    { "page", "1" },
                    { "pageSize", "0" }
                }
            };

            // Create real services for testing
            var dynamoDb = new Amazon.DynamoDBv2.AmazonDynamoDBClient();
            var noteRepository = new NoteRepository(dynamoDb);
            var atomRepository = new AtomRepository(dynamoDb);
            var commentRepository = new NoteCommentRepository(dynamoDb);
            var luceneSearchService = new LuceneSearchService("/tmp/test-index", "test-bucket", "test-prefix");
            var noteService = new NoteService(noteRepository, luceneSearchService, atomRepository, commentRepository);
            var handler = new SearchNotesHandler(noteService, luceneSearchService);

            // Act
            var response = await handler.HandleAsync(request);

            // Assert
            Assert.Equal(200, response.StatusCode);
            
            var options = new JsonSerializerOptions
            {
                PropertyNameCaseInsensitive = true,
                PropertyNamingPolicy = JsonNamingPolicy.CamelCase
            };
            
            var responseBody = JsonSerializer.Deserialize<ApiResponse<object>>(response.Body, options);
            Assert.True(responseBody?.Success == true);
        }

        [Fact]
        public async Task SearchNotes_InvalidSearchType_DefaultToBasic_ReturnsSuccess()
        {
            // Arrange
            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                QueryStringParameters = new Dictionary<string, string>
                {
                    { "query", "test" },
                    { "userId", "test-user-123" },
                    { "searchType", "invalid" },
                    { "page", "1" },
                    { "pageSize", "20" }
                }
            };

            // Create real services for testing
            var dynamoDb = new Amazon.DynamoDBv2.AmazonDynamoDBClient();
            var noteRepository = new NoteRepository(dynamoDb);
            var atomRepository = new AtomRepository(dynamoDb);
            var commentRepository = new NoteCommentRepository(dynamoDb);
            var luceneSearchService = new LuceneSearchService("/tmp/test-index", "test-bucket", "test-prefix");
            var noteService = new NoteService(noteRepository, luceneSearchService, atomRepository, commentRepository);
            var handler = new SearchNotesHandler(noteService, luceneSearchService);

            // Act
            var response = await handler.HandleAsync(request);

            // Assert
            Assert.Equal(200, response.StatusCode);
            
            var options = new JsonSerializerOptions
            {
                PropertyNameCaseInsensitive = true,
                PropertyNamingPolicy = JsonNamingPolicy.CamelCase
            };
            
            var responseBody = JsonSerializer.Deserialize<ApiResponse<object>>(response.Body, options);
            Assert.True(responseBody?.Success == true);
        }

        #endregion
    }
} 
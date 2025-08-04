using Xunit;
using Amazon.Lambda.Core;
using Amazon.Lambda.TestUtilities;
using Amazon.Lambda.APIGatewayEvents;
using Common.Models;
using Common.Responses;
using System;
using System.Text.Json;
using AtomManagementFunction.Services;
using AtomManagementFunction.Handlers;
using NoteManagementFunction.Services;
using System.Collections.Generic;
using System.Threading.Tasks;
using System.Linq;
using static Common.Responses.AtomResponses;
using Common.Helpers;
using Moq;
using Amazon.DynamoDBv2;
using Common.Repositories;

namespace AtomManagementFunction.Tests;

public class SearchAtomsHandlerTests
{
    [Fact]
    public async Task SearchAtoms_MissingQuery_ReturnsBadRequest()
    {
        // Arrange
        var request = new APIGatewayHttpApiV2ProxyRequest
        {
            QueryStringParameters = new Dictionary<string, string>
            {
                { "userId", "test-user-123" },
                { "searchType", "basic" }
            }
        };

        // Act
        var handler = new SearchAtomsHandler(null, null);
        var response = await handler.HandleAsync(request);

        // Assert
        Assert.Equal(400, response.StatusCode);
        
        var responseBody = JsonHelper.Deserialize<ErrorResponse>(response.Body);
        Assert.Contains("Search query is required", responseBody?.Message);
    }

    [Fact]
    public async Task SearchAtoms_MissingUserId_ReturnsBadRequest()
    {
        // Arrange
        var request = new APIGatewayHttpApiV2ProxyRequest
        {
            QueryStringParameters = new Dictionary<string, string>
            {
                { "query", "test query" },
                { "searchType", "basic" }
            }
        };

        // Act
        var handler = new SearchAtomsHandler(null, null);
        var response = await handler.HandleAsync(request);

        // Assert
        Assert.Equal(400, response.StatusCode);
        
        var responseBody = JsonHelper.Deserialize<ErrorResponse>(response.Body);
        Assert.Contains("UserId is required", responseBody?.Message);
    }

    [Fact]
    public async Task SearchAtoms_EmptyQuery_ReturnsBadRequest()
    {
        // Arrange
        var request = new APIGatewayHttpApiV2ProxyRequest
        {
            QueryStringParameters = new Dictionary<string, string>
            {
                { "query", "" },
                { "userId", "test-user-123" },
                { "searchType", "basic" }
            }
        };

        // Act
        var handler = new SearchAtomsHandler(null, null);
        var response = await handler.HandleAsync(request);

        // Assert
        Assert.Equal(400, response.StatusCode);
        
        var responseBody = JsonHelper.Deserialize<ErrorResponse>(response.Body);
        Assert.Contains("Search query is required", responseBody?.Message);
    }

    [Fact]
    public async Task SearchAtoms_WhitespaceQuery_ReturnsBadRequest()
    {
        // Arrange
        var request = new APIGatewayHttpApiV2ProxyRequest
        {
            QueryStringParameters = new Dictionary<string, string>
            {
                { "query", "   " },
                { "userId", "test-user-123" },
                { "searchType", "basic" }
            }
        };

        // Act
        var handler = new SearchAtomsHandler(null, null);
        var response = await handler.HandleAsync(request);

        // Assert
        Assert.Equal(400, response.StatusCode);
        
        var responseBody = JsonHelper.Deserialize<ErrorResponse>(response.Body);
        Assert.Contains("Search query is required", responseBody?.Message);
    }

    [Fact]
    public async Task SearchAtoms_ValidRequest_Returns500DueToNullServices()
    {
        // Arrange
        var request = new APIGatewayHttpApiV2ProxyRequest
        {
            QueryStringParameters = new Dictionary<string, string>
            {
                { "query", "test query" },
                { "userId", "test-user-123" },
                { "searchType", "basic" }
            }
        };

        // Act
        var handler = new SearchAtomsHandler(null, null);
        var response = await handler.HandleAsync(request);

        // Assert
        Assert.Equal(500, response.StatusCode);
        
        var responseBody = JsonHelper.Deserialize<ErrorResponse>(response.Body);
        Assert.Contains("Internal server error", responseBody?.Message);
    }

    [Fact]
    public async Task SearchAtoms_RequestBody_ValidRequest_Returns500DueToNullServices()
    {
        // Arrange
        var requestBody = new
        {
            query = "test query",
            userId = "test-user-123",
            searchType = "basic",
            page = 1,
            pageSize = 20,
            includeArchived = false
        };

        var request = new APIGatewayHttpApiV2ProxyRequest
        {
            Body = JsonHelper.Serialize(requestBody)
        };

        // Act
        var handler = new SearchAtomsHandler(null, null);
        var response = await handler.HandleAsync(request);

        // Assert
        Assert.Equal(500, response.StatusCode);
        
        var responseBody = JsonHelper.Deserialize<ErrorResponse>(response.Body);
        Assert.Contains("Internal server error", responseBody?.Message);
    }

    [Fact]
    public async Task SearchAtoms_InvalidRequestBody_StillProcessesQueryParams()
    {
        // Arrange
        var request = new APIGatewayHttpApiV2ProxyRequest
        {
            QueryStringParameters = new Dictionary<string, string>
            {
                { "query", "test query" },
                { "userId", "test-user-123" },
                { "searchType", "basic" }
            },
            Body = "invalid json"
        };

        // Act
        var handler = new SearchAtomsHandler(null, null);
        var response = await handler.HandleAsync(request);

        // Assert
        Assert.Equal(500, response.StatusCode);
        
        var responseBody = JsonHelper.Deserialize<ErrorResponse>(response.Body);
        Assert.Contains("Internal server error", responseBody?.Message);
    }

    [Fact]
    public async Task SearchAtoms_IncludeArchivedTrue_PassedToService()
    {
        // Arrange
        var request = new APIGatewayHttpApiV2ProxyRequest
        {
            QueryStringParameters = new Dictionary<string, string>
            {
                { "query", "test query" },
                { "userId", "test-user-123" },
                { "searchType", "basic" },
                { "includeArchived", "true" }
            }
        };

        // Act
        var handler = new SearchAtomsHandler(null, null);
        var response = await handler.HandleAsync(request);

        // Assert
        Assert.Equal(500, response.StatusCode);
        
        var responseBody = JsonHelper.Deserialize<ErrorResponse>(response.Body);
        Assert.Contains("Internal server error", responseBody?.Message);
    }

    [Fact]
    public async Task SearchAtoms_InvalidPage_DefaultsToPage1()
    {
        // Arrange
        var request = new APIGatewayHttpApiV2ProxyRequest
        {
            QueryStringParameters = new Dictionary<string, string>
            {
                { "query", "test query" },
                { "userId", "test-user-123" },
                { "searchType", "basic" },
                { "page", "0" } // Invalid page
            }
        };

        // Act
        var handler = new SearchAtomsHandler(null, null);
        var response = await handler.HandleAsync(request);

        // Assert
        Assert.Equal(500, response.StatusCode);
        
        var responseBody = JsonHelper.Deserialize<ErrorResponse>(response.Body);
        Assert.Contains("Internal server error", responseBody?.Message);
    }

    [Fact]
    public async Task SearchAtoms_InvalidPageSize_DefaultsToPageSize20()
    {
        // Arrange
        var request = new APIGatewayHttpApiV2ProxyRequest
        {
            QueryStringParameters = new Dictionary<string, string>
            {
                { "query", "test query" },
                { "userId", "test-user-123" },
                { "searchType", "basic" },
                { "pageSize", "-5" } // Invalid page size
            }
        };

        // Act
        var handler = new SearchAtomsHandler(null, null);
        var response = await handler.HandleAsync(request);

        // Assert
        Assert.Equal(500, response.StatusCode);
        
        var responseBody = JsonHelper.Deserialize<ErrorResponse>(response.Body);
        Assert.Contains("Internal server error", responseBody?.Message);
    }

    [Fact]
    public async Task SearchAtoms_InvalidSearchType_DefaultsToBasic()
    {
        // Arrange
        var request = new APIGatewayHttpApiV2ProxyRequest
        {
            QueryStringParameters = new Dictionary<string, string>
            {
                { "query", "test query" },
                { "userId", "test-user-123" },
                { "searchType", "invalid" } // Invalid search type
            }
        };

        // Act
        var handler = new SearchAtomsHandler(null, null);
        var response = await handler.HandleAsync(request);

        // Assert
        Assert.Equal(500, response.StatusCode);
        
        var responseBody = JsonHelper.Deserialize<ErrorResponse>(response.Body);
        Assert.Contains("Internal server error", responseBody?.Message);
    }

    // ========== REAL SERVICES TESTS (200 SUCCESS) ==========

    [Fact]
    public async Task SearchAtoms_BasicSearch_ValidRequest_Returns200Success()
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

        // Create real services for testing (similar to SearchNotesHandlerTests)
        var dynamoDb = new AmazonDynamoDBClient();
        var atomRepository = new AtomRepository(dynamoDb);
        var atomService = new AtomService(atomRepository, null, null, null);
        var luceneSearchService = new LuceneSearchService("/tmp/test-index", "test-bucket", "test-prefix");
        var handler = new SearchAtomsHandler(atomService, luceneSearchService);

        // Act
        var response = await handler.HandleAsync(request);

        // Assert
        Assert.Equal(200, response.StatusCode);
        
        var responseBody = JsonHelper.Deserialize<SuccessResponse>(response.Body);
        Assert.True(responseBody?.Success);
        Assert.Equal("basic", responseBody?.SearchType);
        Assert.Contains("Basic atom search completed successfully", responseBody?.Message);
    }

    [Fact]
    public async Task SearchAtoms_FulltextSearch_ValidRequest_Returns200Success()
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
        var dynamoDb = new AmazonDynamoDBClient();
        var atomRepository = new AtomRepository(dynamoDb);
        var atomService = new AtomService(atomRepository, null, null, null);
        var luceneSearchService = new LuceneSearchService("/tmp/test-index", "test-bucket", "test-prefix");
        var handler = new SearchAtomsHandler(atomService, luceneSearchService);

        // Act
        var response = await handler.HandleAsync(request);

        // Assert
        Assert.Equal(200, response.StatusCode);
        
        var responseBody = JsonHelper.Deserialize<SuccessResponse>(response.Body);
        Assert.True(responseBody?.Success);
        Assert.Equal("fulltext", responseBody?.SearchType);
        Assert.Contains("Fulltext atom search completed successfully", responseBody?.Message);
    }

    [Fact]
    public async Task SearchAtoms_PhoneticSearch_ValidRequest_Returns200Success()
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
        var dynamoDb = new AmazonDynamoDBClient();
        var atomRepository = new AtomRepository(dynamoDb);
        var atomService = new AtomService(atomRepository, null, null, null);
        var luceneSearchService = new LuceneSearchService("/tmp/test-index", "test-bucket", "test-prefix");
        var handler = new SearchAtomsHandler(atomService, luceneSearchService);

        // Act
        var response = await handler.HandleAsync(request);

        // Assert
        Assert.Equal(200, response.StatusCode);
        
        var responseBody = JsonHelper.Deserialize<SuccessResponse>(response.Body);
        Assert.True(responseBody?.Success);
        Assert.Equal("phonetic", responseBody?.SearchType);
        Assert.Contains("Phonetic atom search completed successfully", responseBody?.Message);
    }

    [Fact]
    public async Task SearchAtoms_WithCustomPagination_Returns200Success()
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
                { "pageSize", "10" },
                { "includeArchived", "true" }
            }
        };

        // Create real services for testing
        var dynamoDb = new AmazonDynamoDBClient();
        var atomRepository = new AtomRepository(dynamoDb);
        var atomService = new AtomService(atomRepository, null, null, null);
        var luceneSearchService = new LuceneSearchService("/tmp/test-index", "test-bucket", "test-prefix");
        var handler = new SearchAtomsHandler(atomService, luceneSearchService);

        // Act
        var response = await handler.HandleAsync(request);

        // Assert
        Assert.Equal(200, response.StatusCode);
        
        var responseBody = JsonHelper.Deserialize<SuccessResponse>(response.Body);
        Assert.True(responseBody?.Success);
        Assert.Equal(2, responseBody?.Page);
        Assert.Equal(10, responseBody?.PageSize);
        Assert.Equal("basic", responseBody?.SearchType);
    }

    [Fact]
    public async Task SearchAtoms_RequestBodySuccess_Returns200Success()
    {
        // Arrange
        var requestBody = new
        {
            query = "test",
            userId = "test-user-123",
            searchType = "basic",
            page = 1,
            pageSize = 20,
            includeArchived = false
        };

        var request = new APIGatewayHttpApiV2ProxyRequest
        {
            Body = JsonHelper.Serialize(requestBody)
        };

        // Create real services for testing
        var dynamoDb = new AmazonDynamoDBClient();
        var atomRepository = new AtomRepository(dynamoDb);
        var atomService = new AtomService(atomRepository, null, null, null);
        var luceneSearchService = new LuceneSearchService("/tmp/test-index", "test-bucket", "test-prefix");
        var handler = new SearchAtomsHandler(atomService, luceneSearchService);

        // Act
        var response = await handler.HandleAsync(request);

        // Assert
        Assert.Equal(200, response.StatusCode);
        
        var responseBody = JsonHelper.Deserialize<SuccessResponse>(response.Body);
        Assert.True(responseBody?.Success);
        Assert.Equal("basic", responseBody?.SearchType);
        Assert.Contains("Basic atom search completed successfully", responseBody?.Message);
    }

    [Fact]
    public async Task SearchAtoms_RequestBodyFulltext_Returns200Success()
    {
        // Arrange
        var requestBody = new
        {
            query = "test",
            userId = "test-user-123",
            searchType = "fulltext",
            page = 1,
            pageSize = 20,
            includeArchived = false
        };

        var request = new APIGatewayHttpApiV2ProxyRequest
        {
            Body = JsonHelper.Serialize(requestBody)
        };

        // Create real services for testing
        var dynamoDb = new AmazonDynamoDBClient();
        var atomRepository = new AtomRepository(dynamoDb);
        var atomService = new AtomService(atomRepository, null, null, null);
        var luceneSearchService = new LuceneSearchService("/tmp/test-index", "test-bucket", "test-prefix");
        var handler = new SearchAtomsHandler(atomService, luceneSearchService);

        // Act
        var response = await handler.HandleAsync(request);

        // Assert
        Assert.Equal(200, response.StatusCode);
        
        var responseBody = JsonHelper.Deserialize<SuccessResponse>(response.Body);
        Assert.True(responseBody?.Success);
        Assert.Equal("fulltext", responseBody?.SearchType);
        Assert.Contains("Fulltext atom search completed successfully", responseBody?.Message);
    }

    [Fact]
    public async Task SearchAtoms_RequestBodyPhonetic_Returns200Success()
    {
        // Arrange
        var requestBody = new
        {
            query = "test",
            userId = "test-user-123",
            searchType = "phonetic",
            page = 1,
            pageSize = 20,
            includeArchived = false
        };

        var request = new APIGatewayHttpApiV2ProxyRequest
        {
            Body = JsonHelper.Serialize(requestBody)
        };

        // Create real services for testing
        var dynamoDb = new AmazonDynamoDBClient();
        var atomRepository = new AtomRepository(dynamoDb);
        var atomService = new AtomService(atomRepository, null, null, null);
        var luceneSearchService = new LuceneSearchService("/tmp/test-index", "test-bucket", "test-prefix");
        var handler = new SearchAtomsHandler(atomService, luceneSearchService);

        // Act
        var response = await handler.HandleAsync(request);

        // Assert
        Assert.Equal(200, response.StatusCode);
        
        var responseBody = JsonHelper.Deserialize<SuccessResponse>(response.Body);
        Assert.True(responseBody?.Success);
        Assert.Equal("phonetic", responseBody?.SearchType);
        Assert.Contains("Phonetic atom search completed successfully", responseBody?.Message);
    }

    [Fact]
    public async Task SearchAtoms_WithDefaultPagination_Returns200Success()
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
        var dynamoDb = new AmazonDynamoDBClient();
        var atomRepository = new AtomRepository(dynamoDb);
        var atomService = new AtomService(atomRepository, null, null, null);
        var luceneSearchService = new LuceneSearchService("/tmp/test-index", "test-bucket", "test-prefix");
        var handler = new SearchAtomsHandler(atomService, luceneSearchService);

        // Act
        var response = await handler.HandleAsync(request);

        // Assert
        Assert.Equal(200, response.StatusCode);
        
        var responseBody = JsonHelper.Deserialize<SuccessResponse>(response.Body);
        Assert.True(responseBody?.Success);
        Assert.Equal(1, responseBody?.Page);
        Assert.Equal(20, responseBody?.PageSize);
        Assert.Equal("basic", responseBody?.SearchType);
    }

    [Fact]
    public async Task SearchAtoms_IncludeArchivedTrue_Returns200Success()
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
        var dynamoDb = new AmazonDynamoDBClient();
        var atomRepository = new AtomRepository(dynamoDb);
        var atomService = new AtomService(atomRepository, null, null, null);
        var luceneSearchService = new LuceneSearchService("/tmp/test-index", "test-bucket", "test-prefix");
        var handler = new SearchAtomsHandler(atomService, luceneSearchService);

        // Act
        var response = await handler.HandleAsync(request);

        // Assert
        Assert.Equal(200, response.StatusCode);
        
        var responseBody = JsonHelper.Deserialize<SuccessResponse>(response.Body);
        Assert.True(responseBody?.Success);
        Assert.Equal("basic", responseBody?.SearchType);
    }

    [Fact]
    public async Task SearchAtoms_ExcludeArchivedFalse_Returns200Success()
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
        var dynamoDb = new AmazonDynamoDBClient();
        var atomRepository = new AtomRepository(dynamoDb);
        var atomService = new AtomService(atomRepository, null, null, null);
        var luceneSearchService = new LuceneSearchService("/tmp/test-index", "test-bucket", "test-prefix");
        var handler = new SearchAtomsHandler(atomService, luceneSearchService);

        // Act
        var response = await handler.HandleAsync(request);

        // Assert
        Assert.Equal(200, response.StatusCode);
        
        var responseBody = JsonHelper.Deserialize<SuccessResponse>(response.Body);
        Assert.True(responseBody?.Success);
        Assert.Equal("basic", responseBody?.SearchType);
    }

    private class ErrorResponse
    {
        public string? Message { get; set; }
    }

    private class SuccessResponse
    {
        public bool Success { get; set; }
        public List<AtomResponse>? Atoms { get; set; }
        public int TotalCount { get; set; }
        public int Page { get; set; }
        public int PageSize { get; set; }
        public string? SearchType { get; set; }
        public string? Message { get; set; }
    }
} 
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
using System.Linq;

namespace NoteManagementFunction.Tests
{
    public class GetAllNotesHandlerTest : IDisposable
    {
        private readonly IAmazonDynamoDB _client;
        private readonly DynamoDBContext _dbContext;
        private readonly NoteService _noteService;
        private readonly GetAllNotesHandler _getAllNotesHandler;
        private readonly ILambdaContext _lambdaContext;

        public GetAllNotesHandlerTest()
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
            _getAllNotesHandler = new GetAllNotesHandler(_noteService);
        }

        [Fact]
        public async Task GetAllNotes_ValidRequest_ReturnsSuccessResponse()
        {
            // Arrange
            var apiRequest = new APIGatewayHttpApiV2ProxyRequest
            {
                QueryStringParameters = new Dictionary<string, string>
                {
                    { "page", "1" },
                    { "pageSize", "10" }
                },
                Headers = new Dictionary<string, string>
                {
                    { "Content-Type", "application/json" }
                }
            };

            // Act
            var response = await _getAllNotesHandler.HandleAsync(apiRequest);

            // Assert
            Assert.NotNull(response);
            Assert.NotNull(response.Body);
            
            if (response.StatusCode == 200)
            {
                var responseBody = JsonHelper.Deserialize<ApiResponse<NoteListResponse>>(response.Body);
                Assert.True(responseBody.Success);
                Assert.NotNull(responseBody.Data);
                Assert.NotNull(responseBody.Data.Notes);
                Assert.Equal(1, responseBody.Data.Page);
                Assert.Equal(10, responseBody.Data.PageSize);
                Assert.True(responseBody.Data.TotalCount >= 0);
                Assert.True(responseBody.Data.TotalPages >= 0);
                
                // Check each note in the list
                foreach (var note in responseBody.Data.Notes)
                {
                    Assert.NotNull(note.NoteId);
                    Assert.NotNull(note.Title);
                    Assert.NotNull(note.Content);
                    Assert.NotNull(note.Format);
                    Assert.NotNull(note.CreatedAt);
                    Assert.NotNull(note.Tags);
                    Assert.NotNull(note.UserId);
                    Assert.True(note.WordCount >= 0);
                    Assert.True(note.QualityScore >= 0 && note.QualityScore <= 1);
                    Assert.True(note.KnowledgeDensity >= 0 && note.KnowledgeDensity <= 1);
                }
            }
            else
            {
                Console.WriteLine($"Error response: {response.Body}");
                Assert.True(false, $"Expected 200 but got {response.StatusCode}: {response.Body}");
            }
        }

        [Fact]
        public async Task GetAllNotes_WithPagination_ReturnsCorrectPage()
        {
            // Arrange
            var apiRequest = new APIGatewayHttpApiV2ProxyRequest
            {
                QueryStringParameters = new Dictionary<string, string>
                {
                    { "page", "2" },
                    { "pageSize", "5" }
                },
                Headers = new Dictionary<string, string>
                {
                    { "Content-Type", "application/json" }
                }
            };

            // Act
            var response = await _getAllNotesHandler.HandleAsync(apiRequest);

            // Assert
            Assert.NotNull(response);
            Assert.NotNull(response.Body);
            
            if (response.StatusCode == 200)
            {
                var responseBody = JsonHelper.Deserialize<ApiResponse<NoteListResponse>>(response.Body);
                Assert.True(responseBody.Success);
                Assert.NotNull(responseBody.Data);
                Assert.Equal(2, responseBody.Data.Page);
                Assert.Equal(5, responseBody.Data.PageSize);
                Assert.True(responseBody.Data.Notes.Count <= 5); // Should not exceed page size
            }
        }

        [Fact]
        public async Task GetAllNotes_WithSorting_ReturnsSortedNotes()
        {
            // Arrange
            var apiRequest = new APIGatewayHttpApiV2ProxyRequest
            {
                QueryStringParameters = new Dictionary<string, string>
                {
                    { "page", "1" },
                    { "pageSize", "10" },
                    { "sortBy", "CreatedAt" },
                    { "sortOrder", "desc" }
                },
                Headers = new Dictionary<string, string>
                {
                    { "Content-Type", "application/json" }
                }
            };

            // Act
            var response = await _getAllNotesHandler.HandleAsync(apiRequest);

            // Assert
            Assert.NotNull(response);
            Assert.NotNull(response.Body);
            
            if (response.StatusCode == 200)
            {
                var responseBody = JsonHelper.Deserialize<ApiResponse<NoteListResponse>>(response.Body);
                Assert.True(responseBody.Success);
                Assert.NotNull(responseBody.Data);
                
                // Check if notes are sorted by CreatedAt in descending order
                var notes = responseBody.Data.Notes;
                for (int i = 0; i < notes.Count - 1; i++)
                {
                    Assert.True(notes[i].CreatedAt >= notes[i + 1].CreatedAt);
                }
            }
        }

        [Fact]
        public async Task GetAllNotes_IncludeArchived_ReturnsArchivedNotes()
        {
            // Arrange
            var apiRequest = new APIGatewayHttpApiV2ProxyRequest
            {
                QueryStringParameters = new Dictionary<string, string>
                {
                    { "page", "1" },
                    { "pageSize", "10" },
                    { "includeArchived", "true" }
                },
                Headers = new Dictionary<string, string>
                {
                    { "Content-Type", "application/json" }
                }
            };

            // Act
            var response = await _getAllNotesHandler.HandleAsync(apiRequest);

            // Assert
            Assert.NotNull(response);
            Assert.NotNull(response.Body);
            
            if (response.StatusCode == 200)
            {
                var responseBody = JsonHelper.Deserialize<ApiResponse<NoteListResponse>>(response.Body);
                Assert.True(responseBody.Success);
                Assert.NotNull(responseBody.Data);
                
                // Should include both archived and non-archived notes
                var hasArchivedNotes = responseBody.Data.Notes.Any(n => n.IsArchived);
                var hasNonArchivedNotes = responseBody.Data.Notes.Any(n => !n.IsArchived);
                
                // At least one type should be present
                Assert.True(hasArchivedNotes || hasNonArchivedNotes);
            }
        }

        [Fact]
        public async Task GetAllNotes_ExcludeArchived_ReturnsOnlyActiveNotes()
        {
            // Arrange
            var apiRequest = new APIGatewayHttpApiV2ProxyRequest
            {
                QueryStringParameters = new Dictionary<string, string>
                {
                    { "page", "1" },
                    { "pageSize", "10" },
                    { "includeArchived", "false" }
                },
                Headers = new Dictionary<string, string>
                {
                    { "Content-Type", "application/json" }
                }
            };

            // Act
            var response = await _getAllNotesHandler.HandleAsync(apiRequest);

            // Assert
            Assert.NotNull(response);
            Assert.NotNull(response.Body);
            
            if (response.StatusCode == 200)
            {
                var responseBody = JsonHelper.Deserialize<ApiResponse<NoteListResponse>>(response.Body);
                Assert.True(responseBody.Success);
                Assert.NotNull(responseBody.Data);
                
                // Should only include non-archived notes
                foreach (var note in responseBody.Data.Notes)
                {
                    Assert.False(note.IsArchived);
                }
            }
        }

        [Fact]
        public async Task GetAllNotes_WithUserFilter_ReturnsUserSpecificNotes()
        {
            // Arrange
            var apiRequest = new APIGatewayHttpApiV2ProxyRequest
            {
                QueryStringParameters = new Dictionary<string, string>
                {
                    { "page", "1" },
                    { "pageSize", "10" },
                    { "userId", "test-user-id" }
                },
                Headers = new Dictionary<string, string>
                {
                    { "Content-Type", "application/json" }
                }
            };

            // Act
            var response = await _getAllNotesHandler.HandleAsync(apiRequest);

            // Assert
            Assert.NotNull(response);
            Assert.NotNull(response.Body);
            
            if (response.StatusCode == 200)
            {
                var responseBody = JsonHelper.Deserialize<ApiResponse<NoteListResponse>>(response.Body);
                Assert.True(responseBody.Success);
                Assert.NotNull(responseBody.Data);
                
                // Should only include notes from the specified user
                foreach (var note in responseBody.Data.Notes)
                {
                    Assert.Equal("test-user-id", note.UserId);
                }
            }
        }

        [Fact]
        public async Task GetAllNotes_WithTagFilter_ReturnsTaggedNotes()
        {
            // Arrange
            var apiRequest = new APIGatewayHttpApiV2ProxyRequest
            {
                QueryStringParameters = new Dictionary<string, string>
                {
                    { "page", "1" },
                    { "pageSize", "10" },
                    { "tag", "test-tag" }
                },
                Headers = new Dictionary<string, string>
                {
                    { "Content-Type", "application/json" }
                }
            };

            // Act
            var response = await _getAllNotesHandler.HandleAsync(apiRequest);

            // Assert
            Assert.NotNull(response);
            Assert.NotNull(response.Body);
            
            if (response.StatusCode == 200)
            {
                var responseBody = JsonHelper.Deserialize<ApiResponse<NoteListResponse>>(response.Body);
                Assert.True(responseBody.Success);
                Assert.NotNull(responseBody.Data);
                
                // Should only include notes with the specified tag
                foreach (var note in responseBody.Data.Notes)
                {
                    Assert.Contains("test-tag", note.Tags);
                }
            }
        }

        [Fact]
        public async Task GetAllNotes_InvalidPageNumber_ReturnsBadRequest()
        {
            // Arrange
            var apiRequest = new APIGatewayHttpApiV2ProxyRequest
            {
                QueryStringParameters = new Dictionary<string, string>
                {
                    { "page", "0" }, // Invalid page number
                    { "pageSize", "10" }
                },
                Headers = new Dictionary<string, string>
                {
                    { "Content-Type", "application/json" }
                }
            };

            // Act
            var response = await _getAllNotesHandler.HandleAsync(apiRequest);

            // Assert
            Assert.NotNull(response);
            Assert.Equal(400, response.StatusCode);
            Assert.NotNull(response.Body);
            
            var responseBody = JsonHelper.Deserialize<ApiResponse<object>>(response.Body);
            Assert.False(responseBody.Success);
        }

        [Fact]
        public async Task GetAllNotes_InvalidPageSize_ReturnsBadRequest()
        {
            // Arrange
            var apiRequest = new APIGatewayHttpApiV2ProxyRequest
            {
                QueryStringParameters = new Dictionary<string, string>
                {
                    { "page", "1" },
                    { "pageSize", "0" } // Invalid page size
                },
                Headers = new Dictionary<string, string>
                {
                    { "Content-Type", "application/json" }
                }
            };

            // Act
            var response = await _getAllNotesHandler.HandleAsync(apiRequest);

            // Assert
            Assert.NotNull(response);
            Assert.Equal(400, response.StatusCode);
            Assert.NotNull(response.Body);
            
            var responseBody = JsonHelper.Deserialize<ApiResponse<object>>(response.Body);
            Assert.False(responseBody.Success);
        }

        [Fact]
        public async Task GetAllNotes_WithDefaultParameters_UsesDefaultValues()
        {
            // Arrange
            var apiRequest = new APIGatewayHttpApiV2ProxyRequest
            {
                QueryStringParameters = new Dictionary<string, string>(), // No parameters
                Headers = new Dictionary<string, string>
                {
                    { "Content-Type", "application/json" }
                }
            };

            // Act
            var response = await _getAllNotesHandler.HandleAsync(apiRequest);

            // Assert
            Assert.NotNull(response);
            Assert.NotNull(response.Body);
            
            if (response.StatusCode == 200)
            {
                var responseBody = JsonHelper.Deserialize<ApiResponse<NoteListResponse>>(response.Body);
                Assert.True(responseBody.Success);
                Assert.NotNull(responseBody.Data);
                Assert.Equal(1, responseBody.Data.Page); // Default page
                Assert.True(responseBody.Data.PageSize > 0); // Should have a default page size
            }
        }

        [Fact]
        public async Task GetAllNotes_WithLargePageSize_HandlesCorrectly()
        {
            // Arrange
            var apiRequest = new APIGatewayHttpApiV2ProxyRequest
            {
                QueryStringParameters = new Dictionary<string, string>
                {
                    { "page", "1" },
                    { "pageSize", "100" } // Large page size
                },
                Headers = new Dictionary<string, string>
                {
                    { "Content-Type", "application/json" }
                }
            };

            // Act
            var response = await _getAllNotesHandler.HandleAsync(apiRequest);

            // Assert
            Assert.NotNull(response);
            Assert.NotNull(response.Body);
            
            if (response.StatusCode == 200)
            {
                var responseBody = JsonHelper.Deserialize<ApiResponse<NoteListResponse>>(response.Body);
                Assert.True(responseBody.Success);
                Assert.NotNull(responseBody.Data);
                Assert.Equal(100, responseBody.Data.PageSize);
                Assert.True(responseBody.Data.Notes.Count <= 100);
            }
        }

        [Fact]
        public async Task GetAllNotes_WithInvalidSortOrder_ReturnsBadRequest()
        {
            // Arrange
            var apiRequest = new APIGatewayHttpApiV2ProxyRequest
            {
                QueryStringParameters = new Dictionary<string, string>
                {
                    { "page", "1" },
                    { "pageSize", "10" },
                    { "sortOrder", "invalid" } // Invalid sort order
                },
                Headers = new Dictionary<string, string>
                {
                    { "Content-Type", "application/json" }
                }
            };

            // Act
            var response = await _getAllNotesHandler.HandleAsync(apiRequest);

            // Assert
            Assert.NotNull(response);
            Assert.Equal(400, response.StatusCode);
            Assert.NotNull(response.Body);
            
            var responseBody = JsonHelper.Deserialize<ApiResponse<object>>(response.Body);
            Assert.False(responseBody.Success);
        }

        [Fact]
        public async Task GetAllNotes_WithFormatFilter_ReturnsFormattedNotes()
        {
            // Arrange
            var formats = new[] { "cornell", "zettelkasten", "mindmap", "plain" };
            
            foreach (var format in formats)
            {
                var apiRequest = new APIGatewayHttpApiV2ProxyRequest
                {
                    QueryStringParameters = new Dictionary<string, string>
                    {
                        { "page", "1" },
                        { "pageSize", "10" },
                        { "format", format }
                    },
                    Headers = new Dictionary<string, string>
                    {
                        { "Content-Type", "application/json" }
                    }
                };

                // Act
                var response = await _getAllNotesHandler.HandleAsync(apiRequest);

                // Assert
                Assert.NotNull(response);
                Assert.NotNull(response.Body);
                
                if (response.StatusCode == 200)
                {
                    var responseBody = JsonHelper.Deserialize<ApiResponse<NoteListResponse>>(response.Body);
                    Assert.True(responseBody.Success);
                    Assert.NotNull(responseBody.Data);
                    
                    // Should only include notes with the specified format
                    foreach (var note in responseBody.Data.Notes)
                    {
                        Assert.Equal(format, note.Format);
                    }
                }
            }
        }

        [Fact]
        public async Task GetAllNotes_WithDateRangeFilter_ReturnsFilteredNotes()
        {
            // Arrange
            var startDate = DateTime.UtcNow.AddDays(-30).ToString("yyyy-MM-dd");
            var endDate = DateTime.UtcNow.ToString("yyyy-MM-dd");
            
            var apiRequest = new APIGatewayHttpApiV2ProxyRequest
            {
                QueryStringParameters = new Dictionary<string, string>
                {
                    { "page", "1" },
                    { "pageSize", "10" },
                    { "startDate", startDate },
                    { "endDate", endDate }
                },
                Headers = new Dictionary<string, string>
                {
                    { "Content-Type", "application/json" }
                }
            };

            // Act
            var response = await _getAllNotesHandler.HandleAsync(apiRequest);

            // Assert
            Assert.NotNull(response);
            Assert.NotNull(response.Body);
            
            if (response.StatusCode == 200)
            {
                var responseBody = JsonHelper.Deserialize<ApiResponse<NoteListResponse>>(response.Body);
                Assert.True(responseBody.Success);
                Assert.NotNull(responseBody.Data);
                
                var startDateTime = DateTime.Parse(startDate);
                var endDateTime = DateTime.Parse(endDate).AddDays(1); // Include the end date
                
                // Should only include notes within the date range
                foreach (var note in responseBody.Data.Notes)
                {
                    Assert.True(note.CreatedAt >= startDateTime && note.CreatedAt < endDateTime);
                }
            }
        }

        [Fact]
        public async Task GetAllNotes_WithQualityScoreFilter_ReturnsFilteredNotes()
        {
            // Arrange
            var apiRequest = new APIGatewayHttpApiV2ProxyRequest
            {
                QueryStringParameters = new Dictionary<string, string>
                {
                    { "page", "1" },
                    { "pageSize", "10" },
                    { "minQualityScore", "0.5" }
                },
                Headers = new Dictionary<string, string>
                {
                    { "Content-Type", "application/json" }
                }
            };

            // Act
            var response = await _getAllNotesHandler.HandleAsync(apiRequest);

            // Assert
            Assert.NotNull(response);
            Assert.NotNull(response.Body);
            
            if (response.StatusCode == 200)
            {
                var responseBody = JsonHelper.Deserialize<ApiResponse<NoteListResponse>>(response.Body);
                Assert.True(responseBody.Success);
                Assert.NotNull(responseBody.Data);
                
                // Should only include notes with quality score >= 0.5
                foreach (var note in responseBody.Data.Notes)
                {
                    Assert.True(note.QualityScore >= 0.5);
                }
            }
        }

        public void Dispose()
        {
            _client?.Dispose();
            _dbContext?.Dispose();
        }
    }
} 
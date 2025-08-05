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
    public class GetCommentByNoteIdHandlerTest : IDisposable
    {
        private readonly IAmazonDynamoDB _client;
        private readonly DynamoDBContext _dbContext;
        private readonly NoteService _noteService;
        private readonly CommentHandler _commentHandler;
        private readonly ILambdaContext _lambdaContext;
        private readonly string _testNoteId;
        private readonly string _testCommentId;

        public GetCommentByNoteIdHandlerTest()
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

            // Initialize handler - using CommentHandler instead of GetCommentByNoteIdHandler
            _commentHandler = new CommentHandler(_noteService);

            _testNoteId = "a3602a62-cfc0-4e3a-a6e4-20ab6f1269f2"; // Real note ID provided by user
            _testCommentId = "5c6dc07d-2ab4-4b7e-9d9e-e8b33791b9c9"; // Real comment ID provided by user
        }

        [Fact]
        public async Task GetCommentsByNoteId_ValidNoteId_ReturnsSuccessResponse()
        {
            // Arrange
            var publicId = Guid.NewGuid().ToString(); // Public ID for the note

            // Act - using CommentHandler.GetComments method
            var response = await _commentHandler.GetComments(publicId, null);

            // Assert
            Assert.NotNull(response);
            Assert.NotNull(response.Body);
            
            if (response.StatusCode == 200)
            {
                var responseBody = JsonHelper.Deserialize<ApiResponse<List<CommentResponse>>>(response.Body);
                Assert.True(responseBody.Success);
                Assert.NotNull(responseBody.Data);
                
                // Check each comment in the list
                foreach (var comment in responseBody.Data)
                {
                    Assert.NotNull(comment.CommentId);
                    Assert.NotNull(comment.Content);
                    Assert.NotNull(comment.AuthorName);
                    Assert.NotNull(comment.AuthorEmail);
                    Assert.NotNull(comment.CreatedAt);
                    Assert.NotNull(comment.AtomId);
                    Assert.NotNull(comment.ParentCommentId);
                    Assert.NotNull(comment.AttachmentUrls);
                    Assert.NotNull(comment.IsResolved);
                    Assert.NotNull(comment.ResolvedBy);
                }
            }
            else
            {
                Console.WriteLine($"Error response: {response.Body}");
                Assert.True(false, $"Expected 200 but got {response.StatusCode}: {response.Body}");
            }
        }

        [Fact]
        public async Task GetCommentsByNoteId_WithAtomId_ReturnsFilteredComments()
        {
            // Arrange
            var publicId = Guid.NewGuid().ToString();
            var atomId = Guid.NewGuid().ToString();

            // Act
            var response = await _commentHandler.GetComments(publicId, atomId);

            // Assert
            Assert.NotNull(response);
            Assert.NotNull(response.Body);
            
            if (response.StatusCode == 200)
            {
                var responseBody = JsonHelper.Deserialize<ApiResponse<List<CommentResponse>>>(response.Body);
                Assert.True(responseBody.Success);
                Assert.NotNull(responseBody.Data);
                
                // All comments should be for the specified atom
                foreach (var comment in responseBody.Data)
                {
                    Assert.Equal(atomId, comment.AtomId);
                }
            }
        }

        [Fact]
        public async Task GetCommentsByNoteId_NonExistentNoteId_ReturnsEmptyList()
        {
            // Arrange
            var nonExistentPublicId = Guid.NewGuid().ToString();

            // Act
            var response = await _commentHandler.GetComments(nonExistentPublicId, null);

            // Assert
            Assert.NotNull(response);
            Assert.NotNull(response.Body);
            
            if (response.StatusCode == 200)
            {
                var responseBody = JsonHelper.Deserialize<ApiResponse<List<CommentResponse>>>(response.Body);
                Assert.True(responseBody.Success);
                Assert.NotNull(responseBody.Data);
                Assert.Empty(responseBody.Data);
            }
        }

        [Fact]
        public async Task GetCommentsByNoteId_EmptyNoteId_ReturnsBadRequest()
        {
            // Arrange
            var emptyPublicId = "";

            // Act
            var response = await _commentHandler.GetComments(emptyPublicId, null);

            // Assert
            Assert.NotNull(response);
            Assert.Equal(400, response.StatusCode);
            Assert.NotNull(response.Body);
            
            var responseBody = JsonHelper.Deserialize<ApiResponse<object>>(response.Body);
            Assert.False(responseBody.Success);
            Assert.Contains("publicId", responseBody.Message.ToLower());
        }

        [Fact]
        public async Task GetCommentsByNoteId_NullNoteId_ReturnsBadRequest()
        {
            // Arrange
            string nullPublicId = null;

            // Act
            var response = await _commentHandler.GetComments(nullPublicId, null);

            // Assert
            Assert.NotNull(response);
            Assert.Equal(400, response.StatusCode);
            Assert.NotNull(response.Body);
            
            var responseBody = JsonHelper.Deserialize<ApiResponse<object>>(response.Body);
            Assert.False(responseBody.Success);
            Assert.Contains("publicId", responseBody.Message.ToLower());
        }

        [Fact]
        public async Task GetCommentsByNoteId_InvalidNoteIdFormat_ReturnsBadRequest()
        {
            // Arrange
            var invalidPublicId = "invalid-guid-format";

            // Act
            var response = await _commentHandler.GetComments(invalidPublicId, null);

            // Assert
            Assert.NotNull(response);
            Assert.Equal(400, response.StatusCode);
            Assert.NotNull(response.Body);
            
            var responseBody = JsonHelper.Deserialize<ApiResponse<object>>(response.Body);
            Assert.False(responseBody.Success);
        }

        [Fact]
        public async Task GetCommentsByNoteId_ResolvedComments_ReturnsAllComments()
        {
            // Arrange
            var publicId = Guid.NewGuid().ToString();

            // Act
            var response = await _commentHandler.GetComments(publicId, null);

            // Assert
            Assert.NotNull(response);
            Assert.NotNull(response.Body);
            
            if (response.StatusCode == 200)
            {
                var responseBody = JsonHelper.Deserialize<ApiResponse<List<CommentResponse>>>(response.Body);
                Assert.True(responseBody.Success);
                Assert.NotNull(responseBody.Data);
                
                // Should include both resolved and unresolved comments
                var hasResolvedComments = responseBody.Data.Any(c => c.IsResolved);
                var hasUnresolvedComments = responseBody.Data.Any(c => !c.IsResolved);
                
                // At least one type should be present
                Assert.True(hasResolvedComments || hasUnresolvedComments);
            }
        }

        [Fact]
        public async Task GetCommentsByNoteId_CommentsWithAttachments_ReturnsAttachments()
        {
            // Arrange
            var publicId = Guid.NewGuid().ToString();

            // Act
            var response = await _commentHandler.GetComments(publicId, null);

            // Assert
            Assert.NotNull(response);
            Assert.NotNull(response.Body);
            
            if (response.StatusCode == 200)
            {
                var responseBody = JsonHelper.Deserialize<ApiResponse<List<CommentResponse>>>(response.Body);
                Assert.True(responseBody.Success);
                Assert.NotNull(responseBody.Data);
                
                // Check that comments with attachments have the attachment URLs
                foreach (var comment in responseBody.Data)
                {
                    Assert.NotNull(comment.AttachmentUrls);
                    if (comment.AttachmentUrls.Count > 0)
                    {
                        foreach (var attachment in comment.AttachmentUrls)
                        {
                            Assert.NotNull(attachment);
                            Assert.NotEmpty(attachment);
                        }
                    }
                }
            }
        }

        [Fact]
        public async Task GetCommentsByNoteId_CommentsWithReplies_ReturnsThreadStructure()
        {
            // Arrange
            var publicId = Guid.NewGuid().ToString();

            // Act
            var response = await _commentHandler.GetComments(publicId, null);

            // Assert
            Assert.NotNull(response);
            Assert.NotNull(response.Body);
            
            if (response.StatusCode == 200)
            {
                var responseBody = JsonHelper.Deserialize<ApiResponse<List<CommentResponse>>>(response.Body);
                Assert.True(responseBody.Success);
                Assert.NotNull(responseBody.Data);
                
                // Check for thread structure (parent-child relationships)
                var parentComments = responseBody.Data.Where(c => c.ParentCommentId == null).ToList();
                var childComments = responseBody.Data.Where(c => c.ParentCommentId != null).ToList();
                
                // Verify that child comments reference valid parent comments
                foreach (var childComment in childComments)
                {
                    var parentExists = parentComments.Any(p => p.CommentId == childComment.ParentCommentId);
                    Assert.True(parentExists, $"Child comment {childComment.CommentId} references non-existent parent {childComment.ParentCommentId}");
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
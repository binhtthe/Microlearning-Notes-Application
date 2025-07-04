using Amazon.Lambda.APIGatewayEvents;
using Amazon.Lambda.Core;
using Amazon.Lambda.TestUtilities;
using AtomManagementFunction.Handlers;
using AtomManagementFunction.Services;
using Common.Helpers;
using Common.Requests;
using Common.Responses;
using Moq;
using System.Text.Json;
using Xunit;
using static Common.Requests.AtomRequests;
using static Common.Responses.AtomResponses;

namespace AtomManagementFunction.Tests
{
    public class CreateAtomIntegrationTests
    {
        [Fact]
        public async Task CreateAtom_WithAllMetadata_ShouldSucceed()
        {
            // Arrange
            var mockAtomService = new Mock<AtomService>();
            var handler = new CreateAtomHandler(mockAtomService.Object);

            var createRequest = new CreateAtomRequest
            {
                UserId = "test-user-123",
                Title = "Test Atom with Metadata",
                Content = "This is a test atom with all metadata fields",
                Type = "concept",
                ImportanceScore = 4.5m,
                DifficultyScore = 3.2m,
                Tags = new List<string> { "test", "metadata", "integration" },
                NoteId = "source-note-456"
            };

            var expectedResponse = new CreateAtomResponse
            {
                Atom = new AtomResponse
                {
                    AtomId = "atom-123",
                    UserId = createRequest.UserId,
                    Title = createRequest.Title,
                    Content = createRequest.Content,
                    Type = createRequest.Type,
                    ImportanceScore = createRequest.ImportanceScore,
                    DifficultyScore = createRequest.DifficultyScore,
                    Tags = createRequest.Tags,
                    NoteId = createRequest.NoteId,
                    CreatedAt = DateTime.UtcNow,
                    UpdatedAt = null
                },
                Message = "Atom created successfully"
            };

            mockAtomService.Setup(s => s.CreateAtomAsync(It.IsAny<CreateAtomRequest>()))
                          .ReturnsAsync(expectedResponse);

            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                Body = JsonHelper.Serialize(createRequest),
                RequestContext = new APIGatewayHttpApiV2ProxyRequest.ProxyRequestContext
                {
                    Http = new APIGatewayHttpApiV2ProxyRequest.HttpDescription
                    {
                        Method = "POST",
                        Path = "/atoms"
                    }
                }
            };

            var context = new TestLambdaContext();

            // Act
            var response = await handler.HandleAsync(request, context);

            // Assert
            Assert.Equal(201, response.StatusCode);
            
            var responseBody = JsonHelper.Deserialize<CreateAtomResponse>(response.Body);
            Assert.NotNull(responseBody);
            Assert.NotNull(responseBody.Atom);
            Assert.Equal(createRequest.UserId, responseBody.Atom.UserId);
            Assert.Equal(createRequest.Title, responseBody.Atom.Title);
            Assert.Equal(createRequest.Content, responseBody.Atom.Content);
            Assert.Equal(createRequest.ImportanceScore, responseBody.Atom.ImportanceScore);
            Assert.Equal(createRequest.DifficultyScore, responseBody.Atom.DifficultyScore);
            Assert.Equal(createRequest.Tags, responseBody.Atom.Tags);
            Assert.Equal(createRequest.NoteId, responseBody.Atom.NoteId);

            // Verify the service was called with correct parameters
            mockAtomService.Verify(s => s.CreateAtomAsync(It.Is<CreateAtomRequest>(req =>
                req.UserId == createRequest.UserId &&
                req.Title == createRequest.Title &&
                req.Content == createRequest.Content &&
                req.ImportanceScore == createRequest.ImportanceScore &&
                req.DifficultyScore == createRequest.DifficultyScore &&
                req.Tags.SequenceEqual(createRequest.Tags) &&
                req.NoteId == createRequest.NoteId
            )), Times.Once);
        }

        [Fact]
        public async Task CreateAtom_WithMinimalData_ShouldSucceed()
        {
            // Arrange
            var mockAtomService = new Mock<AtomService>();
            var handler = new CreateAtomHandler(mockAtomService.Object);

            var createRequest = new CreateAtomRequest
            {
                UserId = "test-user-123",
                Content = "Minimal atom content"
            };

            var expectedResponse = new CreateAtomResponse
            {
                Atom = new AtomResponse
                {
                    AtomId = "atom-123",
                    UserId = createRequest.UserId,
                    Title = "Minimal atom content", // Generated from content
                    Content = createRequest.Content,
                    Type = "concept", // Default value
                    ImportanceScore = 3.0m, // Default value
                    DifficultyScore = 3.0m, // Default value
                    Tags = new List<string>(), // Default empty
                    NoteId = null, // No source note
                    CreatedAt = DateTime.UtcNow,
                    UpdatedAt = null
                },
                Message = "Atom created successfully"
            };

            mockAtomService.Setup(s => s.CreateAtomAsync(It.IsAny<CreateAtomRequest>()))
                          .ReturnsAsync(expectedResponse);

            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                Body = JsonHelper.Serialize(createRequest),
                RequestContext = new APIGatewayHttpApiV2ProxyRequest.ProxyRequestContext
                {
                    Http = new APIGatewayHttpApiV2ProxyRequest.HttpDescription
                    {
                        Method = "POST",
                        Path = "/atoms"
                    }
                }
            };

            var context = new TestLambdaContext();

            // Act
            var response = await handler.HandleAsync(request, context);

            // Assert
            Assert.Equal(201, response.StatusCode);
            
            var responseBody = JsonHelper.Deserialize<CreateAtomResponse>(response.Body);
            Assert.NotNull(responseBody);
            Assert.NotNull(responseBody.Atom);
            Assert.Equal(createRequest.UserId, responseBody.Atom.UserId);
            Assert.Equal(createRequest.Content, responseBody.Atom.Content);
            
            // Verify defaults are applied
            Assert.Equal("concept", responseBody.Atom.Type);
            Assert.Equal(3.0m, responseBody.Atom.ImportanceScore);
            Assert.Equal(3.0m, responseBody.Atom.DifficultyScore);
            Assert.Empty(responseBody.Atom.Tags);
            Assert.Null(responseBody.Atom.NoteId);
        }

        [Fact]
        public async Task CreateAtom_WithInvalidData_ShouldReturnBadRequest()
        {
            // Arrange
            var mockAtomService = new Mock<AtomService>();
            var handler = new CreateAtomHandler(mockAtomService.Object);

            var createRequest = new CreateAtomRequest
            {
                // Missing UserId and Content - should fail validation
                Title = "Test Atom"
            };

            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                Body = JsonHelper.Serialize(createRequest),
                RequestContext = new APIGatewayHttpApiV2ProxyRequest.ProxyRequestContext
                {
                    Http = new APIGatewayHttpApiV2ProxyRequest.HttpDescription
                    {
                        Method = "POST",
                        Path = "/atoms"
                    }
                }
            };

            var context = new TestLambdaContext();

            // Act
            var response = await handler.HandleAsync(request, context);

            // Assert
            Assert.Equal(400, response.StatusCode);
            
            var responseBody = JsonHelper.Deserialize<object>(response.Body);
            Assert.NotNull(responseBody);

            // Verify the service was not called
            mockAtomService.Verify(s => s.CreateAtomAsync(It.IsAny<CreateAtomRequest>()), Times.Never);
        }
    }
}

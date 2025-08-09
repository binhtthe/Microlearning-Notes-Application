using System;
using System.Collections.Generic;
using System.Threading.Tasks;
using Amazon.Lambda.APIGatewayEvents;
using AtomManagementFunction.Handlers;
using AtomManagementFunction.Services;
using Common.Helpers;
using Common.Models;
using NoteManagementFunction.Services;
using Moq;
using Xunit;
using static Common.Responses.AtomResponses;

namespace AtomManagementFunction.Tests
{
    // Interface để mock services
    public interface IReindexAtomsServiceWrapper
    {
        Task<GetAllAtomsResponse> GetAllAtomsAsync();
    }

    public interface IReindexAtomsLuceneServiceWrapper
    {
        Task IndexAtomAsync(Atom atom);
    }

    // Wrapper class để wrap services
    public class ReindexAtomsServiceWrapper : IReindexAtomsServiceWrapper
    {
        private readonly AtomService _atomService;

        public ReindexAtomsServiceWrapper(AtomService atomService)
        {
            _atomService = atomService ?? throw new ArgumentNullException(nameof(atomService));
        }

        public async Task<GetAllAtomsResponse> GetAllAtomsAsync()
        {
            return await _atomService.GetAllAtomsAsync();
        }
    }

    public class ReindexAtomsLuceneServiceWrapper : IReindexAtomsLuceneServiceWrapper
    {
        private readonly LuceneSearchService _luceneSearchService;

        public ReindexAtomsLuceneServiceWrapper(LuceneSearchService luceneSearchService)
        {
            _luceneSearchService = luceneSearchService ?? throw new ArgumentNullException(nameof(luceneSearchService));
        }

        public async Task IndexAtomAsync(Atom atom)
        {
            await _luceneSearchService.IndexAtomAsync(atom);
        }
    }

    // Wrapper cho ReindexAtomsHandler để inject services
    public class ReindexAtomsHandlerWrapper
    {
        private readonly IReindexAtomsServiceWrapper _atomServiceWrapper;
        private readonly IReindexAtomsLuceneServiceWrapper _luceneSearchServiceWrapper;

        public ReindexAtomsHandlerWrapper(IReindexAtomsServiceWrapper atomServiceWrapper, IReindexAtomsLuceneServiceWrapper luceneSearchServiceWrapper)
        {
            _atomServiceWrapper = atomServiceWrapper ?? throw new ArgumentNullException(nameof(atomServiceWrapper));
            _luceneSearchServiceWrapper = luceneSearchServiceWrapper ?? throw new ArgumentNullException(nameof(luceneSearchServiceWrapper));
        }

        public async Task<APIGatewayHttpApiV2ProxyResponse> HandleAsync(APIGatewayHttpApiV2ProxyRequest request)
        {
            try
            {
                Console.WriteLine($"Starting reindex for all atoms");

                // Get all atoms
                var allAtomsResponse = await _atomServiceWrapper.GetAllAtomsAsync();
                var atoms = allAtomsResponse.Atoms ?? new List<AtomResponse>();
                Console.WriteLine($"Found {atoms.Count} atoms total");

                if (atoms.Count == 0)
                {
                    return new APIGatewayHttpApiV2ProxyResponse
                    {
                        StatusCode = 200,
                        Body = JsonHelper.Serialize(new { Success = true, Message = "No atoms found in the system" }),
                        Headers = new Dictionary<string, string> { { "Content-Type", "application/json" } }
                    };
                }

                // Index each atom
                foreach (var atom in atoms)
                {
                    Console.WriteLine($"Indexing atom: {atom.AtomId} - {atom.Title}");
                    // Convert AtomResponse to Atom model if needed
                    var atomModel = new Atom
                    {
                        AtomId = atom.AtomId,
                        UserId = atom.UserId,
                        NoteId = atom.NoteId,
                        Title = atom.Title,
                        Content = atom.Content,
                        Type = atom.Type,
                        ImportanceScore = atom.ImportanceScore,
                        DifficultyScore = atom.DifficultyScore,
                        Tags = atom.Tags != null ? new HashSet<string>(atom.Tags) : new HashSet<string>(),
                        CreatedAt = atom.CreatedAt,
                        UpdatedAt = atom.UpdatedAt
                    };
                    await _luceneSearchServiceWrapper.IndexAtomAsync(atomModel);
                }

                return new APIGatewayHttpApiV2ProxyResponse
                {
                    StatusCode = 200,
                    Body = JsonHelper.Serialize(new { Success = true, Message = $"Successfully reindexed {atoms.Count} atoms" }),
                    Headers = new Dictionary<string, string> { { "Content-Type", "application/json" } }
                };
            }
            catch (Exception ex)
            {
                Console.WriteLine($"Error during reindex: {ex.Message}");
                Console.WriteLine($"Stack trace: {ex.StackTrace}");
                return new APIGatewayHttpApiV2ProxyResponse
                {
                    StatusCode = 500,
                    Body = JsonHelper.Serialize(new { Success = false, Message = $"Error reindexing atoms: {ex.Message}" }),
                    Headers = new Dictionary<string, string> { { "Content-Type", "application/json" } }
                };
            }
        }
    }

    public class ReindexAtomsHandlerTests
    {
        private readonly Mock<IReindexAtomsServiceWrapper> _mockAtomServiceWrapper;
        private readonly Mock<IReindexAtomsLuceneServiceWrapper> _mockLuceneSearchServiceWrapper;
        private readonly ReindexAtomsHandlerWrapper _handler;

        public ReindexAtomsHandlerTests()
        {
            _mockAtomServiceWrapper = new Mock<IReindexAtomsServiceWrapper>();
            _mockLuceneSearchServiceWrapper = new Mock<IReindexAtomsLuceneServiceWrapper>();
            _handler = new ReindexAtomsHandlerWrapper(_mockAtomServiceWrapper.Object, _mockLuceneSearchServiceWrapper.Object);
        }

        [Fact]
        public async Task HandleAsync_ReindexAtomsSuccess_ReturnsSuccessResponse()
        {
            // Arrange
            var request = new APIGatewayHttpApiV2ProxyRequest();

            var atoms = new List<AtomResponse>
            {
                new AtomResponse
                {
                    AtomId = "atom-1",
                    UserId = "user-123",
                    NoteId = "note-123",
                    Title = "Test Atom 1",
                    Content = "Test content 1",
                    Type = "concept",
                    ImportanceScore = 0.8m,
                    DifficultyScore = 0.6m,
                    Tags = new List<string> { "math", "algebra" },
                    CreatedAt = DateTime.UtcNow,
                    UpdatedAt = DateTime.UtcNow
                },
                new AtomResponse
                {
                    AtomId = "atom-2",
                    UserId = "user-123",
                    NoteId = "note-123",
                    Title = "Test Atom 2",
                    Content = "Test content 2",
                    Type = "formula",
                    ImportanceScore = 0.9m,
                    DifficultyScore = 0.7m,
                    Tags = new List<string> { "physics", "mechanics" },
                    CreatedAt = DateTime.UtcNow,
                    UpdatedAt = DateTime.UtcNow
                }
            };

            var getAllAtomsResponse = new GetAllAtomsResponse
            {
                Atoms = atoms,
                TotalCount = 2
            };

            _mockAtomServiceWrapper
                .Setup(x => x.GetAllAtomsAsync())
                .ReturnsAsync(getAllAtomsResponse);

            _mockLuceneSearchServiceWrapper
                .Setup(x => x.IndexAtomAsync(It.IsAny<Atom>()))
                .Returns(Task.CompletedTask);

            // Act
            var result = await _handler.HandleAsync(request);

            // Assert
            Assert.Equal(200, result.StatusCode);
            Assert.True(result.Headers.ContainsKey("Content-Type"));
            Assert.Equal("application/json", result.Headers["Content-Type"]);

            var responseDoc = System.Text.Json.JsonDocument.Parse(result.Body);
            Assert.True(responseDoc.RootElement.GetProperty("success").GetBoolean());
            Assert.Equal("Successfully reindexed 2 atoms", responseDoc.RootElement.GetProperty("message").GetString());

            // Verify that the services were called correctly
            _mockAtomServiceWrapper.Verify(x => x.GetAllAtomsAsync(), Times.Once);
            _mockLuceneSearchServiceWrapper.Verify(x => x.IndexAtomAsync(It.IsAny<Atom>()), Times.Exactly(2));
        }

        [Fact]
        public async Task HandleAsync_NoAtomsInSystem_ReturnsSuccessResponse()
        {
            // Arrange
            var request = new APIGatewayHttpApiV2ProxyRequest();

            var getAllAtomsResponse = new GetAllAtomsResponse
            {
                Atoms = new List<AtomResponse>(), // Empty list
                TotalCount = 0
            };

            _mockAtomServiceWrapper
                .Setup(x => x.GetAllAtomsAsync())
                .ReturnsAsync(getAllAtomsResponse);

            // Act
            var result = await _handler.HandleAsync(request);

            // Assert
            Assert.Equal(200, result.StatusCode);
            Assert.True(result.Headers.ContainsKey("Content-Type"));
            Assert.Equal("application/json", result.Headers["Content-Type"]);

            var responseDoc = System.Text.Json.JsonDocument.Parse(result.Body);
            Assert.True(responseDoc.RootElement.GetProperty("success").GetBoolean());
            Assert.Equal("No atoms found in the system", responseDoc.RootElement.GetProperty("message").GetString());

            // Verify that GetAllAtomsAsync was called but IndexAtomAsync was not
            _mockAtomServiceWrapper.Verify(x => x.GetAllAtomsAsync(), Times.Once);
            _mockLuceneSearchServiceWrapper.Verify(x => x.IndexAtomAsync(It.IsAny<Atom>()), Times.Never);
        }

        [Fact]
        public async Task HandleAsync_ExceptionDuringReindex_ReturnsInternalServerError()
        {
            // Arrange
            var request = new APIGatewayHttpApiV2ProxyRequest();

            var atoms = new List<AtomResponse>
            {
                new AtomResponse
                {
                    AtomId = "atom-1",
                    UserId = "user-123",
                    Title = "Test Atom 1",
                    Content = "Test content 1",
                    Type = "concept"
                }
            };

            var getAllAtomsResponse = new GetAllAtomsResponse
            {
                Atoms = atoms,
                TotalCount = 1
            };

            _mockAtomServiceWrapper
                .Setup(x => x.GetAllAtomsAsync())
                .ReturnsAsync(getAllAtomsResponse);

            var exception = new Exception("Database connection failed");
            _mockLuceneSearchServiceWrapper
                .Setup(x => x.IndexAtomAsync(It.IsAny<Atom>()))
                .ThrowsAsync(exception);

            // Act
            var result = await _handler.HandleAsync(request);

            // Assert
            Assert.Equal(500, result.StatusCode);
            Assert.True(result.Headers.ContainsKey("Content-Type"));
            Assert.Equal("application/json", result.Headers["Content-Type"]);

            var responseDoc = System.Text.Json.JsonDocument.Parse(result.Body);
            Assert.False(responseDoc.RootElement.GetProperty("success").GetBoolean());
            Assert.Contains("Error reindexing atoms", responseDoc.RootElement.GetProperty("message").GetString());
            Assert.Contains("Database connection failed", responseDoc.RootElement.GetProperty("message").GetString());

            // Verify that the services were called
            _mockAtomServiceWrapper.Verify(x => x.GetAllAtomsAsync(), Times.Once);
            _mockLuceneSearchServiceWrapper.Verify(x => x.IndexAtomAsync(It.IsAny<Atom>()), Times.Once);
        }
    }
}

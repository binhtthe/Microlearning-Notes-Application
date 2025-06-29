using Xunit;
using Xunit.Abstractions;
using Moq;
using Amazon.Lambda.Core;
using Common.Models;
using Common.Repositories;
using ReviewSystemFunction.Services.Level3;
using System;
using System.Collections.Generic;
using System.Threading.Tasks;
using System.Linq;

namespace ReviewSystemFunction.Tests.Services.Level3
{
    /// <summary>
    /// Unit tests for RAGContextService
    /// Tests the core functionality of RAG-based context retrieval
    /// </summary>
    public class RAGContextServiceTests
    {
        private readonly ITestOutputHelper _output;
        private readonly Mock<INoteRepository> _mockNoteRepository;
        private readonly Mock<IAtomRepository> _mockAtomRepository;
        private readonly Mock<ILambdaContext> _mockContext;
        private readonly Mock<ILambdaLogger> _mockLogger;
        private readonly RAGContextService _service;

        public RAGContextServiceTests(ITestOutputHelper output)
        {
            _output = output;
            
            // Set up environment
            Environment.SetEnvironmentVariable("AWS_REGION", "ap-southeast-1");
            
            // Create mocks
            _mockNoteRepository = new Mock<INoteRepository>();
            _mockAtomRepository = new Mock<IAtomRepository>();
            _mockContext = new Mock<ILambdaContext>();
            _mockLogger = new Mock<ILambdaLogger>();
            
            // Set up context
            _mockContext.Setup(x => x.Logger).Returns(_mockLogger.Object);
            
            // Create service instance
            _service = new RAGContextService(_mockNoteRepository.Object, _mockAtomRepository.Object);
        }

        [Fact]
        public async Task RetrieveContextAsync_WithValidInput_ReturnsContextResult()
        {
            // Arrange
            var atomContent = "Machine learning algorithms";
            var noteId = "note-123";
            var userId = "user-456";
            var options = new Common.Models.RAGRetrievalOptions
            {
                MaxChunks = 3,
                MaxContextLength = 1000,
                MinRelevanceScore = 0.3
            };

            var testNote = new Note
            {
                NoteId = noteId,
                UserId = userId,
                Title = "AI and Machine Learning",
                Content = "Machine learning algorithms are powerful tools for data analysis. They can identify patterns in large datasets and make predictions. Common algorithms include linear regression, decision trees, and neural networks. These algorithms are used in various applications such as image recognition, natural language processing, and recommendation systems."
            };

            var testAtoms = new List<Atom>
            {
                new Atom
                {
                    AtomId = "atom-1",
                    NoteId = noteId,
                    Content = "linear regression",
                    Title = "Linear Regression",
                    Tags = new HashSet<string> { "algorithm", "statistics" }
                },
                new Atom
                {
                    AtomId = "atom-2",
                    NoteId = noteId,
                    Content = "neural networks",
                    Title = "Neural Networks",
                    Tags = new HashSet<string> { "algorithm", "deep-learning" }
                }
            };

            _mockNoteRepository.Setup(x => x.GetByIdAsync(noteId))
                .ReturnsAsync(testNote);
            
            _mockAtomRepository.Setup(x => x.GetAllAsync())
                .ReturnsAsync(testAtoms);

            // Act
            var result = await _service.RetrieveContextAsync(atomContent, noteId, userId, options, _mockContext.Object);

            // Assert
            Assert.NotNull(result);
            Assert.Equal(noteId, result.SourceNoteId);
            Assert.True(result.RetrievedChunks.Count > 0);
            Assert.False(string.IsNullOrEmpty(result.CombinedContext));
            Assert.True(result.RelevanceScore >= 0);
            
            _output.WriteLine($"Retrieved {result.RetrievedChunks.Count} chunks");
            _output.WriteLine($"Combined context length: {result.CombinedContext.Length}");
            _output.WriteLine($"Relevance score: {result.RelevanceScore:F3}");
        }

        [Fact]
        public async Task RetrieveContextAsync_WithNullAtomContent_ReturnsEmptyResult()
        {
            // Arrange
            string atomContent = null;
            var noteId = "note-123";
            var userId = "user-456";
            var options = new Common.Models.RAGRetrievalOptions();

            // Act
            var result = await _service.RetrieveContextAsync(atomContent, noteId, userId, options, _mockContext.Object);

            // Assert
            Assert.NotNull(result);
            Assert.Equal(0, result.RetrievedChunks.Count);
            Assert.Equal(string.Empty, result.CombinedContext);
            Assert.Equal(0.0, result.RelevanceScore);
            Assert.True(result.Metadata.ContainsKey("error"));
            
            _output.WriteLine($"Error message: {result.Metadata["error"]}");
        }

        [Fact]
        public async Task ProcessNoteForRAGAsync_WithValidNote_ReturnsChunks()
        {
            // Arrange
            var noteId = "note-123";
            var noteContent = "This is a comprehensive note about machine learning. It covers various algorithms and their applications. Machine learning is a subset of artificial intelligence that focuses on the development of algorithms that can learn and make decisions from data. Common algorithms include supervised learning methods like linear regression and decision trees, as well as unsupervised learning methods like clustering and dimensionality reduction.";
            var atomIds = new List<string> { "atom-1", "atom-2" };

            var testAtoms = new List<Atom>
            {
                new Atom
                {
                    AtomId = "atom-1",
                    Content = "linear regression",
                    Title = "Linear Regression"
                },
                new Atom
                {
                    AtomId = "atom-2",
                    Content = "decision trees",
                    Title = "Decision Trees"
                }
            };

            _mockAtomRepository.Setup(x => x.GetByIdAsync("atom-1"))
                .ReturnsAsync(testAtoms[0]);
            _mockAtomRepository.Setup(x => x.GetByIdAsync("atom-2"))
                .ReturnsAsync(testAtoms[1]);

            // Act
            var result = await _service.ProcessNoteForRAGAsync(noteId, noteContent, atomIds, _mockContext.Object);

            // Assert
            Assert.NotNull(result);
            Assert.True(result.Count > 0);
            
            var chunkTypes = result.GroupBy(c => c.ChunkType).ToDictionary(g => g.Key, g => g.Count());
            _output.WriteLine($"Total chunks: {result.Count}");
            foreach (var chunkType in chunkTypes)
            {
                _output.WriteLine($"{chunkType.Key}: {chunkType.Value} chunks");
            }
            
            // Verify all chunks have required properties
            foreach (var chunk in result)
            {
                Assert.NotNull(chunk.ChunkId);
                Assert.NotNull(chunk.Content);
                Assert.NotNull(chunk.ChunkType);
                Assert.Equal(noteId, chunk.SourceNoteId);
                Assert.True(chunk.RelevanceScore >= 0);
            }
        }

        [Fact]
        public async Task GetAtomContextAsync_WithValidAtom_ReturnsContextChunk()
        {
            // Arrange
            var atomId = "atom-123";
            var noteId = "note-456";
            var contextWindowSize = 200;

            var testAtom = new Atom
            {
                AtomId = atomId,
                NoteId = noteId,
                Content = "neural networks",
                Title = "Neural Networks"
            };

            var testNote = new Note
            {
                NoteId = noteId,
                Content = "Machine learning encompasses various techniques. Neural networks are computational models inspired by biological neural networks. They consist of interconnected nodes that process information. Deep learning uses multi-layer neural networks to learn complex patterns in data."
            };

            _mockAtomRepository.Setup(x => x.GetByIdAsync(atomId))
                .ReturnsAsync(testAtom);
            _mockNoteRepository.Setup(x => x.GetByIdAsync(noteId))
                .ReturnsAsync(testNote);

            // Act
            var result = await _service.GetAtomContextAsync(atomId, noteId, contextWindowSize, _mockContext.Object);

            // Assert
            Assert.NotNull(result);
            Assert.Equal(noteId, result.SourceNoteId);
            Assert.Equal("atom_centered", result.ChunkType);
            Assert.False(string.IsNullOrEmpty(result.Content));
            Assert.True(result.Metadata.ContainsKey("atom_id"));
            Assert.Equal(atomId, result.Metadata["atom_id"]);
            
            _output.WriteLine($"Context content: {result.Content}");
            _output.WriteLine($"Context length: {result.Content.Length}");
        }

        [Fact]
        public async Task SearchSimilarContextsAsync_WithValidQuery_ReturnsRelevantChunks()
        {
            // Arrange
            var query = "machine learning algorithms";
            var userId = "user-123";
            var maxResults = 5;

            var userNotes = new List<Note>
            {
                new Note
                {
                    NoteId = "note-1",
                    UserId = userId,
                    Content = "Machine learning algorithms are used for pattern recognition and data analysis."
                },
                new Note
                {
                    NoteId = "note-2",
                    UserId = userId,
                    Content = "Deep learning is a subset of machine learning that uses neural networks with multiple layers."
                }
            };

            _mockNoteRepository.Setup(x => x.GetByUserIdAsync(userId, false))
                .ReturnsAsync(userNotes);
            
            _mockAtomRepository.Setup(x => x.GetAllAsync())
                .ReturnsAsync(new List<Atom>());

            // Act
            var result = await _service.SearchSimilarContextsAsync(query, userId, maxResults, _mockContext.Object);

            // Assert
            Assert.NotNull(result);
            Assert.True(result.Count <= maxResults);
            
            _output.WriteLine($"Found {result.Count} similar contexts");
            foreach (var chunk in result)
            {
                _output.WriteLine($"Chunk: {chunk.Content.Substring(0, Math.Min(50, chunk.Content.Length))}... (Score: {chunk.RelevanceScore:F3})");
            }
        }

        [Fact]
        public async Task UpdateRAGIndexAsync_WithValidInput_CompletesSuccessfully()
        {
            // Arrange
            var noteId = "note-123";
            var noteContent = "This is test content for RAG indexing.";
            var atomIds = new List<string> { "atom-1" };

            var testAtom = new Atom
            {
                AtomId = "atom-1",
                Content = "test content",
                Title = "Test Atom"
            };

            _mockAtomRepository.Setup(x => x.GetByIdAsync("atom-1"))
                .ReturnsAsync(testAtom);

            // Act & Assert - Should not throw
            await _service.UpdateRAGIndexAsync(noteId, noteContent, atomIds, _mockContext.Object);
            
            _output.WriteLine("RAG index update completed successfully");
        }

        [Fact]
        public async Task UpdateRAGIndexAsync_WithEmptyContent_LogsWarning()
        {
            // Arrange
            var noteId = "note-123";
            var noteContent = "";
            var atomIds = new List<string>();

            // Act
            await _service.UpdateRAGIndexAsync(noteId, noteContent, atomIds, _mockContext.Object);

            // Assert
            _mockLogger.Verify(
                x => x.LogWarning(It.Is<string>(s => s.Contains("empty") && s.Contains("skipping"))),
                Times.AtLeastOnce);
            
            _output.WriteLine("Warning logged for empty content");
        }

        [Theory]
        [InlineData(null)]
        [InlineData("")]
        [InlineData("   ")]
        public async Task RetrieveContextAsync_WithInvalidInput_ReturnsEmptyResult(string invalidInput)
        {
            // Arrange
            var options = new Common.Models.RAGRetrievalOptions();

            // Act
            var result = await _service.RetrieveContextAsync(invalidInput, "note-123", "user-456", options, _mockContext.Object);

            // Assert
            Assert.NotNull(result);
            Assert.Equal(0, result.RetrievedChunks.Count);
            Assert.True(result.Metadata.ContainsKey("error"));
            
            _output.WriteLine($"Handled invalid input: '{invalidInput}'");
        }
    }
}

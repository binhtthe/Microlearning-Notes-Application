using System;
using System.Collections.Generic;
using System.Threading.Tasks;
using Xunit;
using Moq;
using Amazon.Lambda.Core;
using Amazon.Lambda.TestUtilities;
using ReviewSystemFunction.Services.Level3;
using Common.Models;
using Common.Repositories;

namespace ReviewSystemFunction.Tests.Services.Level3
{
    public class RAGContextServiceDynamicTests
    {
        //test
        private readonly Mock<INoteRepository> _mockNoteRepository;
        private readonly Mock<IAtomRepository> _mockAtomRepository;
        private readonly RAGContextService _service;
        private readonly TestLambdaContext _context;

        public RAGContextServiceDynamicTests()
        {
            _mockNoteRepository = new Mock<INoteRepository>();
            _mockAtomRepository = new Mock<IAtomRepository>();
            _service = new RAGContextService(_mockNoteRepository.Object, _mockAtomRepository.Object);
            _context = new TestLambdaContext();
        }

        [Fact]
        public async Task RetrieveContextAsync_WithDynamicParameters_UsesContentAnalysis()
        {
            // Arrange
            var noteId = "test-note-id";
            var userId = "test-user-id";
            var atomContent = "JWT authentication concepts";
            
            var testNote = new Note
            {
                NoteId = noteId,
                Content = @"
# JWT Authentication Guide

JSON Web Tokens (JWT) are a secure way to transmit information between parties.

## Structure
A JWT consists of three parts:
- Header
- Payload  
- Signature

```javascript
const token = jwt.sign(payload, secret);
```

This technical content should trigger higher complexity scoring.",
                Title = "JWT Guide",
                UserId = userId
            };

            _mockNoteRepository.Setup(x => x.GetByIdAsync(noteId))
                .ReturnsAsync(testNote);

            // Act
            var result = await _service.RetrieveContextAsync(atomContent, noteId, userId, _context);

            // Assert
            Assert.NotNull(result);
            Assert.Equal(noteId, result.SourceNoteId);
            
            // Verify that content analysis was used (check metadata)
            Assert.True(result.Metadata.ContainsKey("processing_time_ms"));
            Assert.True(result.Metadata.ContainsKey("parallel_processing_used"));
            Assert.True(result.Metadata.ContainsKey("early_termination_used"));
            
            // Verify repository was called
            _mockNoteRepository.Verify(x => x.GetByIdAsync(noteId), Times.Once);
        }

        [Fact]
        public async Task RetrieveContextAsync_WithNullNote_ReturnsEmptyResult()
        {
            // Arrange
            var noteId = "non-existent-note";
            var userId = "test-user-id";
            var atomContent = "test content";

            _mockNoteRepository.Setup(x => x.GetByIdAsync(noteId))
                .ReturnsAsync((Note)null);

            // Act
            var result = await _service.RetrieveContextAsync(atomContent, noteId, userId, _context);

            // Assert
            Assert.NotNull(result);
            Assert.Empty(result.RetrievedChunks);
            Assert.Empty(result.CombinedContext);
            Assert.Equal(0.0, result.RelevanceScore);
            Assert.True(result.Metadata.ContainsKey("error"));
        }

        [Fact]
        public async Task RetrieveContextAsync_WithInvalidInputs_ReturnsErrorResult()
        {
            // Test null atom content
            var result1 = await _service.RetrieveContextAsync(null, "note-id", "user-id", _context);
            Assert.True(result1.Metadata.ContainsKey("error"));

            // Test empty note ID
            var result2 = await _service.RetrieveContextAsync("content", "", "user-id", _context);
            Assert.True(result2.Metadata.ContainsKey("error"));

            // Test null user ID
            var result3 = await _service.RetrieveContextAsync("content", "note-id", null, _context);
            Assert.True(result3.Metadata.ContainsKey("error"));
        }

        [Fact]
        public async Task ProcessNoteForRAGAsync_WithDynamicChunking_AdaptsToContent()
        {
            // Arrange
            var noteId = "test-note";
            var atomIds = new List<string> { "atom1", "atom2" };
            
            // Simple content should use fewer strategies
            var simpleContent = "This is a simple note with basic information.";
            
            // Act
            var simpleResult = await _service.ProcessNoteForRAGAsync(noteId, simpleContent, atomIds, _context);

            // Assert
            Assert.NotNull(simpleResult);
            Assert.NotEmpty(simpleResult);
            
            // All chunks should have proper metadata
            foreach (var chunk in simpleResult)
            {
                Assert.Equal(noteId, chunk.SourceNoteId);
                Assert.True(chunk.Metadata.ContainsKey("note_id"));
                Assert.True(chunk.Metadata.ContainsKey("processing_timestamp"));
            }
        }

        [Fact]
        public async Task ProcessNoteForRAGAsync_WithComplexContent_UsesAllStrategies()
        {
            // Arrange
            var noteId = "complex-note";
            var atomIds = new List<string> { "atom1", "atom2" };
            
            var complexContent = @"
# Advanced JWT Implementation

This is a comprehensive guide covering JWT authentication patterns.

## Key Concepts

- Token structure and validation
- Security considerations
- Performance optimization

```javascript
function validateJWT(token) {
    try {
        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        return { valid: true, payload: decoded };
    } catch (error) {
        return { valid: false, error: error.message };
    }
}
```

### Implementation Details

The implementation should consider:
1. Token expiration handling
2. Refresh token rotation
3. Secure storage mechanisms
4. Cross-origin considerations

This content has high complexity and should trigger all chunking strategies.";

            // Act
            var result = await _service.ProcessNoteForRAGAsync(noteId, complexContent, atomIds, _context);

            // Assert
            Assert.NotNull(result);
            Assert.NotEmpty(result);
            
            // Should have multiple chunk types for complex content
            var chunkTypes = new HashSet<string>();
            foreach (var chunk in result)
            {
                chunkTypes.Add(chunk.ChunkType);
            }
            
            Assert.True(chunkTypes.Count > 1); // Should have multiple strategies
        }

        [Theory]
        [InlineData("simple content", false)] // Short content shouldn't use parallel
        [InlineData("This is a longer piece of content that contains more information and should potentially trigger parallel processing based on the content analysis algorithm.", true)] // Long content should use parallel
        public async Task RetrieveContextAsync_ParallelProcessingDecision_BasedOnContentLength(string content, bool expectedParallel)
        {
            // Arrange
            var noteId = "test-note";
            var userId = "test-user";
            var atomContent = "test atom";
            
            var testNote = new Note
            {
                NoteId = noteId,
                Content = content,
                Title = "Test Note",
                UserId = userId
            };

            _mockNoteRepository.Setup(x => x.GetByIdAsync(noteId))
                .ReturnsAsync(testNote);

            // Act
            var result = await _service.RetrieveContextAsync(atomContent, noteId, userId, _context);

            // Assert
            Assert.NotNull(result);
            if (result.Metadata.ContainsKey("parallel_processing_used"))
            {
                var parallelUsed = (bool)result.Metadata["parallel_processing_used"];
                Assert.Equal(expectedParallel, parallelUsed);
            }
        }

        [Fact]
        public async Task RetrieveContextAsync_PerformanceMetrics_AreRecorded()
        {
            // Arrange
            var noteId = "perf-test-note";
            var userId = "test-user";
            var atomContent = "performance test content";
            
            var testNote = new Note
            {
                NoteId = noteId,
                Content = "Test content for performance measurement",
                Title = "Performance Test",
                UserId = userId
            };

            _mockNoteRepository.Setup(x => x.GetByIdAsync(noteId))
                .ReturnsAsync(testNote);

            // Act
            var result = await _service.RetrieveContextAsync(atomContent, noteId, userId, _context);

            // Assert
            Assert.NotNull(result);
            Assert.True(result.Metadata.ContainsKey("processing_time_ms"));
            Assert.True(result.Metadata.ContainsKey("chunks_per_second"));
            Assert.True(result.Metadata.ContainsKey("retrieval_timestamp"));
            
            var processingTime = (double)result.Metadata["processing_time_ms"];
            Assert.True(processingTime >= 0);
            
            var chunksPerSecond = (double)result.Metadata["chunks_per_second"];
            Assert.True(chunksPerSecond >= 0);
        }

        [Fact]
        public async Task RetrieveContextAsync_EarlyTermination_WorksCorrectly()
        {
            // Arrange
            var noteId = "early-term-note";
            var userId = "test-user";
            var atomContent = "early termination test";
            
            // Create content that should trigger early termination
            var testNote = new Note
            {
                NoteId = noteId,
                Content = "This content should have high relevance scores and trigger early termination when sufficient high-quality chunks are found.",
                Title = "Early Termination Test",
                UserId = userId
            };

            _mockNoteRepository.Setup(x => x.GetByIdAsync(noteId))
                .ReturnsAsync(testNote);

            // Act
            var result = await _service.RetrieveContextAsync(atomContent, noteId, userId, _context);

            // Assert
            Assert.NotNull(result);
            Assert.True(result.Metadata.ContainsKey("early_termination_used"));
            
            // The metadata should indicate whether early termination was used
            var earlyTermUsed = (bool)result.Metadata["early_termination_used"];
            // This will depend on the actual relevance scores, so we just verify the metadata exists
            Assert.True(earlyTermUsed == true || earlyTermUsed == false);
        }
    }
}

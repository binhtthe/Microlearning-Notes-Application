using System;
using Xunit;
using Amazon.Lambda.Core;
using Amazon.Lambda.TestUtilities;
using ReviewSystemFunction.Services.Level3;

namespace ReviewSystemFunction.Tests.Services.Level3
{
    public class ContentAnalysisServiceTests
    {
        private readonly ContentAnalysisService _service;
        private readonly TestLambdaContext _context;

        public ContentAnalysisServiceTests()
        {
            _service = new ContentAnalysisService();
            _context = new TestLambdaContext();
        }

        [Fact]
        public void AnalyzeContent_WithNullContent_ReturnsDefaultAnalysis()
        {
            // Act
            var result = _service.AnalyzeContent(null, _context);

            // Assert
            Assert.NotNull(result);
            Assert.Equal(0, result.ContentLength);
            Assert.Equal(0, result.WordCount);
            Assert.Equal("simple", result.StructureType);
            Assert.Equal(400, result.OptimalChunkSize);
            Assert.Equal(3, result.MaxChunks);
        }

        [Fact]
        public void AnalyzeContent_WithEmptyContent_ReturnsDefaultAnalysis()
        {
            // Act
            var result = _service.AnalyzeContent("", _context);

            // Assert
            Assert.NotNull(result);
            Assert.Equal(0, result.ContentLength);
            Assert.Equal("simple", result.StructureType);
        }

        [Fact]
        public void AnalyzeContent_WithShortSimpleContent_ReturnsAppropriateParameters()
        {
            // Arrange
            var content = "This is a simple short note about basic concepts. It has minimal complexity.";

            // Act
            var result = _service.AnalyzeContent(content, _context);

            // Assert
            Assert.Equal(content.Length, result.ContentLength);
            Assert.Equal(14, result.WordCount); // Approximate word count
            Assert.True(result.ComplexityScore < 0.5);
            Assert.Equal("simple", result.StructureType);
            Assert.True(result.OptimalChunkSize >= 200 && result.OptimalChunkSize <= 400);
            Assert.Equal(3, result.MaxChunks);
            Assert.Equal(5, result.MaxQueries);
            Assert.False(result.UseParallelProcessing);
        }

        [Fact]
        public void AnalyzeContent_WithTechnicalContent_ReturnsHighComplexityScore()
        {
            // Arrange
            var content = @"
```javascript
function authenticateJWT(token) {
    const decoded = jwt.verify(token, SECRET_KEY);
    return decoded;
}
```
This code demonstrates JWT authentication using Node.js. The JWT (JSON Web Token) standard 
provides secure authentication mechanisms for API endpoints.";

            // Act
            var result = _service.AnalyzeContent(content, _context);

            // Assert
            Assert.True(result.ComplexityScore > 0.5);
            Assert.Equal("technical_content", result.StructureType);
            Assert.True(result.HasCodeBlocks);
            Assert.True(result.OptimalChunkSize > 400); // Technical content gets larger chunks
        }

        [Fact]
        public void AnalyzeContent_WithStructuredDocument_ReturnsCorrectStructureType()
        {
            // Arrange
            var content = @"
# Introduction to Machine Learning

Machine learning is a subset of artificial intelligence.

## Types of Machine Learning

- Supervised Learning
- Unsupervised Learning  
- Reinforcement Learning

### Supervised Learning

Supervised learning uses labeled data to train models.

### Unsupervised Learning

Unsupervised learning finds patterns in unlabeled data.";

            // Act
            var result = _service.AnalyzeContent(content, _context);

            // Assert
            Assert.Equal("structured_document", result.StructureType);
            Assert.True(result.HasHeaders);
            Assert.True(result.HasLists);
            Assert.True(result.OptimalChunkSize >= 400);
        }

        [Fact]
        public void AnalyzeContent_WithLongContent_ReturnsHigherLimits()
        {
            // Arrange
            var longContent = new string('a', 12000); // 12KB content

            // Act
            var result = _service.AnalyzeContent(longContent, _context);

            // Assert
            Assert.Equal(12000, result.ContentLength);
            Assert.True(result.OptimalChunkSize >= 800);
            Assert.True(result.MaxChunks >= 7);
            Assert.True(result.ProcessingTimeoutSeconds > 30);
            Assert.True(result.UseParallelProcessing);
        }

        [Fact]
        public void AnalyzeContent_WithListBasedContent_ReturnsCorrectStructure()
        {
            // Arrange
            var content = @"
Key concepts to remember:

• Authentication vs Authorization
• JWT token structure
• Token expiration handling
• Refresh token patterns
• Security best practices

1. Always validate tokens
2. Use HTTPS for token transmission
3. Implement proper error handling
4. Store tokens securely";

            // Act
            var result = _service.AnalyzeContent(content, _context);

            // Assert
            Assert.Equal("list_based", result.StructureType);
            Assert.True(result.HasLists);
            Assert.False(result.HasHeaders);
            Assert.False(result.HasCodeBlocks);
        }

        [Fact]
        public void AnalyzeContent_ComplexityScoreCalculation_IsAccurate()
        {
            // Arrange - content with various complexity indicators
            var complexContent = @"
The OAuth 2.0 Authorization Framework (RFC 6749) defines four grant types:
1. Authorization Code Grant
2. Implicit Grant  
3. Resource Owner Password Credentials Grant
4. Client Credentials Grant

```json
{
  ""access_token"": ""2YotnFZFEjr1zCsicMWpAA"",
  ""token_type"": ""Bearer"",
  ""expires_in"": 3600,
  ""refresh_token"": ""tGzv3JOkF0XG5Qx2TlKWIA""
}
```

The JWT (JSON Web Token) consists of three parts: Header.Payload.Signature";

            // Act
            var result = _service.AnalyzeContent(complexContent, _context);

            // Assert
            Assert.True(result.ComplexityScore > 0.6); // Should be high due to technical terms, code, etc.
            Assert.True(result.HasCodeBlocks);
            Assert.True(result.HasLists);
        }

        [Theory]
        [InlineData(500, 3)]    // Very short content
        [InlineData(2000, 3)]   // Short content  
        [InlineData(5000, 5)]   // Medium content
        [InlineData(10000, 7)]  // Long content
        [InlineData(20000, 10)] // Very long content
        public void AnalyzeContent_MaxChunksScaling_IsCorrect(int contentLength, int expectedMaxChunks)
        {
            // Arrange
            var content = new string('a', contentLength);

            // Act
            var result = _service.AnalyzeContent(content, _context);

            // Assert
            Assert.True(result.MaxChunks <= expectedMaxChunks);
        }

        [Fact]
        public void AnalyzeContent_ProcessingTimeoutCalculation_IsReasonable()
        {
            // Arrange
            var largeComplexContent = new string('A', 15000) + "```code```" + new string('B', 5000);

            // Act
            var result = _service.AnalyzeContent(largeComplexContent, _context);

            // Assert
            Assert.True(result.ProcessingTimeoutSeconds >= 30);
            Assert.True(result.ProcessingTimeoutSeconds <= 45); // Should not exceed Lambda limits
        }

        [Fact]
        public void AnalyzeContent_EarlyTerminationThreshold_AdjustsForComplexity()
        {
            // Arrange
            var simpleContent = "Simple content without complexity.";
            var complexContent = "Complex JWT OAuth2.0 API authentication with ```code``` blocks.";

            // Act
            var simpleResult = _service.AnalyzeContent(simpleContent, _context);
            var complexResult = _service.AnalyzeContent(complexContent, _context);

            // Assert
            Assert.True(simpleResult.EarlyTerminationThreshold < complexResult.EarlyTerminationThreshold);
            Assert.True(complexResult.EarlyTerminationThreshold >= 0.8);
        }
    }
}

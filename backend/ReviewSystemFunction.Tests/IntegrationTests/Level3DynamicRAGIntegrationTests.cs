using System;
using System.Threading.Tasks;
using Xunit;
using Xunit.Abstractions;
using Moq;
using Amazon.Lambda.Core;
using Amazon.Lambda.TestUtilities;
using ReviewSystemFunction.Services.Level3;
using Common.Models;
using Common.Repositories;

namespace ReviewSystemFunction.Tests.IntegrationTests
{
    public class Level3DynamicRAGIntegrationTests
    {
        private readonly ITestOutputHelper _output;
        private readonly Mock<INoteRepository> _mockNoteRepository;
        private readonly Mock<IAtomRepository> _mockAtomRepository;
        private readonly TestLambdaContext _context;

        public Level3DynamicRAGIntegrationTests(ITestOutputHelper output)
        {
            _output = output;
            _mockNoteRepository = new Mock<INoteRepository>();
            _mockAtomRepository = new Mock<IAtomRepository>();
            _context = new TestLambdaContext();
            
            // Set AWS region for testing
            Environment.SetEnvironmentVariable("AWS_REGION", "ap-southeast-1");
        }

        [Fact]
        public async Task Level3QuestionGeneration_WithDynamicRAG_CompletesWithinTimeLimit()
        {
            // Arrange
            var ragService = new RAGContextService(_mockNoteRepository.Object, _mockAtomRepository.Object);
            var questionService = new Level3QuestionGenerationService(ragService);
            
            var atomId = "test-atom-id";
            var atomContent = "JWT authentication and token validation concepts";
            var noteId = "test-note-id";
            var userId = "test-user-id";
            
            var testNote = new Note
            {
                NoteId = noteId,
                Content = @"
# JWT Authentication Guide

JSON Web Tokens (JWT) are an open standard (RFC 7519) that defines a compact and self-contained way for securely transmitting information between parties as a JSON object.

## Key Components

### Header
The header typically consists of two parts: the type of the token (JWT) and the signing algorithm being used.

```json
{
  ""alg"": ""HS256"",
  ""typ"": ""JWT""
}
```

### Payload
The payload contains the claims. Claims are statements about an entity (typically, the user) and additional data.

```json
{
  ""sub"": ""1234567890"",
  ""name"": ""John Doe"",
  ""iat"": 1516239022,
  ""exp"": 1516242622
}
```

### Signature
To create the signature part you have to take the encoded header, the encoded payload, a secret, the algorithm specified in the header, and sign that.

## Security Considerations

- Always validate the token signature
- Check token expiration
- Validate the issuer and audience
- Use HTTPS for token transmission
- Store tokens securely
- Implement proper logout mechanisms

## Implementation Example

```javascript
const jwt = require('jsonwebtoken');

function generateToken(payload) {
    return jwt.sign(payload, process.env.JWT_SECRET, { expiresIn: '1h' });
}

function validateToken(token) {
    try {
        return jwt.verify(token, process.env.JWT_SECRET);
    } catch (error) {
        throw new Error('Invalid token');
    }
}
```

This comprehensive guide provides the foundation for implementing secure JWT authentication in modern web applications.",
                Title = "JWT Authentication Guide",
                UserId = userId
            };

            _mockNoteRepository.Setup(x => x.GetByIdAsync(noteId))
                .ReturnsAsync(testNote);

            var preferences = new Level3QuestionPreferences
            {
                LastQuestionType = "scenario",
                DifficultyLevel = "intermediate",
                IncludeRealWorldContext = true,
                RequireMultiStepSolution = false
            };

            // Act
            var startTime = DateTime.UtcNow;
            
            try
            {
                var result = await questionService.GenerateLevel3QuestionAsync(
                    atomId, atomContent, noteId, userId, preferences, _context);
                
                var endTime = DateTime.UtcNow;
                var totalTime = (endTime - startTime).TotalMilliseconds;

                // Assert
                _output.WriteLine($"[Level3 Generation] Total Time: {totalTime:F0}ms");
                _output.WriteLine($"[Level3 Generation] Question Type: {result?.QuestionType}");
                _output.WriteLine($"[Level3 Generation] Has Scenario: {!string.IsNullOrEmpty(result?.Scenario)}");
                
                Assert.NotNull(result);
                Assert.True(totalTime < 45000, $"Level 3 question generation took {totalTime}ms, should be < 45000ms");
                Assert.False(string.IsNullOrEmpty(result.QuestionId));
                Assert.False(string.IsNullOrEmpty(result.QuestionType));
                
                _output.WriteLine("✅ Level 3 question generation completed successfully within time limits");
            }
            catch (Exception ex)
            {
                var endTime = DateTime.UtcNow;
                var totalTime = (endTime - startTime).TotalMilliseconds;
                
                _output.WriteLine($"[Level3 Generation] Failed after {totalTime:F0}ms");
                _output.WriteLine($"[Level3 Generation] Error: {ex.Message}");
                
                // Even if it fails, it should fail quickly (not timeout)
                Assert.True(totalTime < 45000, $"Level 3 question generation failed after {totalTime}ms, should fail faster");
                
                // Re-throw to see the actual error in test results
                throw;
            }
        }

        [Theory]
        [InlineData(500, "Short content")]
        [InlineData(2000, "Medium content")]
        [InlineData(5000, "Long content")]
        [InlineData(10000, "Very long content")]
        public async Task Level3QuestionGeneration_WithVariousContentSizes_AdaptsPerformance(int contentLength, string description)
        {
            // Arrange
            var ragService = new RAGContextService(_mockNoteRepository.Object, _mockAtomRepository.Object);
            var questionService = new Level3QuestionGenerationService(ragService);
            
            var atomId = $"test-atom-{contentLength}";
            var atomContent = "Authentication and security concepts";
            var noteId = $"test-note-{contentLength}";
            var userId = "test-user";
            
            var content = GenerateContentOfLength(contentLength);
            var testNote = new Note
            {
                NoteId = noteId,
                Content = content,
                Title = description,
                UserId = userId
            };

            _mockNoteRepository.Setup(x => x.GetByIdAsync(noteId))
                .ReturnsAsync(testNote);

            var preferences = new Level3QuestionPreferences
            {
                LastQuestionType = "application",
                DifficultyLevel = "intermediate"
            };

            // Act
            var startTime = DateTime.UtcNow;
            
            try
            {
                var result = await questionService.GenerateLevel3QuestionAsync(
                    atomId, atomContent, noteId, userId, preferences, _context);
                
                var endTime = DateTime.UtcNow;
                var totalTime = (endTime - startTime).TotalMilliseconds;
                var maxExpectedTime = CalculateMaxExpectedTimeForGeneration(contentLength);

                // Assert
                _output.WriteLine($"[{description}] Content Length: {contentLength}, Time: {totalTime:F0}ms, Max Expected: {maxExpectedTime}ms");
                
                Assert.NotNull(result);
                Assert.True(totalTime < maxExpectedTime, 
                    $"{description} generation took {totalTime}ms, expected < {maxExpectedTime}ms");
                
                // Quality assertions
                Assert.False(string.IsNullOrEmpty(result.QuestionId));
                Assert.False(string.IsNullOrEmpty(result.QuestionType));
                
                _output.WriteLine($"✅ {description} generation completed successfully");
            }
            catch (Exception ex)
            {
                var endTime = DateTime.UtcNow;
                var totalTime = (endTime - startTime).TotalMilliseconds;
                
                _output.WriteLine($"❌ {description} generation failed after {totalTime:F0}ms: {ex.Message}");
                
                // Even failures should be reasonably fast
                Assert.True(totalTime < 45000, $"{description} generation failed too slowly: {totalTime}ms");
                
                throw;
            }
        }

        [Fact]
        public async Task RAGContextRetrieval_WithDynamicParameters_ProducesQualityResults()
        {
            // Arrange
            var ragService = new RAGContextService(_mockNoteRepository.Object, _mockAtomRepository.Object);
            
            var atomContent = "JWT token structure and validation";
            var noteId = "quality-test-note";
            var userId = "quality-test-user";
            
            var qualityContent = @"
# JWT Token Structure and Validation

## Token Components

A JWT consists of three parts separated by dots (.):
- Header: Contains metadata about the token
- Payload: Contains the claims (user data)
- Signature: Ensures token integrity

## Validation Process

1. **Signature Verification**: Verify the token hasn't been tampered with
2. **Expiration Check**: Ensure the token hasn't expired
3. **Issuer Validation**: Confirm the token was issued by a trusted source
4. **Audience Validation**: Check the token is intended for your application

## Security Best Practices

- Use strong signing algorithms (RS256 recommended over HS256)
- Keep tokens short-lived (15-30 minutes for access tokens)
- Implement refresh token rotation
- Store tokens securely (HttpOnly cookies for web apps)
- Validate all claims thoroughly
- Implement proper error handling

## Common Vulnerabilities

- **None Algorithm Attack**: Always validate the algorithm
- **Key Confusion**: Ensure proper key management
- **Token Sidejacking**: Use HTTPS and secure storage
- **Replay Attacks**: Implement proper expiration and nonce handling

This content provides comprehensive coverage of JWT validation concepts.";

            var testNote = new Note
            {
                NoteId = noteId,
                Content = qualityContent,
                Title = "JWT Validation Guide",
                UserId = userId
            };

            _mockNoteRepository.Setup(x => x.GetByIdAsync(noteId))
                .ReturnsAsync(testNote);

            // Act
            var result = await ragService.RetrieveContextAsync(atomContent, noteId, userId, _context);

            // Assert
            Assert.NotNull(result);
            
            _output.WriteLine($"[Quality Test] Chunks Retrieved: {result.RetrievedChunks.Count}");
            _output.WriteLine($"[Quality Test] Average Relevance: {result.RelevanceScore:F3}");
            _output.WriteLine($"[Quality Test] Combined Context Length: {result.CombinedContext.Length}");
            
            if (result.Metadata.ContainsKey("processing_time_ms"))
            {
                var processingTime = (double)result.Metadata["processing_time_ms"];
                _output.WriteLine($"[Quality Test] Processing Time: {processingTime:F0}ms");
                
                // Should complete reasonably quickly
                Assert.True(processingTime < 30000, $"RAG processing took {processingTime}ms, should be < 30000ms");
            }

            // Quality assertions
            if (result.RetrievedChunks.Count > 0)
            {
                Assert.True(result.RelevanceScore > 0.2, "Should have reasonable relevance score");
                Assert.True(result.CombinedContext.Length > 0, "Should have combined context");
                
                // Check that chunks contain relevant content
                var hasRelevantContent = result.CombinedContext.ToLower().Contains("jwt") || 
                                       result.CombinedContext.ToLower().Contains("token") ||
                                       result.CombinedContext.ToLower().Contains("validation");
                
                Assert.True(hasRelevantContent, "Combined context should contain relevant terms");
            }
            
            _output.WriteLine("✅ RAG context retrieval produced quality results");
        }

        private string GenerateContentOfLength(int targetLength)
        {
            var baseContent = @"
Authentication is a critical security process that verifies the identity of users, devices, or systems attempting to access resources. 
In modern web applications, various authentication mechanisms are employed to ensure secure access control.

JWT (JSON Web Token) authentication has become increasingly popular due to its stateless nature and scalability benefits. 
Unlike traditional session-based authentication, JWT tokens contain all necessary information within the token itself, 
eliminating the need for server-side session storage.

The token structure consists of three base64-encoded parts: header, payload, and signature. Each part serves a specific purpose 
in maintaining security and providing necessary information for authentication and authorization decisions.

Security considerations include proper token validation, secure storage mechanisms, appropriate expiration times, 
and protection against common vulnerabilities such as token hijacking and replay attacks.

Implementation best practices involve using strong cryptographic algorithms, implementing proper error handling, 
maintaining secure key management, and following industry standards for token lifecycle management.
";

            var result = "";
            while (result.Length < targetLength)
            {
                result += baseContent + "\n\n";
            }

            return result.Substring(0, Math.Min(result.Length, targetLength));
        }

        private long CalculateMaxExpectedTimeForGeneration(int contentLength)
        {
            // More generous limits for full question generation (includes RAG + AI generation)
            return contentLength switch
            {
                < 1000 => 15000,   // 15 seconds for short content
                < 3000 => 25000,   // 25 seconds for medium content
                < 8000 => 35000,   // 35 seconds for long content
                _ => 45000         // 45 seconds for very long content
            };
        }
    }
}

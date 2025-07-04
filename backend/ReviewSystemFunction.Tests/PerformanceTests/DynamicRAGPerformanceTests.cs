using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Threading.Tasks;
using Xunit;
using Xunit.Abstractions;
using Moq;
using Amazon.Lambda.Core;
using Amazon.Lambda.TestUtilities;
using ReviewSystemFunction.Services.Level3;
using Common.Models;
using Common.Repositories;

namespace ReviewSystemFunction.Tests.PerformanceTests
{
    public class DynamicRAGPerformanceTests
    {
        private readonly ITestOutputHelper _output;
        private readonly Mock<INoteRepository> _mockNoteRepository;
        private readonly Mock<IAtomRepository> _mockAtomRepository;
        private readonly RAGContextService _service;
        private readonly TestLambdaContext _context;

        public DynamicRAGPerformanceTests(ITestOutputHelper output)
        {
            _output = output;
            _mockNoteRepository = new Mock<INoteRepository>();
            _mockAtomRepository = new Mock<IAtomRepository>();
            _service = new RAGContextService(_mockNoteRepository.Object, _mockAtomRepository.Object);
            _context = new TestLambdaContext();
            
            // Set AWS region for testing
            Environment.SetEnvironmentVariable("AWS_REGION", "ap-southeast-1");
        }

        [Theory]
        [InlineData(500, "Short Note")]
        [InlineData(2000, "Medium Note")]
        [InlineData(5000, "Long Note")]
        [InlineData(10000, "Very Long Note")]
        [InlineData(20000, "Extremely Long Note")]
        public async Task RAGContextRetrieval_PerformanceScaling_WithDifferentContentSizes(int contentLength, string testName)
        {
            // Arrange
            var noteId = $"perf-test-{contentLength}";
            var userId = "perf-test-user";
            var atomContent = "JWT authentication and authorization concepts";
            
            var content = GenerateTestContent(contentLength);
            var testNote = new Note
            {
                NoteId = noteId,
                Content = content,
                Title = testName,
                UserId = userId
            };

            _mockNoteRepository.Setup(x => x.GetByIdAsync(noteId))
                .ReturnsAsync(testNote);

            // Act
            var stopwatch = Stopwatch.StartNew();
            var result = await _service.RetrieveContextAsync(atomContent, noteId, userId, _context);
            stopwatch.Stop();

            // Assert
            Assert.NotNull(result);
            
            var processingTime = stopwatch.ElapsedMilliseconds;
            var maxExpectedTime = CalculateMaxExpectedTime(contentLength);
            
            _output.WriteLine($"[{testName}] Content Length: {contentLength}, Processing Time: {processingTime}ms, Max Expected: {maxExpectedTime}ms");
            _output.WriteLine($"[{testName}] Chunks Retrieved: {result.RetrievedChunks.Count}, Relevance Score: {result.RelevanceScore:F3}");
            
            if (result.Metadata.ContainsKey("processing_time_ms"))
            {
                var internalTime = (double)result.Metadata["processing_time_ms"];
                _output.WriteLine($"[{testName}] Internal Processing Time: {internalTime:F0}ms");
            }
            
            if (result.Metadata.ContainsKey("parallel_processing_used"))
            {
                var parallelUsed = (bool)result.Metadata["parallel_processing_used"];
                _output.WriteLine($"[{testName}] Parallel Processing Used: {parallelUsed}");
            }

            // Performance assertion - should complete within expected time
            Assert.True(processingTime < maxExpectedTime, 
                $"Processing took {processingTime}ms, expected < {maxExpectedTime}ms for content length {contentLength}");
            
            // Quality assertion - should return meaningful results
            Assert.True(result.RetrievedChunks.Count > 0 || contentLength < 100, 
                "Should retrieve at least some chunks for non-trivial content");
        }

        [Fact]
        public async Task RAGContextRetrieval_ComplexTechnicalContent_PerformsWithinLimits()
        {
            // Arrange
            var noteId = "complex-tech-note";
            var userId = "tech-test-user";
            var atomContent = "JWT token validation and security";
            
            var complexContent = GenerateComplexTechnicalContent();
            var testNote = new Note
            {
                NoteId = noteId,
                Content = complexContent,
                Title = "Complex Technical Content",
                UserId = userId
            };

            _mockNoteRepository.Setup(x => x.GetByIdAsync(noteId))
                .ReturnsAsync(testNote);

            // Act
            var stopwatch = Stopwatch.StartNew();
            var result = await _service.RetrieveContextAsync(atomContent, noteId, userId, _context);
            stopwatch.Stop();

            // Assert
            var processingTime = stopwatch.ElapsedMilliseconds;
            
            _output.WriteLine($"[Complex Technical] Processing Time: {processingTime}ms");
            _output.WriteLine($"[Complex Technical] Content Length: {complexContent.Length}");
            _output.WriteLine($"[Complex Technical] Chunks Retrieved: {result.RetrievedChunks.Count}");
            _output.WriteLine($"[Complex Technical] Average Relevance: {result.RelevanceScore:F3}");
            
            // Should complete within 45 seconds (Lambda timeout buffer)
            Assert.True(processingTime < 45000, 
                $"Complex content processing took {processingTime}ms, should be < 45000ms");
            
            // Should produce high-quality results for technical content
            Assert.True(result.RelevanceScore > 0.3 || result.RetrievedChunks.Count == 0, 
                "Technical content should produce relevant chunks or no chunks if no match");
        }

        [Fact]
        public async Task ContentAnalysisService_PerformanceScaling_WithVariousContentTypes()
        {
            // Arrange
            var contentAnalysisService = new ContentAnalysisService();
            var testCases = new[]
            {
                ("Simple", GenerateSimpleContent(1000)),
                ("Technical", GenerateComplexTechnicalContent()),
                ("Structured", GenerateStructuredContent(2000)),
                ("List-based", GenerateListBasedContent(1500))
            };

            foreach (var (type, content) in testCases)
            {
                // Act
                var stopwatch = Stopwatch.StartNew();
                var analysis = contentAnalysisService.AnalyzeContent(content, _context);
                stopwatch.Stop();

                // Assert
                var analysisTime = stopwatch.ElapsedMilliseconds;
                
                _output.WriteLine($"[{type} Analysis] Time: {analysisTime}ms, Length: {content.Length}");
                _output.WriteLine($"[{type} Analysis] Complexity: {analysis.ComplexityScore:F3}, Structure: {analysis.StructureType}");
                _output.WriteLine($"[{type} Analysis] Optimal Chunk Size: {analysis.OptimalChunkSize}, Max Chunks: {analysis.MaxChunks}");
                
                // Content analysis should be very fast (< 100ms)
                Assert.True(analysisTime < 100, 
                    $"Content analysis for {type} took {analysisTime}ms, should be < 100ms");
                
                // Should produce reasonable parameters
                Assert.True(analysis.OptimalChunkSize >= 200 && analysis.OptimalChunkSize <= 1200);
                Assert.True(analysis.MaxChunks >= 3 && analysis.MaxChunks <= 10);
                Assert.True(analysis.ProcessingTimeoutSeconds >= 30 && analysis.ProcessingTimeoutSeconds <= 45);
            }
        }

        [Fact]
        public async Task RAGContextRetrieval_ParallelVsSequential_PerformanceComparison()
        {
            // This test would require access to internal methods to force parallel vs sequential
            // For now, we'll test that parallel processing is used appropriately
            
            // Arrange - Large content that should trigger parallel processing
            var noteId = "parallel-test-note";
            var userId = "parallel-test-user";
            var atomContent = "authentication and authorization patterns";
            
            var largeContent = GenerateTestContent(8000); // Should trigger parallel processing
            var testNote = new Note
            {
                NoteId = noteId,
                Content = largeContent,
                Title = "Parallel Processing Test",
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
                _output.WriteLine($"[Parallel Test] Parallel Processing Used: {parallelUsed}");
                _output.WriteLine($"[Parallel Test] Content Length: {largeContent.Length}");
                
                // Large content should use parallel processing
                Assert.True(parallelUsed, "Large content should trigger parallel processing");
            }
        }

        private string GenerateTestContent(int length)
        {
            var baseContent = @"
JWT (JSON Web Token) is a compact, URL-safe means of representing claims to be transferred between two parties. 
The claims in a JWT are encoded as a JSON object that is used as the payload of a JSON Web Signature (JWS) structure 
or as the plaintext of a JSON Web Encryption (JWE) structure, enabling the claims to be digitally signed or integrity 
protected with a Message Authentication Code (MAC) and/or encrypted.

Authentication vs Authorization:
- Authentication verifies who you are
- Authorization determines what you can access

Security considerations include token expiration, secure storage, and proper validation.
";

            var result = baseContent;
            while (result.Length < length)
            {
                result += " " + baseContent;
            }

            return result.Substring(0, Math.Min(result.Length, length));
        }

        private string GenerateComplexTechnicalContent()
        {
            return @"
# Advanced JWT Implementation Guide

## Overview
JSON Web Tokens (JWT) provide a stateless authentication mechanism for modern web applications.

## Token Structure
```javascript
// Header
{
  ""alg"": ""HS256"",
  ""typ"": ""JWT""
}

// Payload
{
  ""sub"": ""1234567890"",
  ""name"": ""John Doe"",
  ""iat"": 1516239022,
  ""exp"": 1516242622
}

// Signature
HMACSHA256(
  base64UrlEncode(header) + ""."" +
  base64UrlEncode(payload),
  secret)
```

## Implementation Patterns

### Token Validation
```csharp
public async Task<ClaimsPrincipal> ValidateTokenAsync(string token)
{
    var tokenHandler = new JwtSecurityTokenHandler();
    var validationParameters = new TokenValidationParameters
    {
        ValidateIssuerSigningKey = true,
        IssuerSigningKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(_secretKey)),
        ValidateIssuer = true,
        ValidIssuer = _issuer,
        ValidateAudience = true,
        ValidAudience = _audience,
        ValidateLifetime = true,
        ClockSkew = TimeSpan.Zero
    };

    try
    {
        var principal = tokenHandler.ValidateToken(token, validationParameters, out SecurityToken validatedToken);
        return principal;
    }
    catch (SecurityTokenException)
    {
        return null;
    }
}
```

### Refresh Token Pattern
The refresh token pattern involves:
1. Short-lived access tokens (15-30 minutes)
2. Long-lived refresh tokens (days/weeks)
3. Token rotation on refresh
4. Secure storage mechanisms

### Security Best Practices
- Use strong signing algorithms (RS256 recommended)
- Implement proper token expiration
- Store tokens securely (HttpOnly cookies for web)
- Validate all claims thoroughly
- Implement token blacklisting for logout
- Use HTTPS for all token transmission
- Implement rate limiting for token endpoints

## Performance Considerations
- Token size impacts request overhead
- Signature verification CPU cost
- Database lookups for blacklisted tokens
- Caching strategies for public keys

This comprehensive guide covers advanced JWT implementation patterns with security and performance considerations.";
        }

        private string GenerateStructuredContent(int minLength)
        {
            var content = @"
# Authentication Systems

## Introduction
Modern web applications require robust authentication mechanisms.

## Types of Authentication

### Password-based Authentication
Traditional username/password combinations.

### Multi-factor Authentication
- Something you know (password)
- Something you have (phone/token)
- Something you are (biometrics)

### Token-based Authentication
Stateless authentication using tokens.

## Implementation Strategies

### Session-based Authentication
Server maintains session state.

### JWT Authentication
Stateless token-based approach.

## Security Considerations

### Common Vulnerabilities
- Brute force attacks
- Session hijacking
- CSRF attacks
- XSS vulnerabilities

### Mitigation Strategies
- Rate limiting
- Secure session management
- CSRF tokens
- Content Security Policy
";

            while (content.Length < minLength)
            {
                content += "\n\n### Additional Section\nMore content about authentication and security patterns.";
            }

            return content;
        }

        private string GenerateListBasedContent(int minLength)
        {
            var content = @"
Authentication Checklist:

• Implement strong password policies
• Use HTTPS for all authentication endpoints
• Implement account lockout mechanisms
• Use secure session management
• Implement proper logout functionality
• Use CSRF protection
• Validate all input data
• Implement proper error handling
• Use secure password storage (hashing)
• Implement multi-factor authentication

Security Best Practices:

1. Never store passwords in plain text
2. Use bcrypt or similar for password hashing
3. Implement proper session timeout
4. Use secure cookies (HttpOnly, Secure flags)
5. Implement proper access controls
6. Log security events
7. Regular security audits
8. Keep dependencies updated
9. Implement rate limiting
10. Use security headers

Token Management:

- Generate cryptographically secure tokens
- Implement proper token expiration
- Use appropriate token storage
- Implement token refresh mechanisms
- Handle token revocation
- Monitor for token abuse
";

            while (content.Length < minLength)
            {
                content += "\n\n• Additional security consideration\n• Another important point to remember";
            }

            return content;
        }

        private string GenerateSimpleContent(int length)
        {
            var simple = "This is simple content about basic concepts. It contains straightforward information without complex technical details or special formatting. ";
            var result = "";
            
            while (result.Length < length)
            {
                result += simple;
            }
            
            return result.Substring(0, Math.Min(result.Length, length));
        }

        private long CalculateMaxExpectedTime(int contentLength)
        {
            // Dynamic timeout calculation based on content length
            // These are generous limits to account for test environment variability
            return contentLength switch
            {
                < 1000 => 5000,    // 5 seconds for short content
                < 3000 => 10000,   // 10 seconds for medium content
                < 8000 => 20000,   // 20 seconds for long content
                < 15000 => 30000,  // 30 seconds for very long content
                _ => 40000         // 40 seconds for extremely long content
            };
        }
    }
}

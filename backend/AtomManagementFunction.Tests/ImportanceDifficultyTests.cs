using System;
using System.Collections.Generic;
using System.Threading.Tasks;
using Amazon.Lambda.APIGatewayEvents;
using Amazon.Lambda.Core;
using AtomManagementFunction.Handlers;
using AtomManagementFunction.Services;
using Common.Helpers;
using Common.Models;
using Common.Repositories;
using Common.Requests;
using Common.Responses;
using Moq;
using Xunit;
using Xunit.Abstractions;

namespace AtomManagementFunction.Tests
{
    public class ImportanceDifficultyTests
    {
        private readonly ITestOutputHelper _output;

        public ImportanceDifficultyTests(ITestOutputHelper output)
        {
            _output = output;
            Environment.SetEnvironmentVariable("AWS_REGION", "ap-southeast-1");
        }

        [Fact]
        public async Task SaveExtractedAtoms_WithImportanceDifficultyScores_ShouldPreserveValues()
        {
            // Arrange
            _output.WriteLine("🧪 Testing SaveExtractedAtomsHandler with importance/difficulty scores");
            
            var mockAtomRepository = new Mock<IAtomRepository>();
            var atomService = new AtomService(mockAtomRepository.Object);
            var handler = new SaveExtractedAtomsHandler(atomService);

            // Create test atoms with various importance/difficulty scores
            var testAtoms = new List<AtomRequests.ExtractedAtomData>
            {
                new AtomRequests.ExtractedAtomData
                {
                    AtomId = Guid.NewGuid().ToString(),
                    Title = "Basic Concept",
                    Content = "This is a simple, fundamental concept",
                    Type = "concept",
                    ImportanceScore = 4.5m, // High importance
                    DifficultyScore = 2.1m, // Low difficulty
                    Tags = new List<string> { "basic", "fundamental" }
                },
                new AtomRequests.ExtractedAtomData
                {
                    AtomId = Guid.NewGuid().ToString(),
                    Title = "Advanced Algorithm",
                    Content = "Complex mathematical algorithm requiring deep understanding",
                    Type = "concept",
                    ImportanceScore = 3.7m, // Moderate importance
                    DifficultyScore = 4.8m, // High difficulty
                    Tags = new List<string> { "advanced", "algorithm", "mathematics" }
                },
                new AtomRequests.ExtractedAtomData
                {
                    AtomId = Guid.NewGuid().ToString(),
                    Title = "Minor Detail",
                    Content = "A small detail that's nice to know but not critical",
                    Type = "concept",
                    ImportanceScore = 1.3m, // Low importance
                    DifficultyScore = 1.9m, // Low difficulty
                    Tags = new List<string> { "detail", "optional" }
                }
            };

            var saveRequest = new AtomRequests.SaveExtractedAtomsRequest
            {
                UserId = "test-user-123",
                NoteId = "test-note-456",
                Atoms = testAtoms
            };

            // Mock successful atom creation in repository
            mockAtomRepository.Setup(r => r.CreateAsync(It.IsAny<Atom>()))
                .ReturnsAsync((Atom atom) => atom);

            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                Body = JsonHelper.Serialize(saveRequest),
                RequestContext = new APIGatewayHttpApiV2ProxyRequest.ProxyRequestContext
                {
                    Http = new APIGatewayHttpApiV2ProxyRequest.HttpDescription
                    {
                        Method = "POST",
                        Path = "/atoms/save-extracted"
                    }
                }
            };

            var mockContext = new Mock<ILambdaContext>();
            var mockLogger = new Mock<ILambdaLogger>();
            mockContext.Setup(c => c.Logger).Returns(mockLogger.Object);

            // Act
            var response = await handler.HandleAsync(request, mockContext.Object);

            // Assert
            _output.WriteLine($"📊 Response Status Code: {response.StatusCode}");
            Assert.Equal(200, response.StatusCode);

            var responseBody = JsonHelper.Deserialize<AtomResponses.SaveExtractedAtomsResponse>(response.Body);
            Assert.True(responseBody.Success);
            Assert.Equal(3, responseBody.TotalSaved);
            Assert.Equal(3, responseBody.SavedAtoms.Count);

            _output.WriteLine("✅ All atoms saved successfully");
            _output.WriteLine("🔍 Verifying importance/difficulty scores:");

            // Verify each atom was created with correct scores
            for (int i = 0; i < testAtoms.Count; i++)
            {
                var originalAtom = testAtoms[i];
                var savedAtom = responseBody.SavedAtoms[i];

                _output.WriteLine($"   {i + 1}. {originalAtom.Title}");
                _output.WriteLine($"      📈 Importance: {originalAtom.ImportanceScore} -> {savedAtom.ImportanceScore}");
                _output.WriteLine($"      🧠 Difficulty: {originalAtom.DifficultyScore} -> {savedAtom.DifficultyScore}");

                Assert.Equal(originalAtom.ImportanceScore, savedAtom.ImportanceScore);
                Assert.Equal(originalAtom.DifficultyScore, savedAtom.DifficultyScore);
            }

            // Verify the repository was called with correct parameters
            mockAtomRepository.Verify(r => r.CreateAsync(It.Is<Atom>(atom =>
                atom.ImportanceScore >= 1.0m && atom.ImportanceScore <= 5.0m &&
                atom.DifficultyScore >= 1.0m && atom.DifficultyScore <= 5.0m
            )), Times.Exactly(3));

            _output.WriteLine("✅ All importance/difficulty scores preserved correctly");
        }

        [Fact]
        public async Task SaveExtractedAtoms_WithMissingScores_ShouldUseDefaults()
        {
            // Arrange
            _output.WriteLine("🧪 Testing SaveExtractedAtomsHandler with missing importance/difficulty scores");
            
            var mockAtomRepository = new Mock<IAtomRepository>();
            var atomService = new AtomService(mockAtomRepository.Object);
            var handler = new SaveExtractedAtomsHandler(atomService);

            var testAtom = new AtomRequests.ExtractedAtomData
            {
                AtomId = Guid.NewGuid().ToString(),
                Title = "Atom Without Scores",
                Content = "This atom has no importance/difficulty scores",
                Type = "concept",
                // ImportanceScore and DifficultyScore are null
                Tags = new List<string> { "test" }
            };

            var saveRequest = new AtomRequests.SaveExtractedAtomsRequest
            {
                UserId = "test-user-123",
                NoteId = "test-note-456",
                Atoms = new List<AtomRequests.ExtractedAtomData> { testAtom }
            };

            // Mock successful atom creation in repository
            mockAtomRepository.Setup(r => r.CreateAsync(It.IsAny<Atom>()))
                .ReturnsAsync((Atom atom) => atom);

            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                Body = JsonHelper.Serialize(saveRequest),
                RequestContext = new APIGatewayHttpApiV2ProxyRequest.ProxyRequestContext
                {
                    Http = new APIGatewayHttpApiV2ProxyRequest.HttpDescription
                    {
                        Method = "POST",
                        Path = "/atoms/save-extracted"
                    }
                }
            };

            var mockContext = new Mock<ILambdaContext>();
            var mockLogger = new Mock<ILambdaLogger>();
            mockContext.Setup(c => c.Logger).Returns(mockLogger.Object);

            // Act
            var response = await handler.HandleAsync(request, mockContext.Object);

            // Assert
            Assert.Equal(200, response.StatusCode);

            var responseBody = JsonHelper.Deserialize<AtomResponses.SaveExtractedAtomsResponse>(response.Body);
            Assert.True(responseBody.Success);
            Assert.Equal(1, responseBody.TotalSaved);

            var savedAtom = responseBody.SavedAtoms[0];
            
            _output.WriteLine($"📊 Default scores applied:");
            _output.WriteLine($"   📈 Importance: {savedAtom.ImportanceScore} (expected: 3.0)");
            _output.WriteLine($"   🧠 Difficulty: {savedAtom.DifficultyScore} (expected: 3.0)");

            Assert.Equal(3.0m, savedAtom.ImportanceScore);
            Assert.Equal(3.0m, savedAtom.DifficultyScore);

            // Verify the repository was called with default values
            mockAtomRepository.Verify(r => r.CreateAsync(It.Is<Atom>(atom =>
                atom.ImportanceScore == 3.0m && atom.DifficultyScore == 3.0m
            )), Times.Once);

            _output.WriteLine("✅ Default scores (3.0) applied correctly for missing values");
        }

        [Theory]
        [InlineData(1.0, 1.0)]
        [InlineData(2.5, 3.7)]
        [InlineData(5.0, 5.0)]
        [InlineData(1.1, 4.9)]
        public async Task SaveExtractedAtoms_WithValidScoreRanges_ShouldSucceed(decimal importance, decimal difficulty)
        {
            // Arrange
            _output.WriteLine($"🧪 Testing valid score ranges: Importance={importance}, Difficulty={difficulty}");
            
            var mockAtomRepository = new Mock<IAtomRepository>();
            var atomService = new AtomService(mockAtomRepository.Object);
            var handler = new SaveExtractedAtomsHandler(atomService);

            var testAtom = new AtomRequests.ExtractedAtomData
            {
                AtomId = Guid.NewGuid().ToString(),
                Title = $"Test Atom {importance}-{difficulty}",
                Content = "Test content",
                Type = "concept",
                ImportanceScore = importance,
                DifficultyScore = difficulty,
                Tags = new List<string> { "test" }
            };

            var saveRequest = new AtomRequests.SaveExtractedAtomsRequest
            {
                UserId = "test-user-123",
                Atoms = new List<AtomRequests.ExtractedAtomData> { testAtom }
            };

            mockAtomRepository.Setup(r => r.CreateAsync(It.IsAny<Atom>()))
                .ReturnsAsync((Atom atom) => atom);

            var request = new APIGatewayHttpApiV2ProxyRequest
            {
                Body = JsonHelper.Serialize(saveRequest)
            };

            var mockContext = new Mock<ILambdaContext>();
            mockContext.Setup(c => c.Logger).Returns(new Mock<ILambdaLogger>().Object);

            // Act
            var response = await handler.HandleAsync(request, mockContext.Object);

            // Assert
            Assert.Equal(200, response.StatusCode);

            var responseBody = JsonHelper.Deserialize<AtomResponses.SaveExtractedAtomsResponse>(response.Body);
            Assert.True(responseBody.Success);

            _output.WriteLine($"✅ Valid scores {importance}/{difficulty} processed successfully");
        }
    }
}

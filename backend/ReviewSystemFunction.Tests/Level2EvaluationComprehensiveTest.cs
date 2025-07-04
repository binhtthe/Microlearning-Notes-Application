using Amazon.Lambda.Core;
using Amazon.Lambda.TestUtilities;
using Common.Responses;
using Microsoft.Extensions.Logging;
using Moq;
using ReviewSystemFunction.Services.Level2;
using System;
using System.Collections.Generic;
using System.Threading.Tasks;
using Xunit;
using Xunit.Abstractions;

namespace ReviewSystemFunction.Tests
{
    /// <summary>
    /// Comprehensive test suite for Level 2 evaluation system
    /// Tests embedding similarity and OpenAI evaluation with various response qualities
    /// </summary>
    public class Level2EvaluationComprehensiveTest
    {
        private readonly ITestOutputHelper _output;
        private readonly Mock<ILambdaContext> _mockContext;

        // Sample atom content for testing
        private readonly string _sampleAtomContent = @"Machine Learning is a subset of artificial intelligence (AI) that enables computers to learn and make decisions from data without being explicitly programmed for every task. It uses algorithms to identify patterns in large datasets and make predictions or decisions based on those patterns. There are three main types of machine learning: supervised learning (using labeled data), unsupervised learning (finding patterns in unlabeled data), and reinforcement learning (learning through trial and error with rewards). Machine learning is widely used in applications like recommendation systems, image recognition, natural language processing, and autonomous vehicles.";

        private readonly List<string> _sampleKeyConcepts = new List<string>
        {
            "Machine Learning", "artificial intelligence", "algorithms", "patterns", "data", 
            "supervised learning", "unsupervised learning", "reinforcement learning", 
            "predictions", "datasets"
        };

        public Level2EvaluationComprehensiveTest(ITestOutputHelper output)
        {
            _output = output;
            _mockContext = new Mock<ILambdaContext>();
            
            // Setup mock logger
            var mockLogger = new Mock<ILambdaLogger>();
            mockLogger.Setup(x => x.LogInformation(It.IsAny<string>()))
                     .Callback<string>(message => _output.WriteLine($"[INFO] {message}"));
            mockLogger.Setup(x => x.LogError(It.IsAny<string>()))
                     .Callback<string>(message => _output.WriteLine($"[ERROR] {message}"));
            mockLogger.Setup(x => x.LogWarning(It.IsAny<string>()))
                     .Callback<string>(message => _output.WriteLine($"[WARN] {message}"));
            
            _mockContext.Setup(x => x.Logger).Returns(mockLogger.Object);
            
            // Set AWS region for Lambda context
            Environment.SetEnvironmentVariable("AWS_REGION", "ap-southeast-1");
        }

        [Fact]
        public async Task Level2Evaluation_ComprehensiveQualityTest_ShouldEvaluateCorrectly()
        {
            // Skip test if no OpenAI API key is available
            var apiKey = Environment.GetEnvironmentVariable("OPENAI_API_KEY");
            if (string.IsNullOrEmpty(apiKey))
            {
                _output.WriteLine("⚠️ SKIPPED: OPENAI_API_KEY environment variable not set");
                return;
            }

            var service = new Level2OpenAIEvaluationService();
            var question = new Level2QuestionResponse
            {
                AtomId = "ml-basics-test",
                NoteParagraph = _sampleAtomContent,
                KeyConcepts = _sampleKeyConcepts
            };

            _output.WriteLine("🧪 COMPREHENSIVE LEVEL 2 EVALUATION TEST");
            _output.WriteLine(new string('=', 60));
            _output.WriteLine($"📝 Original Content: {_sampleAtomContent.Substring(0, 100)}...");
            _output.WriteLine($"🔑 Key Concepts: {string.Join(", ", _sampleKeyConcepts)}");
            _output.WriteLine("");

            // Test cases with expected score ranges
            var testCases = new[]
            {
                new {
                    Name = "EXCELLENT Response (90-100%)",
                    Response = "Machine Learning is a branch of artificial intelligence that allows computers to automatically learn and improve from data without being explicitly programmed for each specific task. It works by using sophisticated algorithms to analyze large datasets, identify meaningful patterns, and make accurate predictions or decisions. The field encompasses three primary approaches: supervised learning, which uses labeled training data to learn relationships; unsupervised learning, which discovers hidden patterns in unlabeled data; and reinforcement learning, which learns optimal actions through trial and error with reward feedback. These techniques power many modern applications including personalized recommendation engines, computer vision systems, natural language understanding, and self-driving cars.",
                    ExpectedMinScore = 85,
                    ExpectedMaxScore = 100,
                    ExpectedLevel = Level2EvaluationLevel.Excellent
                },
                new {
                    Name = "GOOD Response (70-89%)",
                    Response = "Machine Learning is part of AI that helps computers learn from data automatically. It uses algorithms to find patterns in datasets and make predictions. There are three main types: supervised learning uses labeled data, unsupervised learning finds patterns without labels, and reinforcement learning learns through rewards. It's used in recommendation systems, image recognition, and self-driving cars.",
                    ExpectedMinScore = 65,
                    ExpectedMaxScore = 89,
                    ExpectedLevel = Level2EvaluationLevel.Good
                },
                new {
                    Name = "SATISFACTORY Response (50-69%)",
                    Response = "Machine learning is when computers learn from data. It uses algorithms to find patterns and make predictions. There are different types like supervised and unsupervised learning. It's used in many applications like recommendations and image recognition.",
                    ExpectedMinScore = 45,
                    ExpectedMaxScore = 75,
                    ExpectedLevel = Level2EvaluationLevel.NeedsImprovement
                },
                new {
                    Name = "BASIC Response (30-49%)",
                    Response = "Machine learning is about computers learning from data. It finds patterns and makes predictions. It's used in different applications.",
                    ExpectedMinScore = 25,
                    ExpectedMaxScore = 55,
                    ExpectedLevel = Level2EvaluationLevel.NeedsImprovement
                },
                new {
                    Name = "POOR Response (10-29%)",
                    Response = "Machine learning is when computers do things with data. It's used in technology.",
                    ExpectedMinScore = 5,
                    ExpectedMaxScore = 35,
                    ExpectedLevel = Level2EvaluationLevel.Inadequate
                },
                new {
                    Name = "IRRELEVANT Response (0-15%)",
                    Response = "I like cats and dogs. They are fluffy animals that make good pets. Cats like to sleep and dogs like to play fetch.",
                    ExpectedMinScore = 0,
                    ExpectedMaxScore = 20,
                    ExpectedLevel = Level2EvaluationLevel.Inadequate
                },
                new {
                    Name = "PARTIALLY CORRECT Response (40-60%)",
                    Response = "Machine learning is artificial intelligence that learns from data using algorithms. It can make predictions and is used in recommendation systems.",
                    ExpectedMinScore = 35,
                    ExpectedMaxScore = 65,
                    ExpectedLevel = Level2EvaluationLevel.NeedsImprovement
                },
                new {
                    Name = "TECHNICAL BUT INCOMPLETE Response (55-75%)",
                    Response = "Machine Learning utilizes statistical algorithms to process datasets and extract patterns for predictive modeling. It includes supervised learning with labeled training data and unsupervised learning for pattern discovery.",
                    ExpectedMinScore = 50,
                    ExpectedMaxScore = 80,
                    ExpectedLevel = Level2EvaluationLevel.Good
                }
            };

            var results = new List<dynamic>();

            foreach (var testCase in testCases)
            {
                _output.WriteLine($"\n🔍 Testing: {testCase.Name}");
                _output.WriteLine($"📝 Response: {testCase.Response}");
                _output.WriteLine($"🎯 Expected Score Range: {testCase.ExpectedMinScore}-{testCase.ExpectedMaxScore}%");
                _output.WriteLine($"📊 Expected Level: {testCase.ExpectedLevel}");

                // Act
                var result = await service.EvaluateLevel2ResponseAsync(question, testCase.Response, _mockContext.Object);

                // Log results
                _output.WriteLine($"✅ Actual Score: {result.Score}%");
                _output.WriteLine($"📈 Actual Level: {result.EvaluationLevel}");
                _output.WriteLine($"🔗 Semantic Similarity: {result.SemanticSimilarity:F3}");
                _output.WriteLine($"📋 Concept Coverage: {result.ConceptCoverage:F3}");
                _output.WriteLine($"💬 Feedback: {result.Feedback}");
                _output.WriteLine($"✅ Identified Concepts: {string.Join(", ", result.IdentifiedConcepts)}");
                _output.WriteLine($"❌ Missing Concepts: {string.Join(", ", result.MissingConcepts)}");

                // Store results for analysis
                results.Add(new {
                    TestCase = testCase.Name,
                    ExpectedMin = testCase.ExpectedMinScore,
                    ExpectedMax = testCase.ExpectedMaxScore,
                    ActualScore = result.Score,
                    ExpectedLevel = testCase.ExpectedLevel,
                    ActualLevel = result.EvaluationLevel,
                    SemanticSimilarity = result.SemanticSimilarity,
                    ConceptCoverage = result.ConceptCoverage,
                    IsWithinRange = result.Score >= testCase.ExpectedMinScore && result.Score <= testCase.ExpectedMaxScore
                });

                // Assertions
                Assert.NotNull(result);
                Assert.True(result.Score >= 0 && result.Score <= 100, $"Score should be 0-100, got {result.Score}");
                Assert.True(result.SemanticSimilarity >= 0 && result.SemanticSimilarity <= 1, $"Semantic similarity should be 0-1, got {result.SemanticSimilarity}");
                Assert.True(result.ConceptCoverage >= 0 && result.ConceptCoverage <= 1, $"Concept coverage should be 0-1, got {result.ConceptCoverage}");
                
                // Check if score is within reasonable range (allow some flexibility for AI variability)
                var isReasonable = result.Score >= (testCase.ExpectedMinScore - 15) && result.Score <= (testCase.ExpectedMaxScore + 15);
                Assert.True(isReasonable, $"Score {result.Score}% should be roughly within {testCase.ExpectedMinScore}-{testCase.ExpectedMaxScore}% range (±15% tolerance)");

                _output.WriteLine($"✅ Score within reasonable range: {isReasonable}");
                _output.WriteLine(new string('─', 50));
            }

            // Summary analysis
            _output.WriteLine("\n📊 COMPREHENSIVE TEST SUMMARY");
            _output.WriteLine(new string('=', 60));
            
            var withinRange = 0;
            var correctLevel = 0;
            
            foreach (var result in results)
            {
                if (result.IsWithinRange) withinRange++;
                if (result.ActualLevel == result.ExpectedLevel) correctLevel++;
                
                _output.WriteLine($"{result.TestCase}: {result.ActualScore}% (Expected: {result.ExpectedMin}-{result.ExpectedMax}%) - {(result.IsWithinRange ? "✅" : "❌")}");
            }
            
            _output.WriteLine($"\n📈 Results Summary:");
            _output.WriteLine($"   • Scores within expected range: {withinRange}/{results.Count} ({(double)withinRange/results.Count*100:F1}%)");
            _output.WriteLine($"   • Evaluation levels correct: {correctLevel}/{results.Count} ({(double)correctLevel/results.Count*100:F1}%)");
            
            // Overall test should pass if most results are reasonable
            Assert.True(withinRange >= results.Count * 0.6, $"At least 60% of test cases should have scores within expected ranges, got {withinRange}/{results.Count}");
            
            _output.WriteLine("\n🎉 COMPREHENSIVE LEVEL 2 EVALUATION TEST COMPLETED!");
        }

        [Fact]
        public async Task Level2Evaluation_CompareOpenAIvsPythonLambda_ShouldShowDifferences()
        {
            // Skip test if no OpenAI API key is available
            var apiKey = Environment.GetEnvironmentVariable("OPENAI_API_KEY");
            if (string.IsNullOrEmpty(apiKey))
            {
                _output.WriteLine("⚠️ SKIPPED: OPENAI_API_KEY environment variable not set");
                return;
            }

            var openAIService = new Level2OpenAIEvaluationService();
            var pythonService = new Level2EvaluationService(); // Python Lambda service

            var question = new Level2QuestionResponse
            {
                AtomId = "comparison-test",
                NoteParagraph = _sampleAtomContent,
                KeyConcepts = _sampleKeyConcepts
            };

            _output.WriteLine("🔬 COMPARISON TEST: OpenAI vs Python Lambda Evaluation");
            _output.WriteLine(new string('=', 70));

            var testResponses = new[]
            {
                new {
                    Name = "Excellent Response",
                    Response = "Machine Learning is a sophisticated branch of artificial intelligence that enables computers to automatically learn patterns from data and make intelligent decisions without explicit programming. It employs various algorithms to analyze datasets, identify meaningful relationships, and generate accurate predictions. The three main paradigms are supervised learning (using labeled training data), unsupervised learning (discovering hidden patterns), and reinforcement learning (learning through trial and error with reward systems). These techniques are fundamental to modern applications like recommendation engines, computer vision, natural language processing, and autonomous systems."
                },
                new {
                    Name = "Good Response",
                    Response = "Machine learning is part of AI that helps computers learn from data. It uses algorithms to find patterns and make predictions. There are three types: supervised learning with labeled data, unsupervised learning without labels, and reinforcement learning with rewards. It's used in recommendations, image recognition, and self-driving cars."
                },
                new {
                    Name = "Poor Response",
                    Response = "Machine learning is when computers do stuff with data. It's used in technology and apps."
                }
            };

            foreach (var testResponse in testResponses)
            {
                _output.WriteLine($"\n🧪 Testing: {testResponse.Name}");
                _output.WriteLine($"📝 Response: {testResponse.Response}");
                _output.WriteLine("");

                try
                {
                    // Test OpenAI service
                    var openAIResult = await openAIService.EvaluateLevel2ResponseAsync(question, testResponse.Response, _mockContext.Object);

                    _output.WriteLine("🤖 OpenAI Evaluation:");
                    _output.WriteLine($"   📊 Score: {openAIResult.Score}%");
                    _output.WriteLine($"   📈 Level: {openAIResult.EvaluationLevel}");
                    _output.WriteLine($"   🔗 Semantic Similarity: {openAIResult.SemanticSimilarity:F3}");
                    _output.WriteLine($"   📋 Concept Coverage: {openAIResult.ConceptCoverage:F3}");
                    _output.WriteLine($"   💬 Feedback: {openAIResult.Feedback}");
                    _output.WriteLine($"   ✅ Identified: {string.Join(", ", openAIResult.IdentifiedConcepts)}");
                    _output.WriteLine($"   ❌ Missing: {string.Join(", ", openAIResult.MissingConcepts)}");

                    try
                    {
                        // Test Python Lambda service (may fail if not configured)
                        var pythonResult = await pythonService.EvaluateLevel2ResponseAsync(question, testResponse.Response, _mockContext.Object);

                        _output.WriteLine("\n🐍 Python Lambda Evaluation:");
                        _output.WriteLine($"   📊 Score: {pythonResult.Score}%");
                        _output.WriteLine($"   📈 Level: {pythonResult.EvaluationLevel}");
                        _output.WriteLine($"   🔗 Semantic Similarity: {pythonResult.SemanticSimilarity:F3}");
                        _output.WriteLine($"   📋 Concept Coverage: {pythonResult.ConceptCoverage:F3}");
                        _output.WriteLine($"   💬 Feedback: {pythonResult.Feedback}");

                        // Compare results
                        var scoreDiff = Math.Abs(openAIResult.Score - pythonResult.Score);
                        var similarityDiff = Math.Abs(openAIResult.SemanticSimilarity - pythonResult.SemanticSimilarity);

                        _output.WriteLine("\n📊 Comparison:");
                        _output.WriteLine($"   🔢 Score Difference: {scoreDiff}%");
                        _output.WriteLine($"   🔗 Similarity Difference: {similarityDiff:F3}");
                        _output.WriteLine($"   📈 Level Match: {(openAIResult.EvaluationLevel == pythonResult.EvaluationLevel ? "✅ Yes" : "❌ No")}");
                    }
                    catch (Exception ex)
                    {
                        _output.WriteLine($"\n🐍 Python Lambda Evaluation: ❌ Failed - {ex.Message}");
                        _output.WriteLine("   (This is expected if Python Lambda is not configured)");
                    }
                }
                catch (Exception ex)
                {
                    _output.WriteLine($"❌ OpenAI Evaluation failed: {ex.Message}");
                }

                _output.WriteLine(new string('─', 70));
            }

            _output.WriteLine("\n🎯 COMPARISON TEST COMPLETED!");
        }

        [Theory]
        [InlineData("Machine Learning is a subset of AI that enables computers to learn from data using algorithms to identify patterns and make predictions.", 70, 90)]
        [InlineData("ML is part of AI. It uses algorithms and data.", 40, 70)]
        [InlineData("Machine learning helps computers learn automatically from data without explicit programming. It includes supervised, unsupervised, and reinforcement learning approaches.", 75, 95)]
        [InlineData("Computers learn from data.", 10, 40)]
        [InlineData("This is completely unrelated to machine learning. I like pizza and ice cream.", 0, 20)]
        public async Task Level2Evaluation_ParameterizedQualityTest_ShouldScoreAppropriately(string userResponse, int minExpectedScore, int maxExpectedScore)
        {
            // Skip test if no OpenAI API key is available
            var apiKey = Environment.GetEnvironmentVariable("OPENAI_API_KEY");
            if (string.IsNullOrEmpty(apiKey))
            {
                _output.WriteLine("⚠️ SKIPPED: OPENAI_API_KEY environment variable not set");
                return;
            }

            var service = new Level2OpenAIEvaluationService();
            var question = new Level2QuestionResponse
            {
                AtomId = "parameterized-test",
                NoteParagraph = _sampleAtomContent,
                KeyConcepts = _sampleKeyConcepts
            };

            _output.WriteLine($"🧪 Testing Response: {userResponse}");
            _output.WriteLine($"🎯 Expected Score Range: {minExpectedScore}-{maxExpectedScore}%");

            // Act
            var result = await service.EvaluateLevel2ResponseAsync(question, userResponse, _mockContext.Object);

            // Log results
            _output.WriteLine($"✅ Actual Score: {result.Score}%");
            _output.WriteLine($"📈 Evaluation Level: {result.EvaluationLevel}");
            _output.WriteLine($"🔗 Semantic Similarity: {result.SemanticSimilarity:F3}");
            _output.WriteLine($"📋 Concept Coverage: {result.ConceptCoverage:F3}");

            // Assert with tolerance for AI variability
            var tolerance = 20; // Allow 20% tolerance for AI evaluation variability
            var isWithinRange = result.Score >= (minExpectedScore - tolerance) && result.Score <= (maxExpectedScore + tolerance);

            Assert.True(isWithinRange,
                $"Score {result.Score}% should be within {minExpectedScore}-{maxExpectedScore}% range (±{tolerance}% tolerance). " +
                $"Acceptable range: {minExpectedScore - tolerance}-{maxExpectedScore + tolerance}%");

            _output.WriteLine($"✅ Score within acceptable range: {isWithinRange}");
        }
    }
}

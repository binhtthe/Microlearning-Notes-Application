using Xunit;
using Xunit.Abstractions;
using Amazon.Lambda.Core;
using Moq;
using System;
using System.Threading.Tasks;
using System.Collections.Generic;
using System.Net.Http;
using Common.Models;
using ReviewSystemFunction.Services.Level3;

namespace ReviewSystemFunction.Tests.Services.Level3
{
    /// <summary>
    /// Unit tests for Level 3 Evaluation Service
    /// Tests the evaluation logic and scoring consistency with Level 1 and Level 2
    /// </summary>
    public class Level3EvaluationServiceTests
    {
        private readonly ITestOutputHelper _output;
        private readonly Mock<ILambdaContext> _mockContext;
        private readonly Mock<ILambdaLogger> _mockLogger;
        private readonly Level3EvaluationService _service;

        public Level3EvaluationServiceTests(ITestOutputHelper output)
        {
            _output = output;
            
            // Set up environment
            Environment.SetEnvironmentVariable("AWS_REGION", "ap-southeast-1");
            
            // Create mocks
            _mockContext = new Mock<ILambdaContext>();
            _mockLogger = new Mock<ILambdaLogger>();
            
            // Set up context
            _mockContext.Setup(x => x.Logger).Returns(_mockLogger.Object);
            
            // Create service instance
            _service = new Level3EvaluationService();
        }

        [Fact]
        public async Task EvaluateLevel3ResponseAsync_WithExcellentResponse_ShouldReturnExcellentLevel()
        {
            // Arrange
            _output.WriteLine("Testing Level 3 evaluation with excellent response");
            
            var question = CreateSampleLevel3Question("scenario");
            var userResponse = @"
                This scenario requires a comprehensive approach to implementing the concept effectively. 
                
                First, I would analyze the current situation by examining the stakeholder requirements and constraints. 
                The concept can be applied through a structured methodology that includes:
                
                1. Assessment Phase: Evaluate existing systems and identify integration points
                2. Design Phase: Create a scalable architecture that incorporates the concept
                3. Implementation Phase: Deploy the solution with proper testing and validation
                4. Monitoring Phase: Establish metrics and feedback loops for continuous improvement
                
                The solution addresses budget constraints by leveraging existing infrastructure and phasing the implementation. 
                Risk mitigation includes backup systems and rollback procedures. The approach ensures stakeholder buy-in 
                through regular communication and demonstration of incremental value.
                
                Expected outcomes include improved efficiency, reduced operational costs, and enhanced user satisfaction. 
                The implementation timeline spans 12 weeks with clear milestones and deliverables.
            ";

            // Act
            var result = await _service.EvaluateLevel3ResponseAsync(question, userResponse, _mockContext.Object);

            // Assert
            Assert.NotNull(result);
            Assert.True(result.Score >= 85); // Should be high score
            Assert.Equal("Excellent", result.EvaluationLevel);
            Assert.True(result.IsCorrect);
            Assert.True(result.ShouldProgress);
            Assert.False(result.ShouldRetry);
            Assert.True(result.ConceptualUnderstanding > 0.8);
            Assert.True(result.ApplicationSkill > 0.8);
            Assert.True(result.PracticalRelevance > 0.8);
            Assert.NotEmpty(result.Feedback);
            Assert.Contains("Outstanding", result.Feedback);
            
            _output.WriteLine($"✓ Excellent response evaluated correctly");
            _output.WriteLine($"✓ Score: {result.Score}/100");
            _output.WriteLine($"✓ Evaluation Level: {result.EvaluationLevel}");
            _output.WriteLine($"✓ Conceptual Understanding: {result.ConceptualUnderstanding:F2}");
            _output.WriteLine($"✓ Application Skill: {result.ApplicationSkill:F2}");
            _output.WriteLine($"✓ Practical Relevance: {result.PracticalRelevance:F2}");
        }

        [Fact]
        public async Task EvaluateLevel3ResponseAsync_WithGoodResponse_ShouldReturnGoodLevel()
        {
            // Arrange
            _output.WriteLine("Testing Level 3 evaluation with good response");
            
            var question = CreateSampleLevel3Question("problem_solving");
            var userResponse = @"
                To solve this problem, I would apply the concept by creating a systematic approach.
                
                The solution involves three main steps:
                1. Analyze the current problem and identify root causes
                2. Design a solution that incorporates the concept effectively
                3. Implement the solution with proper testing
                
                This approach addresses the main requirements and should provide a practical solution.
                The implementation would take approximately 6-8 weeks and require coordination with stakeholders.
            ";

            // Act
            var result = await _service.EvaluateLevel3ResponseAsync(question, userResponse, _mockContext.Object);

            // Assert
            Assert.NotNull(result);
            Assert.True(result.Score >= 70 && result.Score < 90); // Should be good score range
            Assert.Equal("Good", result.EvaluationLevel);
            Assert.True(result.IsCorrect);
            Assert.True(result.ShouldProgress);
            Assert.False(result.ShouldRetry);
            Assert.True(result.ConceptualUnderstanding > 0.6);
            Assert.True(result.ApplicationSkill > 0.6);
            Assert.NotEmpty(result.Feedback);
            Assert.Contains("Good", result.Feedback);
            
            _output.WriteLine($"✓ Good response evaluated correctly");
            _output.WriteLine($"✓ Score: {result.Score}/100");
            _output.WriteLine($"✓ Evaluation Level: {result.EvaluationLevel}");
            _output.WriteLine($"✓ Feedback: {result.Feedback}");
        }

        [Fact]
        public async Task EvaluateLevel3ResponseAsync_WithInadequateResponse_ShouldReturnInadequateLevel()
        {
            // Arrange
            _output.WriteLine("Testing Level 3 evaluation with inadequate response");
            
            var question = CreateSampleLevel3Question("analysis");
            var userResponse = "I think the concept is good and can be used somehow.";

            // Act
            var result = await _service.EvaluateLevel3ResponseAsync(question, userResponse, _mockContext.Object);

            // Assert
            Assert.NotNull(result);
            Assert.True(result.Score < 50); // Should be low score
            Assert.Equal("Inadequate", result.EvaluationLevel);
            Assert.False(result.IsCorrect);
            Assert.False(result.ShouldProgress);
            Assert.True(result.ShouldRetry);
            Assert.False(result.HasAchievedMastery);
            Assert.NotEmpty(result.Feedback);
            Assert.Contains("needs significant improvement", result.Feedback);
            Assert.NotEmpty(result.AreasForImprovement);
            
            _output.WriteLine($"✓ Inadequate response evaluated correctly");
            _output.WriteLine($"✓ Score: {result.Score}/100");
            _output.WriteLine($"✓ Evaluation Level: {result.EvaluationLevel}");
            _output.WriteLine($"✓ Should Retry: {result.ShouldRetry}");
            _output.WriteLine($"✓ Areas for Improvement: {string.Join(", ", result.AreasForImprovement)}");
        }

        [Fact]
        public void CalculateLevel3Score_WithValidCriterionScores_ShouldReturnCorrectScore()
        {
            // Arrange
            _output.WriteLine("Testing Level 3 score calculation");
            
            var criterionScores = new List<CriterionScore>
            {
                new CriterionScore
                {
                    CriterionName = "Conceptual Understanding",
                    Score = 4,
                    Weight = 0.25,
                    WeightedScore = 4 * 0.25
                },
                new CriterionScore
                {
                    CriterionName = "Practical Application",
                    Score = 3,
                    Weight = 0.30,
                    WeightedScore = 3 * 0.30
                },
                new CriterionScore
                {
                    CriterionName = "Problem Analysis",
                    Score = 3,
                    Weight = 0.20,
                    WeightedScore = 3 * 0.20
                }
            };

            // Act
            var score = _service.CalculateLevel3Score(criterionScores);

            // Assert
            // Expected calculation: ((4*0.25) + (3*0.30) + (3*0.20)) / (0.25+0.30+0.20) * 25 = 81.67
            Assert.True(score >= 80 && score <= 85);
            
            _output.WriteLine($"✓ Score calculated correctly: {score}/100");
            _output.WriteLine($"✓ Criterion breakdown:");
            foreach (var criterion in criterionScores)
            {
                _output.WriteLine($"  - {criterion.CriterionName}: {criterion.Score}/4 (weight: {criterion.Weight})");
            }
        }

        [Fact]
        public void GenerateLevel3Feedback_WithExcellentLevel_ShouldReturnPositiveFeedback()
        {
            // Arrange
            _output.WriteLine("Testing Level 3 feedback generation for excellent performance");
            
            var evaluation = new Level3EvaluationResult
            {
                EvaluationLevel = "Excellent",
                Score = 92,
                Strengths = new List<string> { "Clear understanding", "Practical approach", "Comprehensive solution" },
                AreasForImprovement = new List<string>()
            };

            // Act
            var feedback = _service.GenerateLevel3Feedback(evaluation.Score, evaluation.EvaluationLevel, "scenario");

            // Assert
            Assert.NotEmpty(feedback);
            Assert.Contains("Outstanding", feedback);
            Assert.Contains("excellent", feedback.ToLower());
            Assert.Contains("Clear understanding", feedback);
            
            _output.WriteLine($"✓ Feedback generated: {feedback}");
        }

        [Fact]
        public void DetermineLevel3Mastery_WithHighScoreAndMetCriteria_ShouldReturnTrue()
        {
            // Arrange
            _output.WriteLine("Testing Level 3 mastery determination");
            
            var criterionScores = new List<CriterionScore>
            {
                new CriterionScore
                {
                    CriterionName = "Conceptual Understanding",
                    Score = 4,
                    Met = true
                },
                new CriterionScore
                {
                    CriterionName = "Practical Application",
                    Score = 4,
                    Met = true
                }
            };

            // Act
            var evaluation = new Level3EvaluationResult
            {
                Score = 90,
                CriterionScores = criterionScores
            };
            var hasMastery = _service.DetermineLevel3Mastery(evaluation);

            // Assert
            Assert.True(hasMastery);
            
            _output.WriteLine($"✓ Mastery correctly determined: {hasMastery}");
            _output.WriteLine($"✓ Score: 90/100 (threshold: 85)");
            _output.WriteLine($"✓ All required criteria met");
        }

        [Fact]
        public void DetermineLevel3Mastery_WithLowScore_ShouldReturnFalse()
        {
            // Arrange
            _output.WriteLine("Testing Level 3 mastery determination with low score");
            
            var criterionScores = new List<CriterionScore>
            {
                new CriterionScore
                {
                    CriterionName = "Conceptual Understanding",
                    Score = 2,
                    Met = false
                },
                new CriterionScore
                {
                    CriterionName = "Practical Application",
                    Score = 3,
                    Met = true
                }
            };

            // Act
            var evaluation = new Level3EvaluationResult
            {
                Score = 75,
                CriterionScores = criterionScores
            };
            var hasMastery = _service.DetermineLevel3Mastery(evaluation);

            // Assert
            Assert.False(hasMastery);
            
            _output.WriteLine($"✓ Mastery correctly determined: {hasMastery}");
            _output.WriteLine($"✓ Score: 75/100 (below threshold: 85)");
        }

        [Theory]
        [InlineData(95, "Excellent")]
        [InlineData(85, "Good")]
        [InlineData(75, "Good")]
        [InlineData(65, "NeedsImprovement")]
        [InlineData(45, "Inadequate")]
        [InlineData(25, "Inadequate")]
        public void EvaluationLevels_ShouldMatchLevel1And2Consistency(int score, string expectedLevel)
        {
            // Arrange & Act
            _output.WriteLine($"Testing evaluation level consistency for score: {score}");
            
            var criterionScores = new List<CriterionScore>
            {
                new CriterionScore
                {
                    Score = score / 25, // Convert to 4-point scale
                    Weight = 1.0,
                    WeightedScore = score / 25
                }
            };

            var calculatedScore = _service.CalculateLevel3Score(criterionScores);
            
            // Determine level based on calculated score
            string actualLevel;
            if (calculatedScore >= 90) actualLevel = "Excellent";
            else if (calculatedScore >= 70) actualLevel = "Good";
            else if (calculatedScore >= 50) actualLevel = "NeedsImprovement";
            else actualLevel = "Inadequate";

            // Assert
            Assert.Equal(expectedLevel, actualLevel);
            
            _output.WriteLine($"✓ Score {score} correctly maps to {actualLevel}");
        }

        // Helper method to create sample Level 3 questions
        private Level3QuestionData CreateSampleLevel3Question(string questionType)
        {
            return new Level3QuestionData
            {
                QuestionId = Guid.NewGuid().ToString(),
                AtomId = "test-atom-1",
                QuestionType = questionType,
                Scenario = $"Test {questionType} scenario for evaluation",
                Task = "Demonstrate your understanding through practical application",
                Constraints = new List<string> { "Budget limitations", "Time constraints" },
                ExpectedOutput = "A comprehensive response with implementation details",
                EvaluationCriteria = new List<EvaluationCriterion>
                {
                    new EvaluationCriterion
                    {
                        Name = "Conceptual Understanding",
                        Description = "Demonstrates clear understanding of the core concept",
                        Weight = 0.25,
                        MaxScore = 4,
                        Required = true
                    },
                    new EvaluationCriterion
                    {
                        Name = "Practical Application",
                        Description = "Effectively applies the concept to the given scenario",
                        Weight = 0.30,
                        MaxScore = 4,
                        Required = true
                    },
                    new EvaluationCriterion
                    {
                        Name = "Problem Analysis",
                        Description = "Identifies and analyzes the problem systematically",
                        Weight = 0.20,
                        MaxScore = 4,
                        Required = false
                    }
                },
                DifficultyLevel = "intermediate",
                EstimatedTimeMinutes = 20,
                Hints = new List<string> { "Think about practical implementation", "Consider stakeholder perspectives" },
                SampleAnswerOutline = "1. Analysis 2. Solution 3. Implementation 4. Evaluation"
            };
        }
    }
}

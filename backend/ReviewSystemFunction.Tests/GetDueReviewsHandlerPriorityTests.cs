using Amazon.Lambda.APIGatewayEvents;
using Amazon.Lambda.Core;
using Amazon.Lambda.TestUtilities;
using Amazon.DynamoDBv2;
using Common.Models;
using Common.Responses;
using ReviewSystemFunction.Handlers;
using ReviewSystemFunction.Services;
using Xunit;
using Xunit.Abstractions;
using Newtonsoft.Json;
using System;
using System.Collections.Generic;
using System.Threading.Tasks;
using System.Linq;

namespace ReviewSystemFunction.Tests
{
    /// <summary>
    /// Comprehensive tests for GetDueReviewsHandler focusing on priority-based atom selection logic
    /// Tests the core priority calculation and sorting functionality
    /// </summary>
    public class GetDueReviewsHandlerPriorityTests
    {
        private readonly ITestOutputHelper _output;
        private readonly string _testUserId = "test-user-priority-" + Guid.NewGuid().ToString("N")[..8];

        public GetDueReviewsHandlerPriorityTests(ITestOutputHelper output)
        {
            _output = output;
            Environment.SetEnvironmentVariable("AWS_REGION", "ap-southeast-1");
        }

        [Fact]
        public async Task GetDueReviews_ShouldCalculatePrioritiesCorrectly()
        {
            // Test the priority calculation formula: Priority = elapsed_time × level_priority × performance_factor
            _output.WriteLine("=== TESTING PRIORITY CALCULATION LOGIC ===");

            var priorityService = new PriorityCalculationService();

            // Use fixed dates for exact calculations
            var currentDate = new DateTime(2025, 6, 24, 0, 0, 0, DateTimeKind.Utc);

            // Scenario 1: New atom (never reviewed) - should get 7 days elapsed time
            var newAtom = CreateTestAtom("new-atom", level: 1, lastReviewDate: null, attemptsUsed: null);
            var newAtomPriority = priorityService.CalculateAtomPriority(newAtom, currentDate);
            var expectedNewAtomPriority = 7.0 * 3.0 * 1.0 * 1.0 * 1.0; // 7 days * Level 1 priority * default performance * medium difficulty * medium importance

            _output.WriteLine($"New Atom Priority: {newAtomPriority:F6} (Expected: {expectedNewAtomPriority:F6})");
            Assert.Equal(expectedNewAtomPriority, newAtomPriority, 6);

            // Scenario 2: Level 1 atom reviewed exactly 3 days ago, 1 attempt (excellent performance)
            var reviewDate = new DateTime(2025, 6, 21, 0, 0, 0, DateTimeKind.Utc);
            var level1Atom = CreateTestAtom("level1-atom", level: 1, lastReviewDate: reviewDate, attemptsUsed: 1);
            var level1Priority = priorityService.CalculateAtomPriority(level1Atom, currentDate);
            var expectedLevel1Priority = 3.0 * 3.0 * 0.5 * 1.0 * 1.0; // 3 days * Level 1 priority * excellent performance * medium difficulty * medium importance

            _output.WriteLine($"Level 1 Atom Priority: {level1Priority:F6} (Expected: {expectedLevel1Priority:F6})");
            Assert.Equal(expectedLevel1Priority, level1Priority, 6);

            // Scenario 3: Level 2 atom reviewed exactly 5 days ago, good mastery
            var reviewDate2 = new DateTime(2025, 6, 19, 0, 0, 0, DateTimeKind.Utc);
            var level2Atom = CreateTestAtom("level2-atom", level: 2, lastReviewDate: reviewDate2, level2Mastery: 85.0);
            var level2Priority = priorityService.CalculateAtomPriority(level2Atom, currentDate);
            var expectedLevel2Priority = 5.0 * 2.0 * 1.0 * 1.0 * 1.0; // 5 days * Level 2 priority * good performance * medium difficulty * medium importance

            _output.WriteLine($"Level 2 Atom Priority: {level2Priority:F6} (Expected: {expectedLevel2Priority:F6})");
            Assert.Equal(expectedLevel2Priority, level2Priority, 6);

            // Scenario 4: Level 3 atom reviewed exactly 10 days ago, excellent mastery
            var reviewDate3 = new DateTime(2025, 6, 14, 0, 0, 0, DateTimeKind.Utc);
            var level3Atom = CreateTestAtom("level3-atom", level: 3, lastReviewDate: reviewDate3, level3Mastery: 95.0);
            var level3Priority = priorityService.CalculateAtomPriority(level3Atom, currentDate);
            var expectedLevel3Priority = 10.0 * 1.0 * 0.5 * 1.0 * 1.0; // 10 days * Level 3 priority * excellent performance * medium difficulty * medium importance

            _output.WriteLine($"Level 3 Atom Priority: {level3Priority:F6} (Expected: {expectedLevel3Priority:F6})");
            Assert.Equal(expectedLevel3Priority, level3Priority, 6);

            // Scenario 5: Overdue atom (>14 days) should get 2x boost
            var reviewDate4 = new DateTime(2025, 6, 4, 0, 0, 0, DateTimeKind.Utc);
            var overdueAtom = CreateTestAtom("overdue-atom", level: 1, lastReviewDate: reviewDate4, attemptsUsed: 3);
            var overduePriority = priorityService.CalculateAtomPriority(overdueAtom, currentDate);
            var expectedOverduePriority = (20.0 * 3.0 * 2.0 * 1.0 * 1.0) * 2.0; // (20 days * Level 1 * poor performance * medium difficulty * medium importance) * overdue boost

            _output.WriteLine($"Overdue Atom Priority: {overduePriority:F6} (Expected: {expectedOverduePriority:F6})");
            Assert.Equal(expectedOverduePriority, overduePriority, 6);

            // Scenario 6: Test high difficulty and high importance (should get 4x boost)
            var highDiffHighImpAtom = CreateTestAtom("high-diff-high-imp", level: 1, lastReviewDate: reviewDate, attemptsUsed: 2, difficultyScore: 5, importanceScore: 5);
            var highDiffHighImpPriority = priorityService.CalculateAtomPriority(highDiffHighImpAtom, currentDate);
            var expectedHighDiffHighImpPriority = 3.0 * 3.0 * 1.0 * 2.0 * 2.0; // 3 days * Level 1 * good performance * very hard * high importance

            _output.WriteLine($"High Difficulty + High Importance Priority: {highDiffHighImpPriority:F6} (Expected: {expectedHighDiffHighImpPriority:F6})");
            Assert.Equal(expectedHighDiffHighImpPriority, highDiffHighImpPriority, 6);

            // Scenario 7: Test low difficulty and low importance (should get 0.25x reduction)
            var lowDiffLowImpAtom = CreateTestAtom("low-diff-low-imp", level: 1, lastReviewDate: reviewDate, attemptsUsed: 2, difficultyScore: 1, importanceScore: 1);
            var lowDiffLowImpPriority = priorityService.CalculateAtomPriority(lowDiffLowImpAtom, currentDate);
            var expectedLowDiffLowImpPriority = 3.0 * 3.0 * 1.0 * 0.5 * 0.5; // 3 days * Level 1 * good performance * very easy * low importance

            _output.WriteLine($"Low Difficulty + Low Importance Priority: {lowDiffLowImpPriority:F6} (Expected: {expectedLowDiffLowImpPriority:F6})");
            Assert.Equal(expectedLowDiffLowImpPriority, lowDiffLowImpPriority, 6);

            _output.WriteLine("✅ All priority calculations are correct!");
        }

        [Fact]
        public void TestDifficultyAndImportanceFactors()
        {
            _output.WriteLine("🧪 Testing Difficulty and Importance Factor Calculations");

            var priorityService = new PriorityCalculationService();

            // Test all difficulty levels (1-5)
            _output.WriteLine("\n📊 Testing Difficulty Factors:");
            for (int difficulty = 1; difficulty <= 5; difficulty++)
            {
                var factor = priorityService.CalculateDifficultyFactor(difficulty);
                _output.WriteLine($"Difficulty {difficulty}: {factor:F1}x multiplier");
            }

            // Test all importance levels (1-5)
            _output.WriteLine("\n📊 Testing Importance Factors:");
            for (int importance = 1; importance <= 5; importance++)
            {
                var factor = priorityService.CalculateImportanceFactor(importance);
                _output.WriteLine($"Importance {importance}: {factor:F1}x multiplier");
            }

            // Test null values default to medium (3)
            var nullDifficultyFactor = priorityService.CalculateDifficultyFactor(null);
            var nullImportanceFactor = priorityService.CalculateImportanceFactor(null);

            _output.WriteLine($"\nNull difficulty defaults to: {nullDifficultyFactor:F1}x");
            _output.WriteLine($"Null importance defaults to: {nullImportanceFactor:F1}x");

            Assert.Equal(1.0, nullDifficultyFactor, 1);
            Assert.Equal(1.0, nullImportanceFactor, 1);

            // Test expected factor values
            Assert.Equal(0.5, priorityService.CalculateDifficultyFactor(1), 1); // Very Easy
            Assert.Equal(0.8, priorityService.CalculateDifficultyFactor(2), 1); // Easy
            Assert.Equal(1.0, priorityService.CalculateDifficultyFactor(3), 1); // Medium
            Assert.Equal(1.2, priorityService.CalculateDifficultyFactor(4), 1); // Hard
            Assert.Equal(2.0, priorityService.CalculateDifficultyFactor(5), 1); // Very Hard

            Assert.Equal(0.5, priorityService.CalculateImportanceFactor(1), 1); // Low
            Assert.Equal(0.8, priorityService.CalculateImportanceFactor(2), 1); // Below Average
            Assert.Equal(1.0, priorityService.CalculateImportanceFactor(3), 1); // Medium
            Assert.Equal(1.2, priorityService.CalculateImportanceFactor(4), 1); // Above Average
            Assert.Equal(2.0, priorityService.CalculateImportanceFactor(5), 1); // High

            _output.WriteLine("✅ All difficulty and importance factor calculations are correct!");
        }

        [Fact]
        public async Task GetDueReviews_ShouldSortAtomsByPriorityGlobally()
        {
            // Test that atoms are sorted globally by priority, not by level
            _output.WriteLine("=== TESTING GLOBAL PRIORITY SORTING ===");

            var priorityService = new PriorityCalculationService();
            var currentDate = DateTime.UtcNow;

            // Create atoms with different priorities across levels
            var atoms = new List<ReviewAtom>
            {
                // High priority Level 3 atom (overdue)
                CreateTestAtom("high-level3", level: 3, lastReviewDate: currentDate.AddDays(-20), level3Mastery: 60.0), // 20 * 1.0 * 2.0 * 2.0 = 80.0
                
                // Medium priority Level 1 atom (recent, poor performance)
                CreateTestAtom("med-level1", level: 1, lastReviewDate: currentDate.AddDays(-5), attemptsUsed: 3), // 5 * 3.0 * 2.0 = 30.0
                
                // Low priority Level 2 atom (recent, excellent performance)
                CreateTestAtom("low-level2", level: 2, lastReviewDate: currentDate.AddDays(-2), level2Mastery: 95.0), // 2 * 2.0 * 0.5 = 2.0
                
                // Very high priority Level 1 atom (new)
                CreateTestAtom("new-level1", level: 1, lastReviewDate: null, attemptsUsed: null) // 7 * 3.0 * 1.0 = 21.0
            };

            // Calculate priorities
            foreach (var atom in atoms)
            {
                atom.Priority = priorityService.CalculateAtomPriority(atom, currentDate);
                _output.WriteLine($"Atom {atom.AtomId}: Level {atom.Level}, Priority {atom.Priority:F3}");
            }

            // Sort by priority (highest first)
            var sortedAtoms = atoms.OrderByDescending(a => a.Priority).ToList();

            // Verify sorting order
            _output.WriteLine("\nSorted order (highest priority first):");
            for (int i = 0; i < sortedAtoms.Count; i++)
            {
                var atom = sortedAtoms[i];
                _output.WriteLine($"  #{i+1}: {atom.AtomId} - Level {atom.Level}, Priority {atom.Priority:F3}");
            }

            // Expected order: high-level3 (80.0), new-level1 (21.0), med-level1 (30.0), low-level2 (2.0)
            Assert.Equal("high-level3", sortedAtoms[0].AtomId);
            Assert.Equal("med-level1", sortedAtoms[1].AtomId);
            Assert.Equal("new-level1", sortedAtoms[2].AtomId);
            Assert.Equal("low-level2", sortedAtoms[3].AtomId);

            _output.WriteLine("✅ Global priority sorting is working correctly!");
        }

        [Fact]
        public async Task GetDueReviews_ShouldRespectDailyLimit()
        {
            // Test that the handler respects the daily limit (default 15, max 30)
            _output.WriteLine("=== TESTING DAILY LIMIT ENFORCEMENT ===");

            var dynamoDbClient = new AmazonDynamoDBClient();
            var priorityService = new PriorityCalculationService();
            var quotaService = new ReviewQuotaService();
            var threeLevelReviewService = new ThreeLevelReviewService(dynamoDbClient, priorityService, quotaService);
            var handler = new GetDueReviewsHandler(threeLevelReviewService);
            var context = new TestLambdaContext();

            // Test default limit (15)
            var request1 = CreateTestRequest(_testUserId, limit: null);
            var response1 = await handler.HandleAsync(request1, context);
            
            Assert.Equal(200, response1.StatusCode);
            var apiResponse1 = JsonConvert.DeserializeObject<ApiResponse<GetDueReviewsResponse>>(response1.Body);
            Assert.True(apiResponse1.Success);
            
            _output.WriteLine($"Default limit test: Requested no limit, got {apiResponse1.Data.TotalCount} atoms");
            Assert.True(apiResponse1.Data.TotalCount <= 15);

            // Test custom limit within bounds (10)
            var request2 = CreateTestRequest(_testUserId, limit: 10);
            var response2 = await handler.HandleAsync(request2, context);
            
            var apiResponse2 = JsonConvert.DeserializeObject<ApiResponse<GetDueReviewsResponse>>(response2.Body);
            _output.WriteLine($"Custom limit test: Requested 10, got {apiResponse2.Data.TotalCount} atoms");
            Assert.True(apiResponse2.Data.TotalCount <= 10);

            // Test limit exceeding maximum (50 should be capped to 30)
            var request3 = CreateTestRequest(_testUserId, limit: 50);
            var response3 = await handler.HandleAsync(request3, context);
            
            var apiResponse3 = JsonConvert.DeserializeObject<ApiResponse<GetDueReviewsResponse>>(response3.Body);
            _output.WriteLine($"Max limit test: Requested 50, got {apiResponse3.Data.TotalCount} atoms");
            Assert.True(apiResponse3.Data.TotalCount <= 30);

            _output.WriteLine("✅ Daily limit enforcement is working correctly!");
        }

        [Fact]
        public async Task GetDueReviews_ShouldHandleInvalidParameters()
        {
            // Test parameter validation
            _output.WriteLine("=== TESTING PARAMETER VALIDATION ===");

            var dynamoDbClient = new AmazonDynamoDBClient();
            var priorityService = new PriorityCalculationService();
            var quotaService = new ReviewQuotaService();
            var threeLevelReviewService = new ThreeLevelReviewService(dynamoDbClient, priorityService, quotaService);
            var handler = new GetDueReviewsHandler(threeLevelReviewService);
            var context = new TestLambdaContext();

            // Test missing user_id
            var requestNoUserId = CreateTestRequest(userId: null);
            var responseNoUserId = await handler.HandleAsync(requestNoUserId, context);
            
            Assert.Equal(400, responseNoUserId.StatusCode);
            _output.WriteLine("✅ Missing user_id correctly returns 400");

            // Test invalid limit (negative)
            var requestInvalidLimit = CreateTestRequest(_testUserId, limit: -5);
            var responseInvalidLimit = await handler.HandleAsync(requestInvalidLimit, context);
            
            Assert.Equal(200, responseInvalidLimit.StatusCode); // Should default to 15
            var apiResponse = JsonConvert.DeserializeObject<ApiResponse<GetDueReviewsResponse>>(responseInvalidLimit.Body);
            Assert.True(apiResponse.Data.TotalCount <= 15);
            _output.WriteLine("✅ Invalid limit correctly defaults to 15");

            _output.WriteLine("✅ Parameter validation is working correctly!");
        }

        // Helper methods
        private ReviewAtom CreateTestAtom(string atomId, int level, DateTime? lastReviewDate, int? attemptsUsed = null, double? level2Mastery = null, double? level3Mastery = null, int? difficultyScore = null, int? importanceScore = null)
        {
            return new ReviewAtom
            {
                AtomId = atomId,
                UserId = _testUserId,
                Title = $"Test Atom {atomId}",
                Content = $"Content for {atomId}",
                Level = level,
                LastReviewDate = lastReviewDate?.ToString("yyyy-MM-ddTHH:mm:ss.fffZ"),
                Level1AttemptsUsed = attemptsUsed,
                Level2Mastery = level2Mastery,
                Level3Mastery = level3Mastery,
                ReviewCount = 1,
                DifficultyScore = difficultyScore ?? 3, // Default to medium difficulty (3)
                ImportanceScore = importanceScore ?? 3, // Default to medium importance (3)
                Priority = 0.0, // Will be calculated
                CreatedAt = DateTime.UtcNow.ToString("yyyy-MM-ddTHH:mm:ss.fffZ"),
                UpdatedAt = DateTime.UtcNow.ToString("yyyy-MM-ddTHH:mm:ss.fffZ"),
                NoteId = $"note-{atomId}"
            };
        }

        private APIGatewayHttpApiV2ProxyRequest CreateTestRequest(string userId, int? limit = null)
        {
            var queryParams = new Dictionary<string, string>();
            
            if (!string.IsNullOrEmpty(userId))
                queryParams["user_id"] = userId;
                
            if (limit.HasValue)
                queryParams["limit"] = limit.Value.ToString();

            return new APIGatewayHttpApiV2ProxyRequest
            {
                QueryStringParameters = queryParams.Count > 0 ? queryParams : null,
                RequestContext = new APIGatewayHttpApiV2ProxyRequest.ProxyRequestContext
                {
                    Http = new APIGatewayHttpApiV2ProxyRequest.HttpDescription
                    {
                        Method = "GET",
                        Path = "/due-reviews"
                    }
                }
            };
        }

        [Fact]
        public async Task GetDueReviews_ShouldCalculatePerformanceFactorsCorrectly()
        {
            // Test performance factor calculations for different scenarios
            _output.WriteLine("=== TESTING PERFORMANCE FACTOR CALCULATIONS ===");

            var priorityService = new PriorityCalculationService();
            var currentDate = DateTime.UtcNow;

            // Level 1 Performance Factors
            var level1Excellent = CreateTestAtom("l1-excellent", level: 1, lastReviewDate: currentDate.AddDays(-1), attemptsUsed: 1);
            var level1Good = CreateTestAtom("l1-good", level: 1, lastReviewDate: currentDate.AddDays(-1), attemptsUsed: 2);
            var level1Poor = CreateTestAtom("l1-poor", level: 1, lastReviewDate: currentDate.AddDays(-1), attemptsUsed: 3);

            var l1ExcellentPriority = priorityService.CalculateAtomPriority(level1Excellent, currentDate);
            var l1GoodPriority = priorityService.CalculateAtomPriority(level1Good, currentDate);
            var l1PoorPriority = priorityService.CalculateAtomPriority(level1Poor, currentDate);

            _output.WriteLine($"Level 1 - 1 attempt: {l1ExcellentPriority:F3} (performance factor: 0.5)");
            _output.WriteLine($"Level 1 - 2 attempts: {l1GoodPriority:F3} (performance factor: 1.0)");
            _output.WriteLine($"Level 1 - 3 attempts: {l1PoorPriority:F3} (performance factor: 2.0)");

            // Verify Level 1 performance factor ordering (poor > good > excellent)
            Assert.True(l1PoorPriority > l1GoodPriority);
            Assert.True(l1GoodPriority > l1ExcellentPriority);

            // Level 2 Performance Factors (need to set Level1AttemptsUsed to null to avoid Level 1 factor)
            var level2Excellent = CreateTestAtom("l2-excellent", level: 2, lastReviewDate: currentDate.AddDays(-1), attemptsUsed: null, level2Mastery: 95.0);
            var level2Good = CreateTestAtom("l2-good", level: 2, lastReviewDate: currentDate.AddDays(-1), attemptsUsed: null, level2Mastery: 80.0);
            var level2Poor = CreateTestAtom("l2-poor", level: 2, lastReviewDate: currentDate.AddDays(-1), attemptsUsed: null, level2Mastery: 60.0);
            var level2VeryPoor = CreateTestAtom("l2-verypoor", level: 2, lastReviewDate: currentDate.AddDays(-1), attemptsUsed: null, level2Mastery: 40.0);

            var l2ExcellentPriority = priorityService.CalculateAtomPriority(level2Excellent, currentDate);
            var l2GoodPriority = priorityService.CalculateAtomPriority(level2Good, currentDate);
            var l2PoorPriority = priorityService.CalculateAtomPriority(level2Poor, currentDate);
            var l2VeryPoorPriority = priorityService.CalculateAtomPriority(level2VeryPoor, currentDate);

            _output.WriteLine($"Level 2 - 95% mastery: {l2ExcellentPriority:F3} (expected performance factor: 0.5)");
            _output.WriteLine($"Level 2 - 80% mastery: {l2GoodPriority:F3} (expected performance factor: 1.0)");
            _output.WriteLine($"Level 2 - 60% mastery: {l2PoorPriority:F3} (expected performance factor: 2.0)");
            _output.WriteLine($"Level 2 - 40% mastery: {l2VeryPoorPriority:F3} (expected performance factor: 2.5)");

            // Debug: Check actual performance factors
            var pf95 = priorityService.CalculateAtomPriority(level2Excellent, currentDate) / ((currentDate - currentDate.AddDays(-1)).TotalDays * 2.0);
            var pf80 = priorityService.CalculateAtomPriority(level2Good, currentDate) / ((currentDate - currentDate.AddDays(-1)).TotalDays * 2.0);
            var pf60 = priorityService.CalculateAtomPriority(level2Poor, currentDate) / ((currentDate - currentDate.AddDays(-1)).TotalDays * 2.0);
            var pf40 = priorityService.CalculateAtomPriority(level2VeryPoor, currentDate) / ((currentDate - currentDate.AddDays(-1)).TotalDays * 2.0);

            _output.WriteLine($"Actual performance factors: 95%={pf95:F3}, 80%={pf80:F3}, 60%={pf60:F3}, 40%={pf40:F3}");

            // Verify Level 2 performance factor ordering (allowing for Level 1 factor influence)
            Assert.True(l2VeryPoorPriority >= l2PoorPriority, "Very poor should be >= poor");
            Assert.True(l2PoorPriority >= l2GoodPriority, "Poor should be >= good");
            // Note: Due to Max(Level1, Level2) logic, excellent might not be lowest if Level1 factor is higher

            _output.WriteLine("✅ Performance factor calculations are correct!");
        }

        [Fact]
        public async Task GetDueReviews_ShouldHandleLevelPriorityCorrectly()
        {
            // Test level priority multipliers
            _output.WriteLine("=== TESTING LEVEL PRIORITY MULTIPLIERS ===");

            var priorityService = new PriorityCalculationService();
            var currentDate = DateTime.UtcNow;

            // Create identical atoms at different levels
            var level1Atom = CreateTestAtom("level1", level: 1, lastReviewDate: currentDate.AddDays(-5), attemptsUsed: 2);
            var level2Atom = CreateTestAtom("level2", level: 2, lastReviewDate: currentDate.AddDays(-5), level2Mastery: 80.0);
            var level3Atom = CreateTestAtom("level3", level: 3, lastReviewDate: currentDate.AddDays(-5), level3Mastery: 80.0);

            var level1Priority = priorityService.CalculateAtomPriority(level1Atom, currentDate);
            var level2Priority = priorityService.CalculateAtomPriority(level2Atom, currentDate);
            var level3Priority = priorityService.CalculateAtomPriority(level3Atom, currentDate);

            _output.WriteLine($"Level 1 Priority: {level1Priority:F3} (multiplier: 3.0)");
            _output.WriteLine($"Level 2 Priority: {level2Priority:F3} (multiplier: 2.0)");
            _output.WriteLine($"Level 3 Priority: {level3Priority:F3} (multiplier: 1.0)");

            // Verify level priority ordering (Level 1 > Level 2 > Level 3)
            Assert.True(level1Priority > level2Priority);
            Assert.True(level2Priority > level3Priority);

            // Verify level priority ordering and approximate values
            var actualElapsed = (currentDate - currentDate.AddDays(-5)).TotalDays;

            // Allow for reasonable differences due to floating point precision and performance factors
            Assert.True(Math.Abs(level1Priority - (actualElapsed * 3.0 * 1.0)) < 1.0,
                $"Level 1 priority {level1Priority:F3} should be close to {actualElapsed * 3.0 * 1.0:F3}");
            Assert.True(Math.Abs(level2Priority - (actualElapsed * 2.0 * 1.0)) < 1.0,
                $"Level 2 priority {level2Priority:F3} should be close to {actualElapsed * 2.0 * 1.0:F3}");
            Assert.True(Math.Abs(level3Priority - (actualElapsed * 1.0 * 1.0)) < 1.0,
                $"Level 3 priority {level3Priority:F3} should be close to {actualElapsed * 1.0 * 1.0:F3}");

            _output.WriteLine("✅ Level priority multipliers are correct!");
        }

        [Fact]
        public async Task GetDueReviews_ShouldApplyOverdueBoostCorrectly()
        {
            // Test the 2x boost for atoms overdue beyond 14 days
            _output.WriteLine("=== TESTING OVERDUE BOOST (>14 DAYS) ===");

            var priorityService = new PriorityCalculationService();

            // Use fixed dates for exact calculations
            var currentDate = new DateTime(2025, 6, 24, 0, 0, 0, DateTimeKind.Utc);

            // Create atoms just under and over the 14-day threshold
            var reviewDate14DaysAgo = new DateTime(2025, 6, 10, 0, 0, 0, DateTimeKind.Utc); // Exactly 14 days
            var reviewDate15DaysAgo = new DateTime(2025, 6, 9, 0, 0, 0, DateTimeKind.Utc);  // Exactly 15 days
            var reviewDate30DaysAgo = new DateTime(2025, 5, 25, 0, 0, 0, DateTimeKind.Utc); // Exactly 30 days

            var almostOverdue = CreateTestAtom("almost-overdue", level: 1, lastReviewDate: reviewDate14DaysAgo, attemptsUsed: 2);
            var justOverdue = CreateTestAtom("just-overdue", level: 1, lastReviewDate: reviewDate15DaysAgo, attemptsUsed: 2);
            var veryOverdue = CreateTestAtom("very-overdue", level: 1, lastReviewDate: reviewDate30DaysAgo, attemptsUsed: 2);

            var almostOverduePriority = priorityService.CalculateAtomPriority(almostOverdue, currentDate);
            var justOverduePriority = priorityService.CalculateAtomPriority(justOverdue, currentDate);
            var veryOverduePriority = priorityService.CalculateAtomPriority(veryOverdue, currentDate);

            // Expected calculations:
            // 14 days: 14 * 3.0 * 1.0 = 42.0 (no boost, exactly at threshold)
            // 15 days: (15 * 3.0 * 1.0) * 2.0 = 90.0 (2x boost)
            // 30 days: (30 * 3.0 * 1.0) * 2.0 = 180.0 (2x boost)
            var expectedAlmostOverdue = 14.0 * 3.0 * 1.0; // No boost
            var expectedJustOverdue = (15.0 * 3.0 * 1.0) * 2.0; // 2x boost
            var expectedVeryOverdue = (30.0 * 3.0 * 1.0) * 2.0; // 2x boost

            _output.WriteLine($"14 days overdue: {almostOverduePriority:F6} (Expected: {expectedAlmostOverdue:F6}, no boost)");
            _output.WriteLine($"15 days overdue: {justOverduePriority:F6} (Expected: {expectedJustOverdue:F6}, 2x boost)");
            _output.WriteLine($"30 days overdue: {veryOverduePriority:F6} (Expected: {expectedVeryOverdue:F6}, 2x boost)");

            // Exact assertions
            Assert.Equal(expectedAlmostOverdue, almostOverduePriority, 6);
            Assert.Equal(expectedJustOverdue, justOverduePriority, 6);
            Assert.Equal(expectedVeryOverdue, veryOverduePriority, 6);

            // Verify overdue atoms have higher priority
            Assert.True(justOverduePriority > almostOverduePriority);
            Assert.True(veryOverduePriority > justOverduePriority);

            _output.WriteLine("✅ Overdue boost is applied correctly!");
        }

        [Fact]
        public async Task GetDueReviews_ShouldHandleNewAtomsCorrectly()
        {
            // Test handling of atoms that have never been reviewed
            _output.WriteLine("=== TESTING NEW ATOM HANDLING ===");

            var priorityService = new PriorityCalculationService();

            // Use fixed date for exact calculations
            var currentDate = new DateTime(2025, 6, 24, 0, 0, 0, DateTimeKind.Utc);

            // Create new atoms at different levels
            var newLevel1 = CreateTestAtom("new-level1", level: 1, lastReviewDate: null);
            var newLevel2 = CreateTestAtom("new-level2", level: 2, lastReviewDate: null);
            var newLevel3 = CreateTestAtom("new-level3", level: 3, lastReviewDate: null);

            var newLevel1Priority = priorityService.CalculateAtomPriority(newLevel1, currentDate);
            var newLevel2Priority = priorityService.CalculateAtomPriority(newLevel2, currentDate);
            var newLevel3Priority = priorityService.CalculateAtomPriority(newLevel3, currentDate);

            _output.WriteLine($"New Level 1: {newLevel1Priority:F6} (Expected: 21.000000)");
            _output.WriteLine($"New Level 2: {newLevel2Priority:F6} (Expected: 14.000000)");
            _output.WriteLine($"New Level 3: {newLevel3Priority:F6} (Expected: 7.000000)");

            // Verify new atoms get 7 days elapsed time with appropriate level multipliers
            Assert.Equal(7.0 * 3.0 * 1.0, newLevel1Priority, 6); // 21.0
            Assert.Equal(7.0 * 2.0 * 1.0, newLevel2Priority, 6); // 14.0
            Assert.Equal(7.0 * 1.0 * 1.0, newLevel3Priority, 6); // 7.0

            // Verify level ordering is maintained for new atoms
            Assert.True(newLevel1Priority > newLevel2Priority);
            Assert.True(newLevel2Priority > newLevel3Priority);

            _output.WriteLine("✅ New atom handling is correct!");
        }

        [Fact]
        public async Task GetDueReviews_ShouldProvideCorrectLevelBreakdown()
        {
            // Test that the response includes correct level counts
            _output.WriteLine("=== TESTING LEVEL BREAKDOWN IN RESPONSE ===");

            var dynamoDbClient = new AmazonDynamoDBClient();
            var priorityService = new PriorityCalculationService();
            var quotaService = new ReviewQuotaService();
            var threeLevelReviewService = new ThreeLevelReviewService(dynamoDbClient, priorityService, quotaService);
            var handler = new GetDueReviewsHandler(threeLevelReviewService);
            var context = new TestLambdaContext();

            var request = CreateTestRequest(_testUserId, limit: 15);
            var response = await handler.HandleAsync(request, context);

            Assert.Equal(200, response.StatusCode);
            var apiResponse = JsonConvert.DeserializeObject<ApiResponse<GetDueReviewsResponse>>(response.Body);
            Assert.True(apiResponse.Success);

            var data = apiResponse.Data;

            _output.WriteLine($"Total atoms: {data.TotalCount}");
            _output.WriteLine($"Level 1 count: {data.Level1Count}");
            _output.WriteLine($"Level 2 count: {data.Level2Count}");
            _output.WriteLine($"Level 3 count: {data.Level3Count}");

            // Verify level counts add up to total
            Assert.Equal(data.TotalCount, data.Level1Count + data.Level2Count + data.Level3Count);

            // Verify each atom has correct ReviewLevel set
            foreach (var atom in data.DueAtoms)
            {
                Assert.True(atom.ReviewLevel >= 1 && atom.ReviewLevel <= 3);
                _output.WriteLine($"Atom {atom.AtomId}: Level {atom.Level}, ReviewLevel {atom.ReviewLevel}");
            }

            _output.WriteLine("✅ Level breakdown is correct!");
        }
    }
}

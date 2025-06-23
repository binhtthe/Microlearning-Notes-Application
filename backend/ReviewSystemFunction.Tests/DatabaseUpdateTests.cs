using System;
using System.Collections.Generic;
using System.Threading.Tasks;
using Xunit;
using Xunit.Abstractions;
using Amazon.DynamoDBv2;
using Amazon.DynamoDBv2.Model;
using Newtonsoft.Json;

namespace ReviewSystemFunction.Tests
{
    public class DatabaseUpdateTests
    {
        private readonly ITestOutputHelper _output;
        private readonly string _testUserId = "07ffc575-70f4-4eba-8ac9-8480f9d1bff6";
        private readonly string _testAtomId = "test-atom-001";
        private readonly AmazonDynamoDBClient _dynamoDbClient;

        public DatabaseUpdateTests(ITestOutputHelper output)
        {
            _output = output;
            Environment.SetEnvironmentVariable("AWS_REGION", "ap-southeast-1");
            _dynamoDbClient = new AmazonDynamoDBClient();
        }

        [Fact]
        public async Task TestAtom_ShouldExist_InDatabase()
        {
            // Arrange & Act
            var getItemRequest = new GetItemRequest
            {
                TableName = "Atoms",
                Key = new Dictionary<string, AttributeValue>
                {
                    { "AtomId", new AttributeValue { S = _testAtomId } }
                }
            };

            var response = await _dynamoDbClient.GetItemAsync(getItemRequest);

            // Assert
            Assert.True(response.IsItemSet, "Test atom should exist in database");
            
            var item = response.Item;
            _output.WriteLine($"Found test atom: {_testAtomId}");
            _output.WriteLine($"Title: {item.GetValueOrDefault("Title")?.S}");
            _output.WriteLine($"Level: {item.GetValueOrDefault("Level")?.N}");
            _output.WriteLine($"Priority: {item.GetValueOrDefault("Priority")?.N}");
            _output.WriteLine($"ReviewCount: {item.GetValueOrDefault("ReviewCount")?.N}");
            _output.WriteLine($"Level1AttemptCount: {item.GetValueOrDefault("Level1AttemptCount")?.N}");
            _output.WriteLine($"Level1CorrectCount: {item.GetValueOrDefault("Level1CorrectCount")?.N}");
            _output.WriteLine($"NextLevel1ReviewDate: {item.GetValueOrDefault("NextLevel1ReviewDate")?.S}");
            _output.WriteLine($"Level1Status: {item.GetValueOrDefault("Level1Status")?.S}");
            _output.WriteLine($"Level2Status: {item.GetValueOrDefault("Level2Status")?.S}");
            _output.WriteLine($"MasteryStatus: {item.GetValueOrDefault("MasteryStatus")?.S}");
        }

        [Fact]
        public async Task SimulateLevel1Review_CorrectFirstAttempt_ShouldUpdateFields()
        {
            // Arrange - Get current state
            var getItemRequest = new GetItemRequest
            {
                TableName = "Atoms",
                Key = new Dictionary<string, AttributeValue>
                {
                    { "AtomId", new AttributeValue { S = _testAtomId } }
                }
            };

            var currentResponse = await _dynamoDbClient.GetItemAsync(getItemRequest);
            Assert.True(currentResponse.IsItemSet, "Test atom should exist");

            var currentItem = currentResponse.Item;
            var currentReviewCount = int.Parse(currentItem.GetValueOrDefault("ReviewCount")?.N ?? "0");
            var currentLevel1AttemptCount = int.Parse(currentItem.GetValueOrDefault("Level1AttemptCount")?.N ?? "0");
            var currentLevel1CorrectCount = int.Parse(currentItem.GetValueOrDefault("Level1CorrectCount")?.N ?? "0");

            _output.WriteLine("=== BEFORE REVIEW ===");
            _output.WriteLine($"ReviewCount: {currentReviewCount}");
            _output.WriteLine($"Level1AttemptCount: {currentLevel1AttemptCount}");
            _output.WriteLine($"Level1CorrectCount: {currentLevel1CorrectCount}");
            _output.WriteLine($"Level: {currentItem.GetValueOrDefault("Level")?.N}");
            _output.WriteLine($"Level1Status: {currentItem.GetValueOrDefault("Level1Status")?.S}");

            // Act - Simulate a correct answer on first attempt
            var updateRequest = new UpdateItemRequest
            {
                TableName = "Atoms",
                Key = new Dictionary<string, AttributeValue>
                {
                    { "AtomId", new AttributeValue { S = _testAtomId } }
                },
                UpdateExpression = "SET ReviewCount = ReviewCount + :inc, " +
                                 "Level1AttemptCount = Level1AttemptCount + :inc, " +
                                 "Level1CorrectCount = Level1CorrectCount + :inc, " +
                                 "LastReviewDate = :reviewDate, " +
                                 "NextLevel1ReviewDate = :nextReviewDate, " +
                                 "Level1Status = :level1Status, " +
                                 "Level2Status = :level2Status, " +
                                 "#level = :newLevel, " +
                                 "Priority = :newPriority, " +
                                 "MasteryStatus = :masteryStatus, " +
                                 "UpdatedAt = :updatedAt",
                ExpressionAttributeNames = new Dictionary<string, string>
                {
                    { "#level", "Level" }
                },
                ExpressionAttributeValues = new Dictionary<string, AttributeValue>
                {
                    { ":inc", new AttributeValue { N = "1" } },
                    { ":reviewDate", new AttributeValue { S = DateTime.UtcNow.ToString("yyyy-MM-ddTHH:mm:ssZ") } },
                    { ":nextReviewDate", new AttributeValue { S = DateTime.UtcNow.AddDays(1).ToString("yyyy-MM-ddTHH:mm:ssZ") } },
                    { ":level1Status", new AttributeValue { S = "Completed" } },
                    { ":level2Status", new AttributeValue { S = "Active" } },
                    { ":newLevel", new AttributeValue { N = "2" } },
                    { ":newPriority", new AttributeValue { N = "0.95" } }, // Higher priority for correct first attempt
                    { ":masteryStatus", new AttributeValue { S = "Level1Completed" } },
                    { ":updatedAt", new AttributeValue { S = DateTime.UtcNow.ToString("yyyy-MM-ddTHH:mm:ssZ") } }
                },
                ReturnValues = ReturnValue.ALL_NEW
            };

            var updateResponse = await _dynamoDbClient.UpdateItemAsync(updateRequest);

            // Assert - Verify updates
            var updatedItem = updateResponse.Attributes;
            var newReviewCount = int.Parse(updatedItem["ReviewCount"].N);
            var newLevel1AttemptCount = int.Parse(updatedItem["Level1AttemptCount"].N);
            var newLevel1CorrectCount = int.Parse(updatedItem["Level1CorrectCount"].N);
            var newLevel = int.Parse(updatedItem["Level"].N);

            _output.WriteLine("=== AFTER REVIEW (Correct First Attempt) ===");
            _output.WriteLine($"ReviewCount: {newReviewCount} (was {currentReviewCount})");
            _output.WriteLine($"Level1AttemptCount: {newLevel1AttemptCount} (was {currentLevel1AttemptCount})");
            _output.WriteLine($"Level1CorrectCount: {newLevel1CorrectCount} (was {currentLevel1CorrectCount})");
            _output.WriteLine($"Level: {newLevel}");
            _output.WriteLine($"Level1Status: {updatedItem["Level1Status"].S}");
            _output.WriteLine($"Level2Status: {updatedItem["Level2Status"].S}");
            _output.WriteLine($"MasteryStatus: {updatedItem["MasteryStatus"].S}");
            _output.WriteLine($"Priority: {updatedItem["Priority"].N}");

            // Verify the updates
            Assert.Equal(currentReviewCount + 1, newReviewCount);
            Assert.Equal(currentLevel1AttemptCount + 1, newLevel1AttemptCount);
            Assert.Equal(currentLevel1CorrectCount + 1, newLevel1CorrectCount);
            Assert.Equal(2, newLevel);
            Assert.Equal("Completed", updatedItem["Level1Status"].S);
            Assert.Equal("Active", updatedItem["Level2Status"].S);
            Assert.Equal("Level1Completed", updatedItem["MasteryStatus"].S);
        }

        [Fact]
        public async Task SimulateLevel1Review_CorrectSecondAttempt_ShouldUpdateFields()
        {
            // First, reset the atom to Level 1 state for this test
            await ResetAtomToLevel1State();

            // Arrange - Get current state
            var getItemRequest = new GetItemRequest
            {
                TableName = "Atoms",
                Key = new Dictionary<string, AttributeValue>
                {
                    { "AtomId", new AttributeValue { S = _testAtomId } }
                }
            };

            var currentResponse = await _dynamoDbClient.GetItemAsync(getItemRequest);
            var currentItem = currentResponse.Item;
            var currentLevel1AttemptCount = int.Parse(currentItem.GetValueOrDefault("Level1AttemptCount")?.N ?? "0");

            _output.WriteLine("=== SIMULATING SECOND ATTEMPT ===");

            // Act - Simulate incorrect first attempt, then correct second attempt
            // First attempt (incorrect)
            var firstAttemptUpdate = new UpdateItemRequest
            {
                TableName = "Atoms",
                Key = new Dictionary<string, AttributeValue>
                {
                    { "AtomId", new AttributeValue { S = _testAtomId } }
                },
                UpdateExpression = "SET Level1AttemptCount = Level1AttemptCount + :inc",
                ExpressionAttributeValues = new Dictionary<string, AttributeValue>
                {
                    { ":inc", new AttributeValue { N = "1" } }
                }
            };

            await _dynamoDbClient.UpdateItemAsync(firstAttemptUpdate);

            // Second attempt (correct)
            var secondAttemptUpdate = new UpdateItemRequest
            {
                TableName = "Atoms",
                Key = new Dictionary<string, AttributeValue>
                {
                    { "AtomId", new AttributeValue { S = _testAtomId } }
                },
                UpdateExpression = "SET ReviewCount = ReviewCount + :inc, " +
                                 "Level1AttemptCount = Level1AttemptCount + :inc, " +
                                 "Level1CorrectCount = Level1CorrectCount + :inc, " +
                                 "LastReviewDate = :reviewDate, " +
                                 "NextLevel1ReviewDate = :nextReviewDate, " +
                                 "Level1Status = :level1Status, " +
                                 "Level2Status = :level2Status, " +
                                 "#level = :newLevel, " +
                                 "Priority = :newPriority, " +
                                 "MasteryStatus = :masteryStatus",
                ExpressionAttributeNames = new Dictionary<string, string>
                {
                    { "#level", "Level" }
                },
                ExpressionAttributeValues = new Dictionary<string, AttributeValue>
                {
                    { ":inc", new AttributeValue { N = "1" } },
                    { ":reviewDate", new AttributeValue { S = DateTime.UtcNow.ToString("yyyy-MM-ddTHH:mm:ssZ") } },
                    { ":nextReviewDate", new AttributeValue { S = DateTime.UtcNow.AddDays(2).ToString("yyyy-MM-ddTHH:mm:ssZ") } },
                    { ":level1Status", new AttributeValue { S = "Completed" } },
                    { ":level2Status", new AttributeValue { S = "Active" } },
                    { ":newLevel", new AttributeValue { N = "2" } },
                    { ":newPriority", new AttributeValue { N = "0.85" } }, // Lower priority for second attempt
                    { ":masteryStatus", new AttributeValue { S = "Level1Completed" } }
                },
                ReturnValues = ReturnValue.ALL_NEW
            };

            var finalResponse = await _dynamoDbClient.UpdateItemAsync(secondAttemptUpdate);

            // Assert
            var finalItem = finalResponse.Attributes;
            var finalLevel1AttemptCount = int.Parse(finalItem["Level1AttemptCount"].N);

            _output.WriteLine($"Final Level1AttemptCount: {finalLevel1AttemptCount} (should be {currentLevel1AttemptCount + 2})");
            _output.WriteLine($"Priority: {finalItem["Priority"].N} (should be lower than first attempt)");

            Assert.Equal(currentLevel1AttemptCount + 2, finalLevel1AttemptCount); // 2 attempts total
            Assert.Equal("0.85", finalItem["Priority"].N); // Lower priority for second attempt
            Assert.Equal(2, int.Parse(finalItem["Level"].N));
        }

        private async Task ResetAtomToLevel1State()
        {
            var resetRequest = new UpdateItemRequest
            {
                TableName = "Atoms",
                Key = new Dictionary<string, AttributeValue>
                {
                    { "AtomId", new AttributeValue { S = _testAtomId } }
                },
                UpdateExpression = "SET #level = :level1, " +
                                 "Level1Status = :active, " +
                                 "Level2Status = :locked, " +
                                 "Level3Status = :locked, " +
                                 "MasteryStatus = :notStarted, " +
                                 "Level1AttemptCount = :zero, " +
                                 "Level1CorrectCount = :zero",
                ExpressionAttributeNames = new Dictionary<string, string>
                {
                    { "#level", "Level" }
                },
                ExpressionAttributeValues = new Dictionary<string, AttributeValue>
                {
                    { ":level1", new AttributeValue { N = "1" } },
                    { ":active", new AttributeValue { S = "Active" } },
                    { ":locked", new AttributeValue { S = "Locked" } },
                    { ":notStarted", new AttributeValue { S = "NotStarted" } },
                    { ":zero", new AttributeValue { N = "0" } }
                }
            };

            await _dynamoDbClient.UpdateItemAsync(resetRequest);
            _output.WriteLine("Reset atom to Level 1 state for testing");
        }

        [Fact]
        public async Task VerifyReviewFieldsStructure_InTestAtom()
        {
            // This test verifies that all the required review fields exist and have correct types
            var getItemRequest = new GetItemRequest
            {
                TableName = "Atoms",
                Key = new Dictionary<string, AttributeValue>
                {
                    { "AtomId", new AttributeValue { S = _testAtomId } }
                }
            };

            var response = await _dynamoDbClient.GetItemAsync(getItemRequest);
            Assert.True(response.IsItemSet, "Test atom should exist");

            var item = response.Item;

            // Verify all required review fields exist
            var requiredFields = new[]
            {
                "ReviewCount", "Level", "Priority", "LastReviewDate", "NextLevel1ReviewDate",
                "Level1Status", "Level2Status", "Level3Status", "Level1AttemptCount",
                "Level2AttemptCount", "Level3AttemptCount", "Level1CorrectCount",
                "Level2CorrectCount", "Level3CorrectCount", "MasteryStatus"
            };

            _output.WriteLine("=== REVIEW FIELD VERIFICATION ===");
            foreach (var field in requiredFields)
            {
                Assert.True(item.ContainsKey(field), $"Field {field} should exist");
                _output.WriteLine($"✓ {field}: {item[field].N ?? item[field].S ?? "null"}");
            }

            // Verify field types
            Assert.True(item["ReviewCount"].N != null, "ReviewCount should be a number");
            Assert.True(item["Level"].N != null, "Level should be a number");
            Assert.True(item["Priority"].N != null, "Priority should be a number");
            Assert.True(item["Level1Status"].S != null, "Level1Status should be a string");
            Assert.True(item["MasteryStatus"].S != null, "MasteryStatus should be a string");

            _output.WriteLine("All required review fields are present and have correct types!");
        }
    }
}

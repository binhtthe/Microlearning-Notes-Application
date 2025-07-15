using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;
using Amazon.DynamoDBv2;
using Amazon.DynamoDBv2.Model;
using Common.Models;

namespace Common.Repositories;

public class UserPreferenceRepository : IUserPreferenceRepository
{
    private readonly IAmazonDynamoDB _dynamoDb;
    private readonly string _tableName = "UserPreferences";

    public UserPreferenceRepository(IAmazonDynamoDB dynamoDb)
    {
        _dynamoDb = dynamoDb;
    }

    public async Task<UserPreference> GetByIdAsync(string userId)
    {
        try
        {
            Console.WriteLine($"[UserPreferenceRepository] Getting user preference with ID: {userId}");
            
            var request = new GetItemRequest
            {
                TableName = _tableName,
                Key = new Dictionary<string, AttributeValue>
                {
                    ["UserId"] = new AttributeValue { S = userId }
                }
            };

            var response = await _dynamoDb.GetItemAsync(request);
            Console.WriteLine($"[UserPreferenceRepository] DynamoDB response: IsItemSet={response.IsItemSet}");

            if (!response.IsItemSet)
            {
                return null;
            }

            return MapFromDynamoDb(response.Item);
        }
        catch (Exception ex)
        {
            Console.WriteLine($"[UserPreferenceRepository] Error getting user preference: {ex.Message}");
            throw;
        }
    }

    public async Task CreateAsync(UserPreference preference)
    {
        var item = new Dictionary<string, AttributeValue>
        {
            ["UserId"] = new AttributeValue { S = preference.UserId },
            ["OptimalStudyTimes"] = new AttributeValue { N = preference.OptimalStudyTimes.ToString() },
            ["ReviewDifficulty"] = new AttributeValue { S = preference.ReviewDifficulty },
            ["DailyReviewGoal"] = new AttributeValue { N = preference.DailyReviewGoal.ToString() },
            ["NotificationSettings"] = new AttributeValue { S = preference.NotificationSettings },
            ["LearningStyle"] = new AttributeValue { S = preference.LearningStyle },
            ["ReviewMode"] = new AttributeValue { S = preference.ReviewMode },
            ["AutoExtractAtoms"] = new AttributeValue { BOOL = preference.AutoExtractAtoms },
            ["Theme"] = new AttributeValue { S = preference.Theme ?? "auto" },
            ["UpdatedAt"] = new AttributeValue { S = preference.UpdatedAt.ToString("o") }
        };

        var request = new PutItemRequest
        {
            TableName = _tableName,
            Item = item
        };

        await _dynamoDb.PutItemAsync(request);
    }

    public async Task UpdateAsync(UserPreference preference)
    {
        var existingPreference = await GetByIdAsync(preference.UserId);
        if (existingPreference == null)
        {
            return;
        }

        var updateExpression = "SET #optimalStudyTimes = :optimalStudyTimes, " +
                             "#reviewDifficulty = :reviewDifficulty, " +
                             "#dailyReviewGoal = :dailyReviewGoal, " +
                             "#notificationSettings = :notificationSettings, " +
                             "#learningStyle = :learningStyle, " +
                             "#reviewMode = :reviewMode, " +
                             "#autoExtractAtoms = :autoExtractAtoms, " +
                             "#theme = :theme, " +
                             "#updatedAt = :updatedAt";

        var expressionAttributeNames = new Dictionary<string, string>
        {
            ["#optimalStudyTimes"] = "OptimalStudyTimes",
            ["#reviewDifficulty"] = "ReviewDifficulty",
            ["#dailyReviewGoal"] = "DailyReviewGoal",
            ["#notificationSettings"] = "NotificationSettings",
            ["#learningStyle"] = "LearningStyle",
            ["#reviewMode"] = "ReviewMode",
            ["#autoExtractAtoms"] = "AutoExtractAtoms",
            ["#theme"] = "Theme",
            ["#updatedAt"] = "UpdatedAt"
        };

        var expressionAttributeValues = new Dictionary<string, AttributeValue>
        {
            [":optimalStudyTimes"] = new AttributeValue { N = preference.OptimalStudyTimes.ToString() },
            [":reviewDifficulty"] = new AttributeValue { S = preference.ReviewDifficulty },
            [":dailyReviewGoal"] = new AttributeValue { N = preference.DailyReviewGoal.ToString() },
            [":notificationSettings"] = new AttributeValue { S = preference.NotificationSettings },
            [":learningStyle"] = new AttributeValue { S = preference.LearningStyle },
            [":reviewMode"] = new AttributeValue { S = preference.ReviewMode },
            [":autoExtractAtoms"] = new AttributeValue { BOOL = preference.AutoExtractAtoms },
            [":theme"] = new AttributeValue { S = preference.Theme ?? "auto" },
            [":updatedAt"] = new AttributeValue { S = DateTime.UtcNow.ToString("o") }
        };

        var request = new UpdateItemRequest
        {
            TableName = _tableName,
            Key = new Dictionary<string, AttributeValue>
            {
                ["UserId"] = new AttributeValue { S = preference.UserId }
            },
            UpdateExpression = updateExpression,
            ExpressionAttributeNames = expressionAttributeNames,
            ExpressionAttributeValues = expressionAttributeValues,
            ReturnValues = ReturnValue.ALL_NEW
        };

        await _dynamoDb.UpdateItemAsync(request);
    }

    public async Task DeleteAsync(string userId)
    {
        var request = new DeleteItemRequest
        {
            TableName = _tableName,
            Key = new Dictionary<string, AttributeValue>
            {
                ["UserId"] = new AttributeValue { S = userId }
            }
        };

        await _dynamoDb.DeleteItemAsync(request);
    }

    private UserPreference MapFromDynamoDb(Dictionary<string, AttributeValue> item)
    {
        if (item == null || !item.Any())
            return null;

        var preference = new UserPreference
        {
            UserId = item.ContainsKey("UserId") ? item["UserId"].S : string.Empty,
            ReviewDifficulty = item.ContainsKey("ReviewDifficulty") ? item["ReviewDifficulty"].S : "medium",
            NotificationSettings = item.ContainsKey("NotificationSettings") ? item["NotificationSettings"].S : "all",
            LearningStyle = item.ContainsKey("LearningStyle") ? item["LearningStyle"].S : "visual",
            ReviewMode = item.ContainsKey("ReviewMode") ? item["ReviewMode"].S : "spaced",
            AutoExtractAtoms = item.ContainsKey("AutoExtractAtoms") && item["AutoExtractAtoms"].BOOL.HasValue 
                ? item["AutoExtractAtoms"].BOOL.Value 
                : true,
            Theme = item.ContainsKey("Theme") ? item["Theme"].S : "auto"
        };

        // Parse numeric fields
        if (item.ContainsKey("OptimalStudyTimes") && int.TryParse(item["OptimalStudyTimes"].N, out var optimalStudyTimes))
        {
            preference.OptimalStudyTimes = optimalStudyTimes;
        }

        if (item.ContainsKey("DailyReviewGoal") && int.TryParse(item["DailyReviewGoal"].N, out var dailyReviewGoal))
        {
            preference.DailyReviewGoal = dailyReviewGoal;
        }

        // Parse DateTime field
        if (item.ContainsKey("UpdatedAt") && DateTime.TryParse(item["UpdatedAt"].S, out var updatedAt))
        {
            preference.UpdatedAt = updatedAt;
        }
        else
        {
            preference.UpdatedAt = DateTime.UtcNow;
        }

        return preference;
    }
} 
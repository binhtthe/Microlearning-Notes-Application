using System;
using System.Collections.Generic;
using System.Threading.Tasks;
using Amazon.DynamoDBv2;
using Amazon.DynamoDBv2.Model;
using Common.Models;

namespace Common.Repositories;

public class UserProfileRepository : IUserProfileRepository
{
    private readonly IAmazonDynamoDB _dynamoDb;
    private readonly string _tableName = "UserProfiles";

    public UserProfileRepository(IAmazonDynamoDB dynamoDb)
    {
        _dynamoDb = dynamoDb;
    }

    public async Task<UserProfile> GetByUserIdAsync(string userId)
    {
        var request = new GetItemRequest
        {
            TableName = _tableName,
            Key = new Dictionary<string, AttributeValue>
            {
                ["UserId"] = new AttributeValue { S = userId }
            }
        };

        var response = await _dynamoDb.GetItemAsync(request);
        
        if (!response.IsItemSet)
            return null;

        return MapFromDynamoDb(response.Item);
    }

    public async Task<UserProfile> CreateAsync(UserProfile userProfile)
    {
        userProfile.UpdatedAt = DateTime.UtcNow;
        
        var item = new Dictionary<string, AttributeValue>
        {
            ["UserId"] = new AttributeValue { S = userProfile.UserId },
            ["Avatar"] = new AttributeValue { S = userProfile.Avatar ?? string.Empty },
            ["Timezone"] = new AttributeValue { S = userProfile.Timezone ?? "UTC" },
            ["Language"] = new AttributeValue { S = userProfile.Language ?? "en-US" },
            ["Bio"] = new AttributeValue { S = userProfile.Bio ?? string.Empty },
            ["UpdatedAt"] = new AttributeValue { S = userProfile.UpdatedAt.ToString("o") }
        };

        var request = new PutItemRequest
        {
            TableName = _tableName,
            Item = item
        };

        await _dynamoDb.PutItemAsync(request);
        return userProfile;
    }

    public async Task<UserProfile> UpdateAsync(UserProfile userProfile)
    {
        userProfile.UpdatedAt = DateTime.UtcNow;
        
        var updateExpression = "SET #avatar = :avatar, #timezone = :timezone, " + 
                               "#language = :language, #bio = :bio, UpdatedAt = :updatedAt";
                              
        var expressionAttributeNames = new Dictionary<string, string>
        {
            ["#avatar"] = "Avatar",
            ["#timezone"] = "Timezone",
            ["#language"] = "Language",
            ["#bio"] = "Bio"
        };

        var expressionAttributeValues = new Dictionary<string, AttributeValue>
        {
            [":avatar"] = new AttributeValue { S = userProfile.Avatar ?? string.Empty },
            [":timezone"] = new AttributeValue { S = userProfile.Timezone ?? "UTC" },
            [":language"] = new AttributeValue { S = userProfile.Language ?? "en-US" },
            [":bio"] = new AttributeValue { S = userProfile.Bio ?? string.Empty },
            [":updatedAt"] = new AttributeValue { S = userProfile.UpdatedAt.ToString("o") }
        };

        //Console.WriteLine($"[DEBUG] Updating profile for user {userProfile.UserId}");
        //Console.WriteLine($"[DEBUG] Update expression: {updateExpression}");
        //Console.WriteLine($"[DEBUG] Expression attribute names: {string.Join(", ", expressionAttributeNames.Select(x => $"{x.Key}={x.Value}"))}");
        //Console.WriteLine($"[DEBUG] Expression attribute values: {string.Join(", ", expressionAttributeValues.Select(x => $"{x.Key}={x.Value.S}"))}");

        var request = new UpdateItemRequest
        {
            TableName = _tableName,
            Key = new Dictionary<string, AttributeValue>
            {
                ["UserId"] = new AttributeValue { S = userProfile.UserId }
            },
            UpdateExpression = updateExpression,
            ExpressionAttributeNames = expressionAttributeNames,
            ExpressionAttributeValues = expressionAttributeValues,
            ReturnValues = ReturnValue.ALL_NEW
        };

        var response = await _dynamoDb.UpdateItemAsync(request);
        
        //Console.WriteLine($"[DEBUG] Update response attributes: {string.Join(", ", response.Attributes.Select(x => $"{x.Key}={x.Value.S}"))}");
        
        var result = MapFromDynamoDb(response.Attributes);
        //Console.WriteLine($"[DEBUG] Mapped result: UserId={result.UserId}, Avatar={result.Avatar}, Timezone={result.Timezone}, Language={result.Language}, Bio={result.Bio}");
        
        return result;
    }

    public async Task<bool> DeleteAsync(string userId)
    {
        var request = new DeleteItemRequest
        {
            TableName = _tableName,
            Key = new Dictionary<string, AttributeValue>
            {
                ["UserId"] = new AttributeValue { S = userId }
            }
        };

        var response = await _dynamoDb.DeleteItemAsync(request);
        return response.HttpStatusCode == System.Net.HttpStatusCode.OK;
    }

    private UserProfile MapFromDynamoDb(Dictionary<string, AttributeValue> item)
    {
        if (item == null || !item.Any())
            return null;

        var userProfile = new UserProfile
        {
            UserId = item.ContainsKey("UserId") ? item["UserId"].S : string.Empty,
            Avatar = item.ContainsKey("Avatar") ? item["Avatar"].S : string.Empty,
            Timezone = item.ContainsKey("Timezone") ? item["Timezone"].S : "UTC",
            Language = item.ContainsKey("Language") ? item["Language"].S : "en-US",
            Bio = item.ContainsKey("Bio") ? item["Bio"].S : string.Empty
        };

        // Parse DateTime field
        if (item.ContainsKey("UpdatedAt") && DateTime.TryParse(item["UpdatedAt"].S, out var updatedAt))
        {
            userProfile.UpdatedAt = updatedAt;
        }
        else
        {
            userProfile.UpdatedAt = DateTime.UtcNow;
        }

        return userProfile;
    }
} 
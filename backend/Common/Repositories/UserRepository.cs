using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;
using Amazon.DynamoDBv2;
using Amazon.DynamoDBv2.Model;
using Common.Models;

namespace Common.Repositories;

public class UserRepository : IUserRepository
{
    private readonly IAmazonDynamoDB _dynamoDb;
    private readonly string _tableName = "Users";

    public UserRepository(IAmazonDynamoDB dynamoDb)
    {
        _dynamoDb = dynamoDb;
    }

    public async Task<User> GetByIdAsync(string userId)
    {
        try
        {
            Console.WriteLine($"[UserRepository] Getting user with ID: {userId}");
            
            var request = new GetItemRequest
            {
                TableName = _tableName,
                Key = new Dictionary<string, AttributeValue>
                {
                    ["UserId"] = new AttributeValue { S = userId }
                }
            };

            var response = await _dynamoDb.GetItemAsync(request);
            Console.WriteLine($"[UserRepository] DynamoDB response: IsItemSet={response.IsItemSet}");

            if (!response.IsItemSet)
            {
                return null;
            }

            return MapFromDynamoDb(response.Item);
        }
        catch (Exception ex)
        {
            Console.WriteLine($"[UserRepository] Error getting user: {ex.Message}");
            throw;
        }
    }
    public async Task<bool> CheckUserExistsAsync(string userId)
    {
        var user = await GetByIdAsync(userId);
        return user != null;
    }
    public async Task<List<User>> GetAllAsync()
    {
        var request = new ScanRequest
        {
            TableName = _tableName
        };

        var response = await _dynamoDb.ScanAsync(request);
        return response.Items.Select(MapFromDynamoDb).ToList();
    }

    public async Task<User> CreateAsync(User user)
    {
        if (string.IsNullOrEmpty(user.UserId))
        {
            user.UserId = Guid.NewGuid().ToString();
        }

        var item = new Dictionary<string, AttributeValue>
        {
            ["UserId"] = new AttributeValue { S = user.UserId },
            ["Email"] = new AttributeValue { S = user.Email },
            ["FirstName"] = new AttributeValue { S = user.FirstName },
            ["LastName"] = new AttributeValue { S = user.LastName },
            ["CreatedAt"] = new AttributeValue { S = user.CreatedAt.ToString("o") },
            ["LastLogin"] = new AttributeValue { S = user.LastLogin.ToString("o") },
            ["IsVerified"] = new AttributeValue { N = (user.IsVerified ? "1" : "0") },
            ["SubscriptionTier"] = new AttributeValue { S = user.SubscriptionTier },
            ["SubscriptionExpiry"] = new AttributeValue { S = user.SubscriptionExpiry.ToString("o") },
            ["role"] = new AttributeValue { S = user.Role },
        };

        var request = new PutItemRequest
        {
            TableName = _tableName,
            Item = item
        };

        await _dynamoDb.PutItemAsync(request);
        return user;
    }
    // ? METHOD M?I cho payment integration
    // ?? THAY TH? METHOD UpdateUserSubscriptionAsync() C? B?NG VERSION N�Y
    public async Task<User> UpdateUserSubscriptionAsync(string userId, string subscriptionTier, string role, int billingCycle)
    {
        Console.WriteLine($"?? Updating subscription for user {userId}");
        Console.WriteLine($"   New role: {role}");
        Console.WriteLine($"   New tier: {subscriptionTier}");
        Console.WriteLine($"   Billing cycle: {billingCycle}");

        // T�nh to�n ng�y h?t h?n - ?�NG C�CH
        DateTime newExpiry = billingCycle == 1
            ? DateTime.UtcNow.AddMonths(1)
            : DateTime.UtcNow.AddYears(1);

        Console.WriteLine($"   New expiry: {newExpiry}");

        // ? CH? UPDATE C�C FIELDS SUBSCRIPTION - KH�NG ??NG V�O IsVerified
        var updateExpression = "SET #subscriptionTier = :subscriptionTier, #subscriptionExpiry = :subscriptionExpiry, #role = :role";

        var expressionAttributeNames = new Dictionary<string, string>
        {
            ["#subscriptionTier"] = "SubscriptionTier",
            ["#subscriptionExpiry"] = "SubscriptionExpiry",
            ["#role"] = "role"
        };

        var expressionAttributeValues = new Dictionary<string, AttributeValue>
        {
            [":subscriptionTier"] = new AttributeValue { S = subscriptionTier },
            [":subscriptionExpiry"] = new AttributeValue { S = newExpiry.ToString("o") },
            [":role"] = new AttributeValue { S = role }
        };

        var request = new UpdateItemRequest
        {
            TableName = _tableName,
            Key = new Dictionary<string, AttributeValue>
            {
                ["UserId"] = new AttributeValue { S = userId }
            },
            UpdateExpression = updateExpression,
            ExpressionAttributeNames = expressionAttributeNames,
            ExpressionAttributeValues = expressionAttributeValues,
            ReturnValues = ReturnValue.ALL_NEW
        };

        try
        {
            var response = await _dynamoDb.UpdateItemAsync(request);
            var updatedUser = MapFromDynamoDb(response.Attributes);

            Console.WriteLine($"? Subscription updated successfully:");
            Console.WriteLine($"   UserId: {updatedUser.UserId}");
            Console.WriteLine($"   Role: {updatedUser.Role}");
            Console.WriteLine($"   Tier: {updatedUser.SubscriptionTier}");
            Console.WriteLine($"   IsVerified: {updatedUser.IsVerified}"); // Should remain unchanged
            Console.WriteLine($"   Expiry: {updatedUser.SubscriptionExpiry}");

            return updatedUser;
        }
        catch (Exception ex)
        {
            Console.WriteLine($"? Error updating subscription: {ex.Message}");
            throw;
        }
    }


    public async Task<User> UpdateAsync(User user)
    {
        var existingUser = await GetByIdAsync(user.UserId);
        if (existingUser == null)
        {
            return null;
        }

        // Preserve existing values if not provided in update
        if (string.IsNullOrEmpty(user.Email)) user.Email = existingUser.Email;
        if (string.IsNullOrEmpty(user.FirstName)) user.FirstName = existingUser.FirstName;
        if (string.IsNullOrEmpty(user.LastName)) user.LastName = existingUser.LastName;
        if (user.LastLogin == default) user.LastLogin = existingUser.LastLogin;
        if (user.SubscriptionExpiry == default) user.SubscriptionExpiry = existingUser.SubscriptionExpiry;
        if (string.IsNullOrEmpty(user.SubscriptionTier)) user.SubscriptionTier = existingUser.SubscriptionTier;
        // Note: IsVerified preservation is handled in the handler layer where we can detect if it was provided
        // The handler should only set IsVerified when explicitly provided in the request

        var updateExpression = "SET #email = :email, #firstName = :firstName, #lastName = :lastName, " +
                              "#isVerified = :isVerified, #subscriptionTier = :subscriptionTier, " +
                              "#subscriptionExpiry = :subscriptionExpiry, #lastLogin = :lastLogin, " +
                            "#role = :role";

        var expressionAttributeNames = new Dictionary<string, string>
        {
            ["#email"] = "Email",
            ["#firstName"] = "FirstName",
            ["#lastName"] = "LastName",
            ["#isVerified"] = "IsVerified",
            ["#subscriptionTier"] = "SubscriptionTier",
            ["#subscriptionExpiry"] = "SubscriptionExpiry",
            ["#lastLogin"] = "LastLogin",
            ["#role"] = "role"

        };

        var expressionAttributeValues = new Dictionary<string, AttributeValue>
        {
            [":email"] = new AttributeValue { S = user.Email },
            [":firstName"] = new AttributeValue { S = user.FirstName },
            [":lastName"] = new AttributeValue { S = user.LastName },
            [":isVerified"] = new AttributeValue { N = (user.IsVerified ? "1" : "0") },
            [":subscriptionTier"] = new AttributeValue { S = user.SubscriptionTier },
            [":subscriptionExpiry"] = new AttributeValue { S = user.SubscriptionExpiry.ToString("o") },
            [":lastLogin"] = new AttributeValue { S = user.LastLogin.ToString("o") },
            [":role"] = new AttributeValue { S = user.Role }
        };

        var request = new UpdateItemRequest
        {
            TableName = _tableName,
            Key = new Dictionary<string, AttributeValue>
            {
                ["UserId"] = new AttributeValue { S = user.UserId }
            },
            UpdateExpression = updateExpression,
            ExpressionAttributeNames = expressionAttributeNames,
            ExpressionAttributeValues = expressionAttributeValues,
            ReturnValues = ReturnValue.ALL_NEW
        };

        var response = await _dynamoDb.UpdateItemAsync(request);
        return MapFromDynamoDb(response.Attributes);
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

            private User MapFromDynamoDb(Dictionary<string, AttributeValue> item)
        {
            if (item == null || !item.Any())
                return null;



        var user = new User
        {
            UserId = item.ContainsKey("UserId") ? item["UserId"].S : string.Empty,
            Email = item.ContainsKey("Email") ? item["Email"].S : string.Empty,
            FirstName = item.ContainsKey("FirstName") ? item["FirstName"].S : string.Empty,
            LastName = item.ContainsKey("LastName") ? item["LastName"].S : string.Empty,
            IsVerified = item.ContainsKey("IsVerified") ? 
                (item["IsVerified"].BOOL.HasValue ? item["IsVerified"].BOOL.Value : 
                 (int.TryParse(item["IsVerified"].N, out int isVerifiedInt) ? isVerifiedInt == 1 : false)) : false,
            SubscriptionTier = item.ContainsKey("SubscriptionTier") ? item["SubscriptionTier"].S : "free",
            Role = item.ContainsKey("role") ? item["role"].S : "basic"
        };



        // Parse DateTime fields
        if (item.ContainsKey("CreatedAt") && DateTime.TryParse(item["CreatedAt"].S, out var createdAt))
        {
            user.CreatedAt = createdAt;
        }
        else
        {
            user.CreatedAt = DateTime.UtcNow;
        }

        if (item.ContainsKey("LastLogin") && DateTime.TryParse(item["LastLogin"].S, out var lastLogin))
        {
            user.LastLogin = lastLogin;
        }
        else
        {
            user.LastLogin = DateTime.UtcNow;
        }

        if (item.ContainsKey("SubscriptionExpiry") && DateTime.TryParse(item["SubscriptionExpiry"].S, out var subscriptionExpiry))
        {
            user.SubscriptionExpiry = subscriptionExpiry;
        }
        else
        {
            user.SubscriptionExpiry = DateTime.UtcNow.AddYears(100); // Default to far future for free tier
        }

        return user;
    }
}
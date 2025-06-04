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
            Console.WriteLine($"[UserRepository] Getting user with ID: {userId} from table: {_tableName}");
            
            var request = new GetItemRequest
            {
                TableName = _tableName,
                Key = new Dictionary<string, AttributeValue>
                {
                    ["UserId"] = new AttributeValue { S = userId }
                }
            };

            Console.WriteLine($"[UserRepository] Sending GetItem request to DynamoDB");
            var response = await _dynamoDb.GetItemAsync(request);
            Console.WriteLine($"[UserRepository] DynamoDB response: IsItemSet={response.IsItemSet}");

            if (!response.IsItemSet)
            {
                Console.WriteLine($"[UserRepository] No item found in DynamoDB");
                return null;
            }

            Console.WriteLine($"[UserRepository] Item found, mapping from DynamoDB");
            var user = MapFromDynamoDb(response.Item);
            Console.WriteLine($"[UserRepository] Mapped user: UserId={user.UserId}, Email={user.Email}, FirstName={user.FirstName}, LastName={user.LastName}");
            
            return user;
        }
        catch (Exception ex)
        {
            Console.WriteLine($"[UserRepository] Error getting user: {ex.Message}");
            Console.WriteLine($"[UserRepository] Stack trace: {ex.StackTrace}");
            throw;
        }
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
            ["IsVerified"] = new AttributeValue { BOOL = user.IsVerified },
            ["SubscriptionTier"] = new AttributeValue { S = user.SubscriptionTier },
            ["SubscriptionExpiry"] = new AttributeValue { S = user.SubscriptionExpiry.ToString("o") }
        };

        var request = new PutItemRequest
        {
            TableName = _tableName,
            Item = item
        };

        await _dynamoDb.PutItemAsync(request);
        return user;
    }

    public async Task<User> UpdateAsync(User user)
    {
        //Console.WriteLine($"[DEBUG] Updating user {user.UserId}");
        //Console.WriteLine($"[DEBUG] User data: Email={user.Email}, FirstName={user.FirstName}, LastName={user.LastName}");

        // Get existing user first to preserve values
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

        var updateExpression = "SET #email = :email, #firstName = :firstName, #lastName = :lastName, " +
                              "#isVerified = :isVerified, #subscriptionTier = :subscriptionTier, " +
                              "#subscriptionExpiry = :subscriptionExpiry, #lastLogin = :lastLogin";

        var expressionAttributeNames = new Dictionary<string, string>
        {
            ["#email"] = "Email",
            ["#firstName"] = "FirstName",
            ["#lastName"] = "LastName",
            ["#isVerified"] = "IsVerified",
            ["#subscriptionTier"] = "SubscriptionTier",
            ["#subscriptionExpiry"] = "SubscriptionExpiry",
            ["#lastLogin"] = "LastLogin"
        };

        var expressionAttributeValues = new Dictionary<string, AttributeValue>
        {
            [":email"] = new AttributeValue { S = user.Email },
            [":firstName"] = new AttributeValue { S = user.FirstName },
            [":lastName"] = new AttributeValue { S = user.LastName },
            [":isVerified"] = new AttributeValue { BOOL = user.IsVerified },
            [":subscriptionTier"] = new AttributeValue { S = user.SubscriptionTier },
            [":subscriptionExpiry"] = new AttributeValue { S = user.SubscriptionExpiry.ToString("o") },
            [":lastLogin"] = new AttributeValue { S = user.LastLogin.ToString("o") }
        };

        //Console.WriteLine($"[DEBUG] Update expression: {updateExpression}");
        //Console.WriteLine($"[DEBUG] Expression attribute names: {string.Join(", ", expressionAttributeNames.Select(x => $"{x.Key}={x.Value}"))}");
        //Console.WriteLine($"[DEBUG] Expression attribute values: {string.Join(", ", expressionAttributeValues.Select(x => $"{x.Key}={x.Value.S}"))}");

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
        
        //Console.WriteLine($"[DEBUG] Update response attributes: {string.Join(", ", response.Attributes.Select(x => $"{x.Key}={x.Value.S}"))}");
        
        var result = MapFromDynamoDb(response.Attributes);
        //Console.WriteLine($"[DEBUG] Mapped result: UserId={result.UserId}, Email={result.Email}, FirstName={result.FirstName}, LastName={result.LastName}, IsVerified={result.IsVerified}, SubscriptionTier={result.SubscriptionTier}");
        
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
            IsVerified = item.ContainsKey("IsVerified") && item["IsVerified"].BOOL.HasValue ? item["IsVerified"].BOOL.Value : false,
            SubscriptionTier = item.ContainsKey("SubscriptionTier") ? item["SubscriptionTier"].S : "free"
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
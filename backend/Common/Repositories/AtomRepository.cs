using System;
using System.Collections.Generic;
using System.Globalization;
using System.Linq;
using System.Threading.Tasks;
using Amazon.DynamoDBv2;
using Amazon.DynamoDBv2.Model;
using Common.Models;
using Common.Enums;
using Common.Helpers;

namespace Common.Repositories;

public class AtomRepository : IAtomRepository
{
    private readonly IAmazonDynamoDB _dynamoDb;
    private readonly string _tableName;

    public AtomRepository(IAmazonDynamoDB dynamoDb)
    {
        _dynamoDb = dynamoDb;
        _tableName = Environment.GetEnvironmentVariable("ATOMS_TABLE_NAME") ?? "Atoms";
    }

    public async Task<List<Atom>> GetAllAsync()
    {
        var request = new ScanRequest
        {
            TableName = _tableName
        };

        var response = await _dynamoDb.ScanAsync(request);
        return response.Items.Select(MapFromDynamoDb).ToList();
    }

    public async Task<Atom> GetByIdAsync(string atomId)
    {
        // Log the DynamoDB query for debugging
        //Console.WriteLine($"[DEBUG] AtomRepository.GetByIdAsync: Querying DynamoDB for atom ID: '{atomId}' in table: '{_tableName}'");

        var request = new GetItemRequest
        {
            TableName = _tableName,
            Key = new Dictionary<string, AttributeValue>
            {
                ["AtomId"] = new AttributeValue { S = atomId }
            },
            ConsistentRead = true // Use strong consistency to avoid eventual consistency issues
        };

        var response = await _dynamoDb.GetItemAsync(request);

        //Console.WriteLine($"[DEBUG] AtomRepository.GetByIdAsync: DynamoDB response - IsItemSet: {response.IsItemSet}");

        if (!response.IsItemSet)
        {
            Console.WriteLine($"AtomRepository: No item found in DynamoDB for atom ID: '{atomId}'");
            return null;
        }

        var atom = MapFromDynamoDb(response.Item);
        Console.WriteLine($"AtomRepository: Successfully mapped atom with ID: '{atom.AtomId}' from DynamoDB");

        return atom;
    }

    public async Task<List<Atom>> GetByUserIdAsync(string userId)
    {
        var request = new QueryRequest
        {
            TableName = _tableName,
            IndexName = "UserId-CreatedAt-index",
            KeyConditionExpression = "UserId = :userId",
            FilterExpression = "(attribute_not_exists(IsDeleted) OR IsDeleted = :isDeletedFalse) AND (attribute_not_exists(DeletedAt) OR DeletedAt = :emptyString)",
            ExpressionAttributeValues = new Dictionary<string, AttributeValue>
            {
                [":userId"] = new AttributeValue { S = userId },
                [":isDeletedFalse"] = new AttributeValue { BOOL = false },
                [":emptyString"] = new AttributeValue { S = string.Empty }
            },
            ScanIndexForward = false // Sort by CreatedAt descending
        };

        var response = await _dynamoDb.QueryAsync(request);
        return response.Items.Select(MapFromDynamoDb).ToList();
    }

    public async Task<List<Atom>> GetByNoteIdAsync(string noteId, bool includeDeleted = false)
    {
        var filter = "NoteId = :noteId";
        var exprAttr = new Dictionary<string, AttributeValue>
        {
            [":noteId"] = new AttributeValue { S = noteId }
        };
        if (!includeDeleted) {
            filter += " AND (attribute_not_exists(IsDeleted) OR IsDeleted = :isDeletedFalse)";
            exprAttr[":isDeletedFalse"] = new AttributeValue { BOOL = false };
        }
        var request = new ScanRequest
        {
            TableName = _tableName,
            FilterExpression = filter,
            ExpressionAttributeValues = exprAttr
        };
        var response = await _dynamoDb.ScanAsync(request);
        return response.Items.Select(MapFromDynamoDb).ToList();
    }

    public async Task<Atom> CreateAsync(Atom atom)
    {
        if (string.IsNullOrEmpty(atom.AtomId))
        {
            atom.AtomId = Guid.NewGuid().ToString();
        }

        // Set CreatedAt only if not already set
        if (atom.CreatedAt == default(DateTime))
        {
            atom.CreatedAt = DateTime.UtcNow;
        }

        // UpdatedAt should remain null for newly created atoms
        // It will only be set when the atom is actually updated

        var item = MapToDynamoDb(atom);

        var request = new PutItemRequest
        {
            TableName = _tableName,
            Item = item
        };

        await _dynamoDb.PutItemAsync(request);
        return atom;
    }

    public async Task<Atom> UpdateAsync(Atom atom)
    {
        // Don't automatically set UpdatedAt here - let the service layer handle this logic
        // The service layer will set UpdatedAt only when there are actual changes

        var item = MapToDynamoDb(atom);

        var request = new PutItemRequest
        {
            TableName = _tableName,
            Item = item
        };

        await _dynamoDb.PutItemAsync(request);
        return atom;
    }

    public async Task<bool> DeleteAsync(string atomId)
    {
        var request = new DeleteItemRequest
        {
            TableName = _tableName,
            Key = new Dictionary<string, AttributeValue>
            {
                ["AtomId"] = new AttributeValue { S = atomId }
            }
        };

        var response = await _dynamoDb.DeleteItemAsync(request);
        return response.HttpStatusCode == System.Net.HttpStatusCode.OK;
    }

    public async Task<List<Atom>> GetAllByUserIdAsync(string userId)
    {
        var request = new QueryRequest
        {
            TableName = _tableName,
            IndexName = "UserId-CreatedAt-index",
            KeyConditionExpression = "UserId = :userId",
            ExpressionAttributeValues = new Dictionary<string, AttributeValue>
            {
                [":userId"] = new AttributeValue { S = userId }
            },
            ScanIndexForward = false // Sort by CreatedAt descending
        };
        var response = await _dynamoDb.QueryAsync(request);
        return response.Items.Select(MapFromDynamoDb).ToList();
    }

    public async Task<bool> UpdatePositionFieldsAsync(string atomId, float? x, float? y, DateTime updatedAt)
    {
        var request = new Amazon.DynamoDBv2.Model.UpdateItemRequest
        {
            TableName = _tableName,
            Key = new Dictionary<string, Amazon.DynamoDBv2.Model.AttributeValue>
            {
                ["AtomId"] = new Amazon.DynamoDBv2.Model.AttributeValue { S = atomId }
            },
            UpdateExpression = "SET PositionX = :x, PositionY = :y, UpdatedAt = :updatedAt",
            ExpressionAttributeValues = new Dictionary<string, Amazon.DynamoDBv2.Model.AttributeValue>
            {
                [":x"] = x.HasValue ? new Amazon.DynamoDBv2.Model.AttributeValue { N = x.Value.ToString() } : new Amazon.DynamoDBv2.Model.AttributeValue { NULL = true },
                [":y"] = y.HasValue ? new Amazon.DynamoDBv2.Model.AttributeValue { N = y.Value.ToString() } : new Amazon.DynamoDBv2.Model.AttributeValue { NULL = true },
                [":updatedAt"] = new Amazon.DynamoDBv2.Model.AttributeValue { S = updatedAt.ToString("o") }
            }
        };
        var response = await _dynamoDb.UpdateItemAsync(request);
        return response.HttpStatusCode == System.Net.HttpStatusCode.OK;
    }

    private static Atom MapFromDynamoDb(Dictionary<string, AttributeValue> item)
    {
        Console.WriteLine("[DEBUG] MapFromDynamoDb - Keys: " + string.Join(", ", item.Keys));
        foreach (var key in item.Keys)
        {
            var val = item[key];
            var s = val.S ?? "null";
            var n = val.N ?? "null";
            var b = val.BOOL.HasValue ? val.BOOL.Value.ToString() : "null";
            var ss = val.SS != null ? string.Join(",", val.SS) : "null";
            Console.WriteLine($"[DEBUG] Key: {key}, S: {val.S}, N: {val.N}, BOOL: {val.BOOL}, SS: {(val.SS != null ? string.Join(",", val.SS) : "null")}");
        }
        try
        {
            return new Atom
            {
                AtomId = item.GetValueOrDefault("AtomId")?.S ?? string.Empty,
                UserId = item.GetValueOrDefault("UserId")?.S ?? string.Empty,
                NoteId = item.GetValueOrDefault("NoteId")?.S,
                Title = item.GetValueOrDefault("Title")?.S ?? string.Empty,
                Content = item.GetValueOrDefault("Content")?.S ?? string.Empty,
                Type = item.GetValueOrDefault("Type")?.S ?? "concept",
                ImportanceScore = ParseDecimal(item.GetValueOrDefault("ImportanceScore")),
                DifficultyScore = ParseDecimal(item.GetValueOrDefault("DifficultyScore")),
                Tags = item.GetValueOrDefault("Tags")?.SS?.ToHashSet() ?? new HashSet<string>(),
                CreatedAt = ParseDateTime(item.GetValueOrDefault("CreatedAt")) ?? DateTime.UtcNow,
                UpdatedAt = ParseDateTime(item.GetValueOrDefault("UpdatedAt")) ?? DateTime.UtcNow,
                IsArchived = item.GetValueOrDefault("IsArchived")?.BOOL ?? false,
                ParentAtomId = item.GetValueOrDefault("ParentAtomId")?.S,
                ChildAtomIds = item.GetValueOrDefault("ChildAtomIds")?.SS?.ToList() ?? new List<string>(),
                Description = item.GetValueOrDefault("Description")?.S,
                PositionX = ParseNullableFloat(item.GetValueOrDefault("PositionX")),
                PositionY = ParseNullableFloat(item.GetValueOrDefault("PositionY")),
                // Daily review tracking removed - now calculated from UnifiedAttempts table
                // - LastReviewedToday (calculated from attempt timestamps)

                // Priority-based fields (calculated dynamically from UnifiedAttempts)
                // Priority-based review fields removed - calculated dynamically from UnifiedAttempts table
                // - Level1AttemptsUsed, Level2Mastery, Level3Mastery, Priority


                IsDeleted = item.ContainsKey("IsDeleted")
                    ? (item["IsDeleted"].BOOL.HasValue
                        ? item["IsDeleted"].BOOL.Value
                        : (item["IsDeleted"].S != null && (item["IsDeleted"].S == "true" || item["IsDeleted"].S == "True")))
                    : false,
                DeletedAt = ParseDateTime(item.GetValueOrDefault("DeletedAt"))
            };
        }
        catch (Exception ex)
        {
            // Log lỗi và toàn bộ item để debug
            Console.WriteLine("[ERROR] Exception in MapFromDynamoDb: " + ex.Message);
            Console.WriteLine("[ERROR] Raw item: " + System.Text.Json.JsonSerializer.Serialize(item));
            throw;
        }
    }

    private static Dictionary<string, AttributeValue> MapToDynamoDb(Atom atom)
    {
        var item = new Dictionary<string, AttributeValue>
        {
            ["AtomId"] = new AttributeValue { S = atom.AtomId },
            ["UserId"] = new AttributeValue { S = atom.UserId ?? string.Empty },
            ["NoteId"] = new AttributeValue { S = atom.NoteId ?? string.Empty },
            ["Title"] = new AttributeValue { S = atom.Title ?? string.Empty },
            ["Content"] = new AttributeValue { S = atom.Content ?? string.Empty },
            ["Type"] = new AttributeValue { S = atom.Type ?? "concept" },
            ["CreatedAt"] = new AttributeValue { S = atom.CreatedAt.ToString("o") },
            ["UpdatedAt"] = new AttributeValue { S = atom.UpdatedAt.HasValue ? atom.UpdatedAt.Value.ToString("o") : string.Empty },
            ["IsArchived"] = new AttributeValue { BOOL = atom.IsArchived },
            ["IsDeleted"] = new AttributeValue { BOOL = atom.IsDeleted },
            ["DeletedAt"] = new AttributeValue { S = atom.DeletedAt.HasValue && atom.DeletedAt.Value != DateTime.MinValue ? atom.DeletedAt.Value.ToString("o") : string.Empty }
        };
        //Add mindmap attribute after generating mindmap
        if (!string.IsNullOrEmpty(atom.ParentAtomId))
            item["ParentAtomId"] = new AttributeValue { S = atom.ParentAtomId };

        if (atom.ChildAtomIds != null && atom.ChildAtomIds.Count > 0)
            item["ChildAtomIds"] = new AttributeValue { SS = atom.ChildAtomIds };

        if (!string.IsNullOrEmpty(atom.Description))
            item["Description"] = new AttributeValue { S = atom.Description };

        // Add optional fields if they have values
        if (atom.ImportanceScore.HasValue)
        {
            item["ImportanceScore"] = new AttributeValue { N = atom.ImportanceScore.Value.ToString() };
        }

        if (atom.DifficultyScore.HasValue)
        {
            item["DifficultyScore"] = new AttributeValue { N = atom.DifficultyScore.Value.ToString() };
        }

        if (atom.PositionX.HasValue)
        {
            item["PositionX"] = new AttributeValue { N = atom.PositionX.Value.ToString() };
        }

        if (atom.PositionY.HasValue)
        {
            item["PositionY"] = new AttributeValue { N = atom.PositionY.Value.ToString() };
        }

        if (atom.Tags != null && atom.Tags.Any())
        {
            item["Tags"] = new AttributeValue { SS = atom.Tags.ToList() };
        }
        return item;
    }

    private static decimal? ParseDecimal(AttributeValue attributeValue)
    {
        if (attributeValue?.N != null && decimal.TryParse(attributeValue.N, out var result))
            return result;
        return null;
    }

    private static int ParseInt(AttributeValue attributeValue)
    {
        if (attributeValue?.N != null && int.TryParse(attributeValue.N, out var result))
            return result;
        return 0;
    }

    private static DateTime? ParseDateTime(AttributeValue attributeValue)
    {
        if (attributeValue?.S != null && DateTime.TryParse(attributeValue.S, out var result))
            return result;
        return null;
    }

    private static T ParseEnum<T>(string value) where T : struct, Enum
    {
        if (string.IsNullOrEmpty(value))
            return default(T);

        if (Enum.TryParse<T>(value, out var result))
            return result;

        return default(T);
    }

    // ParseLevelContent method removed - LevelContent field no longer used

    private static int? ParseNullableInt(AttributeValue attributeValue)
    {
        if (attributeValue?.N == null)
            return null;

        return int.TryParse(attributeValue.N, out var result) ? result : null;
    }

    private static double ParseDouble(AttributeValue attributeValue)
    {
        if (attributeValue?.N == null)
            return 0.0;

        return double.TryParse(attributeValue.N, NumberStyles.Float, CultureInfo.InvariantCulture, out var result)
            ? result
            : 0.0;
    }

    private static double? ParseNullableDouble(AttributeValue attributeValue)
    {
        if (attributeValue?.N == null)
            return null;

        return double.TryParse(attributeValue.N, NumberStyles.Float, CultureInfo.InvariantCulture, out var result)
            ? result
            : null;
    }

    private static float? ParseNullableFloat(AttributeValue attributeValue)
    {
        if (attributeValue?.N == null)
            return null;
        return float.TryParse(attributeValue.N, out var result) ? result : null;
    }
}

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
        //Console.WriteLine($"AtomRepository: Querying DynamoDB for atom ID: '{atomId}' in table: '{_tableName}'");

        var request = new GetItemRequest
        {
            TableName = _tableName,
            Key = new Dictionary<string, AttributeValue>
            {
                ["AtomId"] = new AttributeValue { S = atomId }
            }
        };

        var response = await _dynamoDb.GetItemAsync(request);

        //Console.WriteLine($"AtomRepository: DynamoDB response - IsItemSet: {response.IsItemSet}");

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

    private static Atom MapFromDynamoDb(Dictionary<string, AttributeValue> item)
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
            CurrentInterval = ParseInt(item.GetValueOrDefault("CurrentInterval")),
            EaseFactor = ParseDecimal(item.GetValueOrDefault("EaseFactor")) ?? 2.5m,
            ReviewCount = ParseInt(item.GetValueOrDefault("ReviewCount")),
            LastReviewDate = item.GetValueOrDefault("LastReviewDate")?.S,
            Tags = item.GetValueOrDefault("Tags")?.SS?.ToHashSet() ?? new HashSet<string>(),
            CreatedAt = ParseDateTime(item.GetValueOrDefault("CreatedAt")) ?? DateTime.UtcNow,
            UpdatedAt = ParseDateTime(item.GetValueOrDefault("UpdatedAt")) ?? DateTime.UtcNow,
            IsArchived = item.GetValueOrDefault("IsArchived")?.BOOL ?? false,
            ParentAtomId = item.GetValueOrDefault("ParentAtomId")?.S,
            ChildAtomIds = item.GetValueOrDefault("ChildAtomIds")?.SS?.ToList() ?? new List<string>(),
            Description = item.GetValueOrDefault("Description")?.S,

            // Level-specific fields
            Level1Status = ParseEnum<AtomLevelStatus>(item.GetValueOrDefault("Level1Status")?.S),
            Level2Status = ParseEnum<AtomLevelStatus>(item.GetValueOrDefault("Level2Status")?.S),
            Level3Status = ParseEnum<AtomLevelStatus>(item.GetValueOrDefault("Level3Status")?.S),
            Level1CorrectCount = ParseInt(item.GetValueOrDefault("Level1CorrectCount")),
            // Level2CorrectCount and Level3CorrectCount removed - single attempt only
            Level1AttemptCount = ParseInt(item.GetValueOrDefault("Level1AttemptCount")),
            // Level2AttemptCount and Level3AttemptCount removed - single attempt only
            LastLevel1Date = item.GetValueOrDefault("LastLevel1Date")?.S,
            LastLevel2Date = item.GetValueOrDefault("LastLevel2Date")?.S,
            LastLevel3Date = item.GetValueOrDefault("LastLevel3Date")?.S,
            LastReviewedToday = item.GetValueOrDefault("LastReviewedToday")?.S,
            // New priority-based fields
            Level1AttemptsUsed = ParseNullableInt(item.GetValueOrDefault("Level1AttemptsUsed")),
            Level2Mastery = ParseNullableDouble(item.GetValueOrDefault("Level2Mastery")),
            Level3Mastery = ParseNullableDouble(item.GetValueOrDefault("Level3Mastery")),
            Priority = ParseDouble(item.GetValueOrDefault("Priority")),
            Level = ParseInt(item.GetValueOrDefault("Level")) > 0 ? ParseInt(item.GetValueOrDefault("Level")) : 1,
            MasteryStatus = ParseEnum<AtomMasteryStatus>(item.GetValueOrDefault("MasteryStatus")?.S),
            LevelContent = ParseLevelContent(item.GetValueOrDefault("LevelContent")?.S),
            IsDeleted = item.ContainsKey("IsDeleted")
                ? (item["IsDeleted"].BOOL.HasValue
                    ? item["IsDeleted"].BOOL.Value
                    : (item["IsDeleted"].S != null && (item["IsDeleted"].S == "true" || item["IsDeleted"].S == "True")))
                : false,
            DeletedAt = ParseDateTime(item.GetValueOrDefault("DeletedAt"))
        };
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
            ["CurrentInterval"] = new AttributeValue { N = atom.CurrentInterval.ToString() },
            ["EaseFactor"] = new AttributeValue { N = atom.EaseFactor.ToString() },
            ["ReviewCount"] = new AttributeValue { N = atom.ReviewCount.ToString() },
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



        if (!string.IsNullOrEmpty(atom.LastReviewDate))
        {
            item["LastReviewDate"] = new AttributeValue { S = atom.LastReviewDate };
        }

        if (atom.Tags != null && atom.Tags.Any())
        {
            item["Tags"] = new AttributeValue { SS = atom.Tags.ToList() };
        }

        // Level-specific fields
        item["Level1Status"] = new AttributeValue { S = atom.Level1Status.ToString() };
        item["Level2Status"] = new AttributeValue { S = atom.Level2Status.ToString() };
        item["Level3Status"] = new AttributeValue { S = atom.Level3Status.ToString() };
        item["Level1CorrectCount"] = new AttributeValue { N = atom.Level1CorrectCount.ToString() };
        // Level2CorrectCount and Level3CorrectCount removed - single attempt only
        item["Level1AttemptCount"] = new AttributeValue { N = atom.Level1AttemptCount.ToString() };
        // Level2AttemptCount and Level3AttemptCount removed - single attempt only
        item["MasteryStatus"] = new AttributeValue { S = atom.MasteryStatus.ToString() };

        if (!string.IsNullOrEmpty(atom.LastLevel1Date))
            item["LastLevel1Date"] = new AttributeValue { S = atom.LastLevel1Date };
        if (!string.IsNullOrEmpty(atom.LastLevel2Date))
            item["LastLevel2Date"] = new AttributeValue { S = atom.LastLevel2Date };
        if (!string.IsNullOrEmpty(atom.LastLevel3Date))
            item["LastLevel3Date"] = new AttributeValue { S = atom.LastLevel3Date };
        if (!string.IsNullOrEmpty(atom.LastReviewedToday))
            item["LastReviewedToday"] = new AttributeValue { S = atom.LastReviewedToday };
        // New priority-based fields
        if (atom.Level1AttemptsUsed.HasValue)
            item["Level1AttemptsUsed"] = new AttributeValue { N = atom.Level1AttemptsUsed.Value.ToString() };
        if (atom.Level2Mastery.HasValue)
            item["Level2Mastery"] = new AttributeValue { N = atom.Level2Mastery.Value.ToString() };
        if (atom.Level3Mastery.HasValue)
            item["Level3Mastery"] = new AttributeValue { N = atom.Level3Mastery.Value.ToString() };
        item["Priority"] = new AttributeValue { N = atom.Priority.ToString() };
        item["Level"] = new AttributeValue { N = atom.Level.ToString() };

        if (atom.LevelContent != null)
            item["LevelContent"] = new AttributeValue { S = JsonHelper.Serialize(atom.LevelContent) };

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

    private static AtomLevelContent ParseLevelContent(string json)
    {
        if (string.IsNullOrEmpty(json))
            return new AtomLevelContent();

        try
        {
            return JsonHelper.Deserialize<AtomLevelContent>(json) ?? new AtomLevelContent();
        }
        catch
        {
            return new AtomLevelContent();
        }
    }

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
}

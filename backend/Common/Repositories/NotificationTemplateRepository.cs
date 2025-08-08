using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;
using Amazon.DynamoDBv2;
using Amazon.DynamoDBv2.Model;
using Common.Models;

namespace Common.Repositories
{
    public class NotificationTemplateRepository : INotificationTemplateRepository
    {
        private readonly IAmazonDynamoDB _dynamoDb;
        private readonly string _tableName = "NotificationTemplates";

        public NotificationTemplateRepository(IAmazonDynamoDB dynamoDb)
        {
            _dynamoDb = dynamoDb;
        }

        public async Task<NotificationTemplate> GetByIdAsync(string templateId)
        {
            try
            {
                var request = new GetItemRequest
                {
                    TableName = _tableName,
                    Key = new Dictionary<string, AttributeValue>
                    {
                        ["TemplateId"] = new AttributeValue { S = templateId }
                    }
                };

                var response = await _dynamoDb.GetItemAsync(request);
                return response.IsItemSet ? MapFromDynamoDb(response.Item) : null;
            }
            catch (Exception ex)
            {
                Console.WriteLine($"[NotificationTemplateRepository] Error getting template: {ex.Message}");
                throw;
            }
        }

        public async Task<NotificationTemplate> GetByTypeAndSubTypeAsync(string type, string subType, string language = "en-US")
        {
            try
            {
                Console.WriteLine($"[NotificationTemplateRepository] Querying template: {type}:{subType}:{language}");

                // Use the TypeSubTypeIndex GSI for efficient lookup
                var request = new QueryRequest
                {
                    TableName = _tableName,
                    IndexName = "TypeSubTypeIndex",
                    KeyConditionExpression = "#type = :type AND #subType = :subType",
                    FilterExpression = "#language = :language AND IsActive = :active",
                    ExpressionAttributeNames = new Dictionary<string, string>
                    {
                        ["#type"] = "Type",
                        ["#subType"] = "SubType",
                        ["#language"] = "Language"
                    },
                    ExpressionAttributeValues = new Dictionary<string, AttributeValue>
                    {
                        [":type"] = new AttributeValue { S = type },
                        [":subType"] = new AttributeValue { S = subType },
                        [":language"] = new AttributeValue { S = language },
                        [":active"] = new AttributeValue { BOOL = true }
                    },
                    Limit = 1
                };

                var response = await _dynamoDb.QueryAsync(request);

                if (response.Items.Count > 0)
                {
                    Console.WriteLine($"[NotificationTemplateRepository] Found template: {type}:{subType}");
                    return MapFromDynamoDb(response.Items.First());
                }

                Console.WriteLine($"[NotificationTemplateRepository] Template not found: {type}:{subType}:{language}");
                return null;
            }
            catch (Exception ex)
            {
                Console.WriteLine($"[NotificationTemplateRepository] Error getting template by type: {ex.Message}");
                throw;
            }
        }

        public async Task<List<NotificationTemplate>> GetByTypeAsync(string type, string language = "en-US")
        {
            try
            {
                var request = new ScanRequest
                {
                    TableName = _tableName,
                    FilterExpression = "#type = :type AND #language = :language AND IsActive = :active",
                    ExpressionAttributeNames = new Dictionary<string, string>
                    {
                        ["#type"] = "Type",
                        ["#language"] = "Language"
                    },
                    ExpressionAttributeValues = new Dictionary<string, AttributeValue>
                    {
                        [":type"] = new AttributeValue { S = type },
                        [":language"] = new AttributeValue { S = language },
                        [":active"] = new AttributeValue { BOOL = true }
                    }
                };

                var response = await _dynamoDb.ScanAsync(request);
                return response.Items.Select(MapFromDynamoDb).ToList();
            }
            catch (Exception ex)
            {
                Console.WriteLine($"[NotificationTemplateRepository] Error getting templates by type: {ex.Message}");
                throw;
            }
        }

        public async Task<List<NotificationTemplate>> GetAllActiveAsync(string language = "en-US")
        {
            try
            {
                var request = new ScanRequest
                {
                    TableName = _tableName,
                    FilterExpression = "#language = :language AND IsActive = :active",
                    ExpressionAttributeNames = new Dictionary<string, string>
                    {
                        ["#language"] = "Language"
                    },
                    ExpressionAttributeValues = new Dictionary<string, AttributeValue>
                    {
                        [":language"] = new AttributeValue { S = language },
                        [":active"] = new AttributeValue { BOOL = true }
                    }
                };

                var response = await _dynamoDb.ScanAsync(request);
                return response.Items.Select(MapFromDynamoDb).ToList();
            }
            catch (Exception ex)
            {
                Console.WriteLine($"[NotificationTemplateRepository] Error getting all active templates: {ex.Message}");
                throw;
            }
        }

        public async Task<NotificationTemplate> CreateAsync(NotificationTemplate template)
        {
            try
            {
                if (string.IsNullOrEmpty(template.TemplateId))
                    template.TemplateId = Guid.NewGuid().ToString();

                template.CreatedAt = DateTime.UtcNow;
                template.UpdatedAt = DateTime.UtcNow;

                var item = MapToDynamoDb(template);
                var request = new PutItemRequest
                {
                    TableName = _tableName,
                    Item = item
                };

                await _dynamoDb.PutItemAsync(request);
                return template;
            }
            catch (Exception ex)
            {
                Console.WriteLine($"[NotificationTemplateRepository] Error creating template: {ex.Message}");
                throw;
            }
        }

        public async Task<NotificationTemplate> UpdateAsync(NotificationTemplate template)
        {
            try
            {
                template.UpdatedAt = DateTime.UtcNow;
                template.Version++;

                var item = MapToDynamoDb(template);
                var request = new PutItemRequest
                {
                    TableName = _tableName,
                    Item = item
                };

                await _dynamoDb.PutItemAsync(request);
                return template;
            }
            catch (Exception ex)
            {
                Console.WriteLine($"[NotificationTemplateRepository] Error updating template: {ex.Message}");
                throw;
            }
        }

        public async Task DeleteAsync(string templateId)
        {
            try
            {
                var request = new DeleteItemRequest
                {
                    TableName = _tableName,
                    Key = new Dictionary<string, AttributeValue>
                    {
                        ["TemplateId"] = new AttributeValue { S = templateId }
                    }
                };

                await _dynamoDb.DeleteItemAsync(request);
            }
            catch (Exception ex)
            {
                Console.WriteLine($"[NotificationTemplateRepository] Error deleting template: {ex.Message}");
                throw;
            }
        }

        public async Task<bool> ExistsAsync(string type, string subType, string language = "en-US")
        {
            var template = await GetByTypeAndSubTypeAsync(type, subType, language);
            return template != null;
        }

        public async Task InitializeDefaultTemplatesAsync()
        {
            try
            {
                var defaultTemplates = DefaultNotificationTemplates.GetDefaultTemplates();
                
                foreach (var template in defaultTemplates)
                {
                    var exists = await ExistsAsync(template.Type, template.SubType, template.Language);
                    if (!exists)
                    {
                        await CreateAsync(template);
                        Console.WriteLine($"[NotificationTemplateRepository] Created default template: {template.Type}_{template.SubType}");
                    }
                }
            }
            catch (Exception ex)
            {
                Console.WriteLine($"[NotificationTemplateRepository] Error initializing default templates: {ex.Message}");
                throw;
            }
        }

        public async Task<List<NotificationTemplate>> GetAllAsync()
        {
            try
            {
                var request = new ScanRequest
                {
                    TableName = _tableName
                };

                var response = await _dynamoDb.ScanAsync(request);
                return response.Items.Select(MapFromDynamoDb).ToList();
            }
            catch (Exception ex)
            {
                Console.WriteLine($"[NotificationTemplateRepository] Error getting all templates: {ex.Message}");
                throw;
            }
        }

        private Dictionary<string, AttributeValue> MapToDynamoDb(NotificationTemplate template)
        {
            var item = new Dictionary<string, AttributeValue>
            {
                ["TemplateId"] = new AttributeValue { S = template.TemplateId },
                ["Type"] = new AttributeValue { S = template.Type },
                ["SubType"] = new AttributeValue { S = template.SubType },
                ["Language"] = new AttributeValue { S = template.Language },
                ["TitleTemplate"] = new AttributeValue { S = template.TitleTemplate ?? string.Empty },
                ["BodyTemplate"] = new AttributeValue { S = template.BodyTemplate ?? string.Empty },
                ["ActionTextTemplate"] = new AttributeValue { S = template.ActionTextTemplate ?? string.Empty },
                ["ActionUrlTemplate"] = new AttributeValue { S = template.ActionUrlTemplate ?? string.Empty },
                ["Priority"] = new AttributeValue { S = template.Priority },
                ["IsActive"] = new AttributeValue { BOOL = template.IsActive },
                ["CreatedAt"] = new AttributeValue { S = template.CreatedAt.ToString("o") },
                ["UpdatedAt"] = new AttributeValue { S = template.UpdatedAt.ToString("o") },
                ["CreatedBy"] = new AttributeValue { S = template.CreatedBy },
                ["Version"] = new AttributeValue { N = template.Version.ToString() }
            };

            if (template.Variables?.Any() == true)
            {
                item["Variables"] = new AttributeValue { SS = template.Variables };
            }

            return item;
        }

        private NotificationTemplate MapFromDynamoDb(Dictionary<string, AttributeValue> item)
        {
            if (item == null || !item.ContainsKey("TemplateId"))
                return null;

            var template = new NotificationTemplate
            {
                TemplateId = item["TemplateId"].S,
                Type = item.ContainsKey("Type") ? item["Type"].S : string.Empty,
                SubType = item.ContainsKey("SubType") ? item["SubType"].S : string.Empty,
                Language = item.ContainsKey("Language") ? item["Language"].S : "en-US",
                TitleTemplate = item.ContainsKey("TitleTemplate") ? item["TitleTemplate"].S : string.Empty,
                BodyTemplate = item.ContainsKey("BodyTemplate") ? item["BodyTemplate"].S : string.Empty,
                ActionTextTemplate = item.ContainsKey("ActionTextTemplate") ? item["ActionTextTemplate"].S : string.Empty,
                ActionUrlTemplate = item.ContainsKey("ActionUrlTemplate") ? item["ActionUrlTemplate"].S : string.Empty,
                Priority = item.ContainsKey("Priority") ? item["Priority"].S : "MEDIUM",
                IsActive = item.ContainsKey("IsActive") ? (item["IsActive"].BOOL ?? true) : true,
                CreatedBy = item.ContainsKey("CreatedBy") ? item["CreatedBy"].S : "system"
            };

            if (item.ContainsKey("CreatedAt") && DateTime.TryParse(item["CreatedAt"].S, out var createdAt))
                template.CreatedAt = createdAt;

            if (item.ContainsKey("UpdatedAt") && DateTime.TryParse(item["UpdatedAt"].S, out var updatedAt))
                template.UpdatedAt = updatedAt;

            if (item.ContainsKey("Version") && int.TryParse(item["Version"].N, out var version))
                template.Version = version;

            if (item.ContainsKey("Variables") && item["Variables"].SS?.Any() == true)
                template.Variables = item["Variables"].SS;

            return template;
        }
    }
}

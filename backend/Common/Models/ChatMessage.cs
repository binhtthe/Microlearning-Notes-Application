using Amazon.DynamoDBv2.DataModel;

namespace Common.Models
{
    [DynamoDBTable("ChatSessions")]
    public class ChatMessage
    {
        [DynamoDBHashKey]
        public string ChatId { get; set; }

        [DynamoDBRangeKey]
        public string Timestamp { get; set; }

        [DynamoDBProperty]
        public string UserId { get; set; }

        [DynamoDBProperty]
        public string UserMessage { get; set; }

        [DynamoDBProperty]
        public string AgentReply { get; set; }

        [DynamoDBProperty]
        public DateTime CreatedAt { get; set; }
    }
}

using Amazon.DynamoDBv2;
using Amazon.DynamoDBv2.DataModel;
using Amazon.DynamoDBv2.DocumentModel;
using Common.Models;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;

namespace Common.Repositories
{
    public class ChatRepository : IChatRepository
    {
        private readonly DynamoDBContext _context;

        public ChatRepository()
        {
            var client = new AmazonDynamoDBClient();
            _context = new DynamoDBContext(client);
        }

        public async Task SaveMessage(ChatMessage message)
        {
            // Ensure we have a valid GUID for ChatId
            if (string.IsNullOrEmpty(message.ChatId))
            {
                message.ChatId = Guid.NewGuid().ToString();
            }

            // Set timestamp if not provided
            if (string.IsNullOrEmpty(message.Timestamp))
            {
                message.Timestamp = DateTimeOffset.UtcNow.ToString("yyyy-MM-ddTHH:mm:ss.fffZ");
            }

            // Set CreatedAt if not provided
            if (message.CreatedAt == default(DateTime))
            {
                message.CreatedAt = DateTime.UtcNow;
            }

            await _context.SaveAsync(message);
        }

        public async Task<List<ChatMessage>> GetChatHistory(string chatId)
        {
            var query = _context.QueryAsync<ChatMessage>(chatId);
            var result = await query.GetRemainingAsync();
            return result.OrderBy(m => m.Timestamp).ToList();
        }

        public async Task<List<ChatMessage>> GetChatSessionsByUserIdAsync(string userId)
        {
            // Use scan to find all messages for a user
            var conditions = new List<ScanCondition>
            {
                new ScanCondition("UserId", ScanOperator.Equal, userId)
            };

            var result = await _context.ScanAsync<ChatMessage>(conditions).GetRemainingAsync();

            // Group by ChatId and return the most recent message from each chat
            var groupedSessions = result
                .GroupBy(m => m.ChatId)
                .Select(group => group.OrderByDescending(m => m.CreatedAt).First())
                .OrderByDescending(m => m.CreatedAt)
                .ToList();

            return groupedSessions;
        }

        public async Task<List<string>> GetChatIdsByUserIdAsync(string userId)
        {
            var conditions = new List<ScanCondition>
            {
                new ScanCondition("UserId", ScanOperator.Equal, userId)
            };

            var result = await _context.ScanAsync<ChatMessage>(conditions).GetRemainingAsync();

            return result
                .GroupBy(m => m.ChatId)
                .Select(group => group.Key)
                .OrderByDescending(chatId =>
                    result.Where(m => m.ChatId == chatId).Max(m => m.CreatedAt))
                .ToList();
        }
        public async Task<int> DeleteChatAsync(string chatId)
        {
            // First, get all messages for this chat
            var query = _context.QueryAsync<ChatMessage>(chatId);
            var messages = await query.GetRemainingAsync();

            if (messages.Count == 0)
            {
                return 0; // No messages found for this chatId
            }

            // Delete all messages in batch
            var batchDelete = _context.CreateBatchWrite<ChatMessage>();
            foreach (var message in messages)
            {
                batchDelete.AddDeleteItem(message);
            }

            await batchDelete.ExecuteAsync();

            return messages.Count;
        }
    }
}
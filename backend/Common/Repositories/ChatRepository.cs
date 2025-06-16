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
            // Giả định bạn đã tạo GSI: UserId-index
            var conditions = new List<ScanCondition>
            {
                new ScanCondition("UserId", ScanOperator.Equal, userId)
            };

            var result = await _context.ScanAsync<ChatMessage>(conditions).GetRemainingAsync();
            return result;
        }
    }
}

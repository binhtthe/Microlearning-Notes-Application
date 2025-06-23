using Common.Models;
using System.Collections.Generic;
using System.Threading.Tasks;

namespace Common.Repositories
{
    public interface IChatRepository
    {
        Task SaveMessage(ChatMessage message);
        Task<List<ChatMessage>> GetChatHistory(string chatId);
        Task<List<ChatMessage>> GetChatSessionsByUserIdAsync(string userId);
        Task<List<string>> GetChatIdsByUserIdAsync(string userId);
        Task<int> DeleteChatAsync(string chatId);
    }
}
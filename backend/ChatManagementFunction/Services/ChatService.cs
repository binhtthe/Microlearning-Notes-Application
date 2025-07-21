using Common.Models;
using Common.Repositories;
using System.Collections.Generic;
using System.Threading.Tasks;

namespace ChatManagementFunction.Services
{
    public class ChatService
    {
        private readonly IChatRepository _repository;

        public ChatService(IChatRepository repository)
        {
            _repository = repository;
        }
//test
//test
        public Task SaveChatMessage(ChatMessage message)
        {
            return _repository.SaveMessage(message);
        }

        public Task<List<ChatMessage>> GetChatHistory(string chatId)
        {
            return _repository.GetChatHistory(chatId);
        }

        public Task<List<ChatMessage>> GetChatSessionsByUserId(string userId)
        {
            return _repository.GetChatSessionsByUserIdAsync(userId);
        }

        public Task<List<string>> GetChatIdsByUserId(string userId)
        {
            return _repository.GetChatIdsByUserIdAsync(userId);
        }
        public Task<int> DeleteChat(string chatId)
        {
            return _repository.DeleteChatAsync(chatId);
        }
    }
}
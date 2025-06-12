using Amazon.Lambda.APIGatewayEvents;
using Common.Responses;
using Common.Helpers;
using NoteManagementFunction.Services;

namespace NoteManagementFunction.Handlers
{
    public class GetUserLearningStatisticsHandler
    {
        private readonly NoteService _noteService;

        public GetUserLearningStatisticsHandler(NoteService noteService)
        {
            _noteService = noteService;
        }

        public async Task<APIGatewayHttpApiV2ProxyResponse> HandleAsync(APIGatewayHttpApiV2ProxyRequest request, string userId)
        {
            Console.WriteLine($"[DEBUG] GetUserLearningStatisticsHandler received userId: {userId}");

            var userLearningStatistics = await _noteService.GetStatsAsync(userId);

            return new APIGatewayHttpApiV2ProxyResponse
            {
                StatusCode = 200,
                Body = JsonHelper.Serialize(new ApiResponse<NoteStatsResponse>
                {
                    Success = true,
                    Data = userLearningStatistics,
                    Message = "User learning statistics retrieved successfully"
                }),
                Headers = new Dictionary<string, string> { { "Content-Type", "application/json" } }
            };
        }
    }
}
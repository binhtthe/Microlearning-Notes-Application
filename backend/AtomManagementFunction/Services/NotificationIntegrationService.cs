using System;
using System.Collections.Generic;
using System.Net.Http;
using System.Text;
using System.Threading.Tasks;
using Amazon.Lambda.Core;
using Common.Helpers;

namespace AtomManagementFunction.Services
{
    /// <summary>
    /// Service for integrating with the NotificationFunction to create event-driven notifications
    /// </summary>
    public class NotificationIntegrationService
    {
        private readonly HttpClient _httpClient;
        private readonly string _notificationApiUrl;
        private readonly ILambdaLogger _logger;

        public NotificationIntegrationService(HttpClient httpClient, ILambdaLogger logger)
        {
            _httpClient = httpClient ?? throw new ArgumentNullException(nameof(httpClient));
            _logger = logger ?? throw new ArgumentNullException(nameof(logger));
            
            // Get the notification API URL from environment variable or use default
            _notificationApiUrl = Environment.GetEnvironmentVariable("NOTIFICATION_API_URL") 
                ?? "https://2s042tnyea.execute-api.ap-southeast-1.amazonaws.com/notifications";
        }

        /// <summary>
        /// Creates a notification for atom extraction completion
        /// </summary>
        public async Task<bool> CreateAtomsExtractedNotificationAsync(string userId, string noteId, string noteTitle, int atomCount)
        {
            try
            {
                if (string.IsNullOrEmpty(userId) || userId == "anonymous")
                {
                    _logger.LogInformation("[NotificationIntegration] Skipping atoms extracted notification for anonymous user");
                    return true;
                }

                _logger.LogInformation($"[NotificationIntegration] Creating atoms_extracted notification for user {userId}");

                var notificationRequest = new
                {
                    userId = userId,
                    type = "CONTENT_UPDATE",
                    subType = "atoms_extracted",
                    variables = new Dictionary<string, object>
                    {
                        { "noteTitle", noteTitle ?? "Untitled Note" },
                        { "noteId", noteId },
                        { "atomCount", atomCount },
                        { "extractedAt", DateTime.UtcNow.ToString("yyyy-MM-dd HH:mm:ss") }
                    }
                };

                var json = JsonHelper.Serialize(notificationRequest);
                var content = new StringContent(json, Encoding.UTF8, "application/json");

                _logger.LogInformation($"[NotificationIntegration] Sending request to {_notificationApiUrl}/from-template");
                
                var response = await _httpClient.PostAsync($"{_notificationApiUrl}/from-template", content);
                
                if (response.IsSuccessStatusCode)
                {
                    var responseBody = await response.Content.ReadAsStringAsync();
                    _logger.LogInformation($"[NotificationIntegration] Atoms extracted notification sent successfully: {responseBody}");
                    return true;
                }
                else
                {
                    var errorBody = await response.Content.ReadAsStringAsync();
                    _logger.LogWarning($"[NotificationIntegration] Failed to send atoms extracted notification. Status: {response.StatusCode}, Body: {errorBody}");
                    return false;
                }
            }
            catch (Exception ex)
            {
                _logger.LogError($"[NotificationIntegration] Error creating atoms extracted notification: {ex.Message}");
                return false;
            }
        }

        /// <summary>
        /// Gets note title by note ID for notification purposes
        /// </summary>
        public async Task<string> GetNoteTitleAsync(string noteId)
        {
            try
            {
                if (string.IsNullOrEmpty(noteId))
                    return "Untitled Note";

                // Try to get note title from Notes API
                var notesApiUrl = Environment.GetEnvironmentVariable("NOTES_API_URL") 
                    ?? "https://2s042tnyea.execute-api.ap-southeast-1.amazonaws.com/notes";

                var response = await _httpClient.GetAsync($"{notesApiUrl}/{noteId}");
                
                if (response.IsSuccessStatusCode)
                {
                    var responseBody = await response.Content.ReadAsStringAsync();
                    var noteData = JsonHelper.Deserialize<dynamic>(responseBody);
                    
                    // Try to extract title from response
                    if (noteData?.data?.title != null)
                    {
                        return noteData.data.title.ToString();
                    }
                }
                
                _logger.LogWarning($"[NotificationIntegration] Could not retrieve note title for noteId: {noteId}");
                return "Untitled Note";
            }
            catch (Exception ex)
            {
                _logger.LogWarning($"[NotificationIntegration] Error retrieving note title: {ex.Message}");
                return "Untitled Note";
            }
        }
    }
}

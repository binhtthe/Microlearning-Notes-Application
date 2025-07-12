using System;
using System.Net.Http;
using System.Text;
using System.Text.Json;
using System.Threading.Tasks;
using Amazon.Lambda.Core;
using Common.Models;
using Common.Helpers;

namespace ReviewSystemFunction.Services
{
    /// <summary>
    /// Service for calling Python Lambda functions for question generation
    /// Handles communication with Level1, Level2, and Level3 question generation functions
    /// </summary>
    public class PythonLambdaQuestionService : IPythonLambdaQuestionService
    {
        private readonly HttpClient _httpClient;
        private readonly string _level1Endpoint;
        private readonly string _level2Endpoint;
        private readonly string _level3Endpoint;

        public PythonLambdaQuestionService(HttpClient httpClient)
        {
            _httpClient = httpClient;
            
            // Get endpoints from environment variables
            var baseUrl = Environment.GetEnvironmentVariable("PYTHON_LAMBDA_BASE_URL") ?? 
                         "https://2s042tnyea.execute-api.ap-southeast-1.amazonaws.com";
            
            _level1Endpoint = $"{baseUrl}/level1/generate-question";
            _level2Endpoint = $"{baseUrl}/level2/generate-question";
            _level3Endpoint = $"{baseUrl}/level3/generate-question";
        }

        /// <summary>
        /// Generate a Level 1 question using the Python Lambda function
        /// </summary>
        public async Task<PythonLambdaQuestionResponse> GenerateLevel1QuestionAsync(Level1QuestionRequest request, ILambdaContext context)
        {
            try
            {
                context.Logger.LogInformation($"[PythonLambda] Calling Level 1 question generation for atom {request.AtomId}");

                var requestBody = JsonHelper.Serialize(request);

                var httpContent = new StringContent(requestBody, Encoding.UTF8, "application/json");
                var response = await _httpClient.PostAsync(_level1Endpoint, httpContent);

                if (!response.IsSuccessStatusCode)
                {
                    var errorContent = await response.Content.ReadAsStringAsync();
                    context.Logger.LogError($"[PythonLambda] Level 1 API call failed: {response.StatusCode} - {errorContent}");
                    return new PythonLambdaQuestionResponse
                    {
                        Success = false,
                        ErrorMessage = $"Level 1 API call failed: {response.StatusCode}"
                    };
                }

                var responseContent = await response.Content.ReadAsStringAsync();
                context.Logger.LogInformation($"[PythonLambda] Level 1 response: {responseContent}");

                // Parse the response
                var questionData = JsonHelper.Deserialize<JsonElement>(responseContent);
                
                return new PythonLambdaQuestionResponse
                {
                    Success = true,
                    QuestionData = questionData,
                    QuestionType = GetStringProperty(questionData, "questionType") ?? GetStringProperty(questionData, "question_type"),
                    CorrectAnswer = GetStringProperty(questionData, "correctAnswer") ?? GetStringProperty(questionData, "correct_answer"),
                    QuestionText = GetStringProperty(questionData, "question") ?? GetStringProperty(questionData, "questionText"),
                    QuestionId = Guid.NewGuid().ToString()
                };
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[PythonLambda] Error calling Level 1 function: {ex.Message}");
                return new PythonLambdaQuestionResponse
                {
                    Success = false,
                    ErrorMessage = ex.Message
                };
            }
        }

        /// <summary>
        /// Generate a Level 2 question using the Python Lambda function
        /// </summary>
        public async Task<PythonLambdaQuestionResponse> GenerateLevel2QuestionAsync(Level2QuestionRequest request, ILambdaContext context)
        {
            try
            {
                context.Logger.LogInformation($"[PythonLambda] Calling Level 2 question generation for atom {request.AtomId}");

                var requestBody = JsonHelper.Serialize(request);

                var httpContent = new StringContent(requestBody, Encoding.UTF8, "application/json");
                var response = await _httpClient.PostAsync(_level2Endpoint, httpContent);

                if (!response.IsSuccessStatusCode)
                {
                    var errorContent = await response.Content.ReadAsStringAsync();
                    context.Logger.LogError($"[PythonLambda] Level 2 API call failed: {response.StatusCode} - {errorContent}");
                    return new PythonLambdaQuestionResponse
                    {
                        Success = false,
                        ErrorMessage = $"Level 2 API call failed: {response.StatusCode}"
                    };
                }

                var responseContent = await response.Content.ReadAsStringAsync();
                context.Logger.LogInformation($"[PythonLambda] Level 2 response: {responseContent}");

                // Parse the response
                var questionData = JsonHelper.Deserialize<JsonElement>(responseContent);
                
                return new PythonLambdaQuestionResponse
                {
                    Success = true,
                    QuestionData = questionData,
                    QuestionType = "expression", // Level 2 is always expression type
                    CorrectAnswer = GetStringProperty(questionData, "exampleAnswer") ?? GetStringProperty(questionData, "example_answer"),
                    QuestionText = GetStringProperty(questionData, "questionText") ?? GetStringProperty(questionData, "question_text"),
                    QuestionId = Guid.NewGuid().ToString()
                };
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[PythonLambda] Error calling Level 2 function: {ex.Message}");
                return new PythonLambdaQuestionResponse
                {
                    Success = false,
                    ErrorMessage = ex.Message
                };
            }
        }

        /// <summary>
        /// Generate a Level 3 question using the Python Lambda function
        /// </summary>
        public async Task<PythonLambdaQuestionResponse> GenerateLevel3QuestionAsync(Level3QuestionRequest request, ILambdaContext context)
        {
            try
            {
                context.Logger.LogInformation($"[PythonLambda] Calling Level 3 question generation");

                var requestBody = JsonHelper.Serialize(request);

                var httpContent = new StringContent(requestBody, Encoding.UTF8, "application/json");
                var response = await _httpClient.PostAsync(_level3Endpoint, httpContent);

                if (!response.IsSuccessStatusCode)
                {
                    var errorContent = await response.Content.ReadAsStringAsync();
                    context.Logger.LogError($"[PythonLambda] Level 3 API call failed: {response.StatusCode} - {errorContent}");
                    return new PythonLambdaQuestionResponse
                    {
                        Success = false,
                        ErrorMessage = $"Level 3 API call failed: {response.StatusCode}"
                    };
                }

                var responseContent = await response.Content.ReadAsStringAsync();
                context.Logger.LogInformation($"[PythonLambda] Level 3 response: {responseContent}");

                // Parse the response
                var questionData = JsonHelper.Deserialize<JsonElement>(responseContent);
                
                return new PythonLambdaQuestionResponse
                {
                    Success = true,
                    QuestionData = questionData,
                    QuestionType = request.QuestionType, // Use the dynamic question type from request
                    CorrectAnswer = GetStringProperty(questionData, "expectedOutput") ?? GetStringProperty(questionData, "sampleAnswerOutline") ?? GetStringProperty(questionData, "sample_answer_outline") ?? "No specific correct answer - evaluated based on criteria",
                    QuestionText = GetStringProperty(questionData, "scenario") + " " + GetStringProperty(questionData, "task"),
                    QuestionId = Guid.NewGuid().ToString()
                };
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[PythonLambda] Error calling Level 3 function: {ex.Message}");
                return new PythonLambdaQuestionResponse
                {
                    Success = false,
                    ErrorMessage = ex.Message
                };
            }
        }

        /// <summary>
        /// Helper method to safely get string property from JsonElement
        /// </summary>
        private string GetStringProperty(JsonElement element, string propertyName)
        {
            try
            {
                if (element.TryGetProperty(propertyName, out var property))
                {
                    return property.GetString();
                }
                return null;
            }
            catch
            {
                return null;
            }
        }
    }
}

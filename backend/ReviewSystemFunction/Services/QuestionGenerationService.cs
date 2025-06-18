using System.Text.Json;
using Amazon.Lambda.Core;
using Common.Models;

namespace ReviewSystemFunction.Services
{
    /// <summary>
    /// Service that generates dynamic questions by calling Python Lambda function
    /// </summary>
    public class QuestionGenerationService : IQuestionGenerationService
    {
        private readonly HttpClient _httpClient;
        private readonly string _questionGenerationApiUrl;

        public QuestionGenerationService()
        {
            _httpClient = new HttpClient();
            _httpClient.Timeout = TimeSpan.FromSeconds(30);

            // Get the Python Lambda HTTP API URL from environment variable
            _questionGenerationApiUrl = Environment.GetEnvironmentVariable("LEVEL1_QUESTION_GENERATION_API_URL")
                ?? "https://your-level1-http-api-url.execute-api.region.amazonaws.com/generate-level1-question";
        }

        public async Task<GeneratedQuestionData> GenerateLevel1QuestionAsync(
            string atomId,
            string atomContent,
            string lastQuestionType,
            List<string> preferredQuestionTypes,
            ILambdaContext context)
        {
            context.Logger.LogInformation($"Generating Level 1 question for atom {atomId}");

            try
            {
                var result = await CallQuestionGenerationApiAsync(
                    atomId,
                    atomContent,
                    1, // Level 1
                    lastQuestionType,
                    preferredQuestionTypes,
                    context
                );

                if (result.ContainsKey("error"))
                {
                    context.Logger.LogError($"Question generation API error: {result["error"]}");
                    return CreateFallbackLevel1Question(atomId, atomContent);
                }

                return ParseGeneratedQuestion(result);
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"Error generating Level 1 question: {ex.Message}");
                return CreateFallbackLevel1Question(atomId, atomContent);
            }
        }

        public async Task<GeneratedQuestionData> GenerateLevel2QuestionAsync(
            string atomId, 
            string atomContent, 
            string noteContent, 
            string lastQuestionType, 
            ILambdaContext context)
        {
            context.Logger.LogInformation($"Generating Level 2 question for atom {atomId}");

            // For now, create a simple Level 2 question
            // TODO: Implement Python script for Level 2 generation
            return new GeneratedQuestionData
            {
                AtomId = atomId,
                Level = 2,
                QuestionType = QuestionTypes.OpenEnded,
                Text = $"Explain the concept described in this atom in your own words.",
                CorrectAnswer = "User should explain the main concept",
                Guidance = "Provide a clear explanation that demonstrates your understanding.",
                Hint = "Focus on the main idea and how it works."
            };
        }

        public async Task<GeneratedQuestionData> GenerateLevel3QuestionAsync(
            string atomId, 
            string atomContent, 
            string noteContent, 
            string lastQuestionType, 
            ILambdaContext context)
        {
            context.Logger.LogInformation($"Generating Level 3 question for atom {atomId}");

            // For now, create a simple Level 3 question
            // TODO: Implement Python script for Level 3 generation
            return new GeneratedQuestionData
            {
                AtomId = atomId,
                Level = 3,
                QuestionType = QuestionTypes.Scenario,
                Text = $"How would you apply this concept in a real-world scenario? Provide a specific example.",
                CorrectAnswer = "User should provide practical application",
                Guidance = "Think of a concrete situation where this concept would be useful.",
                Hint = "Consider practical examples or implementations."
            };
        }

        private async Task<Dictionary<string, object>> CallQuestionGenerationApiAsync(
            string atomId,
            string atomContent,
            int level,
            string lastQuestionType,
            List<string> preferredQuestionTypes,
            ILambdaContext context)
        {
            try
            {
                // Prepare the request payload
                var requestPayload = new
                {
                    atomId = atomId,
                    content = atomContent,
                    level = level,
                    lastQuestionType = lastQuestionType,
                    preferredQuestionTypes = preferredQuestionTypes ?? new List<string>()
                };

                var jsonPayload = JsonSerializer.Serialize(requestPayload);
                var content = new StringContent(jsonPayload, System.Text.Encoding.UTF8, "application/json");

                context.Logger.LogInformation($"Calling question generation API: {_questionGenerationApiUrl}");
                context.Logger.LogInformation($"Request payload: {jsonPayload}");

                // Make the HTTP request
                var response = await _httpClient.PostAsync(_questionGenerationApiUrl, content);

                var responseContent = await response.Content.ReadAsStringAsync();
                context.Logger.LogInformation($"API response status: {response.StatusCode}");
                context.Logger.LogInformation($"API response content: {responseContent}");

                if (!response.IsSuccessStatusCode)
                {
                    context.Logger.LogError($"Question generation API failed with status {response.StatusCode}: {responseContent}");
                    return new Dictionary<string, object> { { "error", $"API call failed: {response.StatusCode}" } };
                }

                if (string.IsNullOrWhiteSpace(responseContent))
                {
                    context.Logger.LogError("Question generation API returned empty response");
                    return new Dictionary<string, object> { { "error", "Empty response from API" } };
                }

                // Parse JSON response - handle Lambda HTTP response format
                var lambdaResponse = JsonSerializer.Deserialize<Dictionary<string, object>>(responseContent);

                // Check if this is a Lambda HTTP response with statusCode and body
                if (lambdaResponse != null && lambdaResponse.ContainsKey("statusCode") && lambdaResponse.ContainsKey("body"))
                {
                    var statusCode = Convert.ToInt32(lambdaResponse["statusCode"]);
                    if (statusCode != 200)
                    {
                        context.Logger.LogError($"Lambda function returned status code: {statusCode}");
                        return new Dictionary<string, object> { { "error", $"Lambda function failed with status {statusCode}" } };
                    }

                    var bodyString = lambdaResponse["body"].ToString();
                    context.Logger.LogInformation($"Lambda response body: {bodyString}");

                    var result = JsonSerializer.Deserialize<Dictionary<string, object>>(bodyString);
                    return result ?? new Dictionary<string, object> { { "error", "Failed to parse Lambda response body" } };
                }
                else
                {
                    // Direct JSON response (not Lambda HTTP format)
                    return lambdaResponse ?? new Dictionary<string, object> { { "error", "Failed to parse JSON response" } };
                }
            }
            catch (HttpRequestException ex)
            {
                context.Logger.LogError($"HTTP request exception calling question generation API: {ex.Message}");
                return new Dictionary<string, object> { { "error", $"HTTP request failed: {ex.Message}" } };
            }
            catch (TaskCanceledException ex)
            {
                context.Logger.LogError($"Question generation API request timed out: {ex.Message}");
                return new Dictionary<string, object> { { "error", "API request timed out" } };
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"Exception calling question generation API: {ex.Message}");
                return new Dictionary<string, object> { { "error", ex.Message } };
            }
        }

        private GeneratedQuestionData ParseGeneratedQuestion(Dictionary<string, object> result)
        {
            var question = new GeneratedQuestionData();

            // Handle both atomId and atom_id (Python uses snake_case)
            if (result.TryGetValue("atomId", out var atomId) || result.TryGetValue("atom_id", out atomId))
                question.AtomId = GetStringValue(atomId);

            if (result.TryGetValue("level", out var level))
                question.Level = GetIntValue(level);

            // Handle both questionType and question_type
            if (result.TryGetValue("questionType", out var questionType) || result.TryGetValue("question_type", out questionType))
                question.QuestionType = GetStringValue(questionType);

            if (result.TryGetValue("text", out var text))
                question.Text = GetStringValue(text);

            // Handle both correctAnswer and correct_answer
            if (result.TryGetValue("correctAnswer", out var correctAnswer) || result.TryGetValue("correct_answer", out correctAnswer))
                question.CorrectAnswer = GetStringValue(correctAnswer);

            if (result.TryGetValue("hint", out var hint))
                question.Hint = GetStringValue(hint);

            if (result.TryGetValue("guidance", out var guidance))
                question.Guidance = GetStringValue(guidance);

            if (result.TryGetValue("front", out var front))
                question.Front = GetStringValue(front);

            if (result.TryGetValue("back", out var back))
                question.Back = GetStringValue(back);

            // Parse options array
            if (result.TryGetValue("options", out var optionsObj) && optionsObj is JsonElement optionsElement)
            {
                if (optionsElement.ValueKind == JsonValueKind.Array)
                {
                    question.Options = optionsElement.EnumerateArray()
                        .Select(e => e.GetString())
                        .Where(s => !string.IsNullOrEmpty(s))
                        .ToList();
                }
            }

            // Parse pairs array for matching questions
            if (result.TryGetValue("pairs", out var pairsObj) && pairsObj is JsonElement pairsElement)
            {
                if (pairsElement.ValueKind == JsonValueKind.Array)
                {
                    question.Pairs = pairsElement.EnumerateArray()
                        .Select(e => new QuestionPair
                        {
                            Term = e.TryGetProperty("term", out var term) ? term.GetString() : "",
                            Description = e.TryGetProperty("description", out var desc) ? desc.GetString() : ""
                        })
                        .ToList();
                }
            }

            return question;
        }

        /// <summary>
        /// Safely extract string value from JsonElement or object
        /// </summary>
        private string GetStringValue(object value)
        {
            if (value == null) return "";

            if (value is JsonElement element)
            {
                return element.ValueKind == JsonValueKind.String ? element.GetString() ?? "" : element.ToString();
            }

            return value.ToString() ?? "";
        }

        /// <summary>
        /// Safely extract int value from JsonElement or object
        /// </summary>
        private int GetIntValue(object value)
        {
            if (value == null) return 0;

            if (value is JsonElement element)
            {
                if (element.ValueKind == JsonValueKind.Number && element.TryGetInt32(out int intValue))
                    return intValue;
                if (element.ValueKind == JsonValueKind.String && int.TryParse(element.GetString(), out int parsedValue))
                    return parsedValue;
                return 0;
            }

            if (int.TryParse(value.ToString(), out int result))
                return result;

            return 0;
        }

        private GeneratedQuestionData CreateFallbackLevel1Question(string atomId, string atomContent)
        {
            // Create a simple fallback question when Python generation fails
            var contentPreview = atomContent.Length > 100 
                ? atomContent.Substring(0, 100) + "..." 
                : atomContent;

            return new GeneratedQuestionData
            {
                AtomId = atomId,
                Level = 1,
                QuestionType = QuestionTypes.MultipleChoice,
                Text = $"What is the main concept described in: {contentPreview}?",
                CorrectAnswer = "The concept described in the content",
                Options = new List<string>
                {
                    "The concept described in the content",
                    "A different concept",
                    "An unrelated topic",
                    "None of the above"
                },
                Hint = "Look for the main idea in the atom content.",
                Guidance = "Choose the option that best describes the main concept."
            };
        }
    }
}

using Amazon.Lambda.Core;
using Common.Models;
using Common.Helpers;
using Common.Responses;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Net.Http;
using System.Text;
using System.Text.Json;
using System.Threading.Tasks;
using Newtonsoft.Json;

namespace ReviewSystemFunction.Services.Unified
{
    /// <summary>
    /// Data model for matching question answer results from frontend
    /// </summary>
    public class MatchingAnswerResult
    {
        public bool IsCorrect { get; set; }
        public int CorrectMatches { get; set; }
        public int TotalPairs { get; set; }
        public string Summary { get; set; } = string.Empty;
    }



    /// <summary>
    /// Unified evaluation service that embeds all level-specific evaluation logic
    /// Integrates Level2 evaluation services directly for better performance and reliability
    /// </summary>
    public class UnifiedEvaluationService : IUnifiedEvaluationService
    {
        private readonly HttpClient _httpClient;
        private readonly string _level2EvaluationApiUrl;
        private readonly string _level3EvaluationApiUrl;

        // Level 2 OpenAI evaluation settings
        private readonly string _openAIApiKey;
        private readonly string _embeddingModel = "text-embedding-3-small";
        private readonly string _chatModel = "gpt-3.5-turbo";
        // Two-tier evaluation thresholds for cost optimization
        private double _embeddingThreshold = 0.3; // Below this: skip OpenAI (too different)
        private double _highSimilarityThreshold = 0.85; // Above this: skip OpenAI (very similar)
        private double _mediumSimilarityThreshold = 0.65; // Between medium and high: use lightweight OpenAI

        public UnifiedEvaluationService(HttpClient httpClient)
        {
            _httpClient = httpClient;
            _level2EvaluationApiUrl = Environment.GetEnvironmentVariable("LEVEL2_EVALUATION_API_URL");
            _level3EvaluationApiUrl = Environment.GetEnvironmentVariable("LEVEL3_EVALUATION_API_URL");
            _openAIApiKey = Environment.GetEnvironmentVariable("OPENAI_API_KEY");

            // Load configurable thresholds for cost optimization
            if (double.TryParse(Environment.GetEnvironmentVariable("EMBEDDING_THRESHOLD"), out var embeddingThreshold))
                _embeddingThreshold = embeddingThreshold;
            if (double.TryParse(Environment.GetEnvironmentVariable("HIGH_SIMILARITY_THRESHOLD"), out var highThreshold))
                _highSimilarityThreshold = highThreshold;
            if (double.TryParse(Environment.GetEnvironmentVariable("MEDIUM_SIMILARITY_THRESHOLD"), out var mediumThreshold))
                _mediumSimilarityThreshold = mediumThreshold;
        }

        /// <summary>
        /// Detect language of user input for consistent feedback generation
        /// </summary>
        private string DetectLanguage(string text)
        {
            if (string.IsNullOrWhiteSpace(text))
                return "english"; // Default to English for empty text

            var normalizedText = text.ToLower().Trim();

            // Vietnamese characters for detection
            var vietnameseChars = new char[] {
                'à', 'á', 'ạ', 'ả', 'ã', 'â', 'ầ', 'ấ', 'ậ', 'ẩ', 'ẫ', 'ă', 'ằ', 'ắ', 'ặ', 'ẳ', 'ẵ',
                'è', 'é', 'ẹ', 'ẻ', 'ẽ', 'ê', 'ề', 'ế', 'ệ', 'ể', 'ễ', 'ì', 'í', 'ị', 'ỉ', 'ĩ',
                'ò', 'ó', 'ọ', 'ỏ', 'õ', 'ô', 'ồ', 'ố', 'ộ', 'ổ', 'ỗ', 'ơ', 'ờ', 'ớ', 'ợ', 'ở', 'ỡ',
                'ù', 'ú', 'ụ', 'ủ', 'ũ', 'ư', 'ừ', 'ứ', 'ự', 'ử', 'ữ', 'ỳ', 'ý', 'ỵ', 'ỷ', 'ỹ', 'đ'
            };

            // Vietnamese words for detection
            var vietnameseWords = new string[] {
                "là", "của", "và", "với", "trong", "cho", "từ", "có", "được", "này", "đó", "một", "các", "những",
                "khi", "nếu", "để", "về", "theo", "như", "sẽ", "đã", "đang", "bị", "phải", "cần", "nên", "có thể",
                "không", "chỉ", "cũng", "rất", "nhiều", "ít", "học", "máy", "tính", "dữ", "liệu", "thuật", "toán",
                "mạng", "neural", "trí", "tuệ", "nhân", "tạo", "kiến", "thức", "hiểu", "biết", "nghĩ", "suy"
            };

            // Count Vietnamese characters
            var vietnameseCharCount = text.Count(c => vietnameseChars.Contains(c));
            var totalAlphaChars = text.Count(char.IsLetter);
            var vietnameseCharRatio = totalAlphaChars > 0 ? (double)vietnameseCharCount / totalAlphaChars : 0;

            // Count Vietnamese words
            var words = normalizedText.Split(new char[] { ' ', '\t', '\n', '\r' }, StringSplitOptions.RemoveEmptyEntries);
            var vietnameseWordCount = words.Count(word => vietnameseWords.Contains(word));
            var vietnameseWordRatio = words.Length > 0 ? (double)vietnameseWordCount / words.Length : 0;

            // Check for Vietnamese sentence patterns
            var vietnamesePatterns = new string[] { "là một", "của việc", "trong việc", "để có thể", "có thể", "cần phải" };
            var patternCount = vietnamesePatterns.Count(pattern => normalizedText.Contains(pattern));

            // Enhanced decision logic
            if (vietnameseCharRatio > 0.04 || vietnameseWordRatio > 0.2 || patternCount > 0)
                return "vietnamese";

            if (vietnameseCharRatio > 0.015 || vietnameseWordRatio > 0.1)
                return "vietnamese";

            if (vietnameseCharRatio > 0.005 || vietnameseWordRatio > 0.03)
                return "mixed";

            return "english";
        }

        /// <summary>
        /// Generate language-appropriate feedback text
        /// </summary>
        private string GenerateLanguageAwareFeedback(string englishFeedback, string language)
        {
            if (language != "vietnamese")
                return englishFeedback;

            // Basic feedback translations for common patterns
            var feedbackTranslations = new Dictionary<string, string>
            {
                { "Your response shows low semantic similarity to the original content.", "Câu trả lời của bạn có độ tương đồng ngữ nghĩa thấp với nội dung gốc." },
                { "Your response has been evaluated using basic criteria.", "Câu trả lời của bạn đã được đánh giá bằng các tiêu chí cơ bản." },
                { "Unable to evaluate response. Please try again.", "Không thể đánh giá câu trả lời. Vui lòng thử lại." },
                { "Technical error occurred during evaluation. Please retry your submission.", "Đã xảy ra lỗi kỹ thuật trong quá trình đánh giá. Vui lòng gửi lại câu trả lời của bạn." },
                { "Comprehensive response with good detail.", "Câu trả lời toàn diện với chi tiết tốt." },
                { "Your response demonstrates good understanding.", "Câu trả lời của bạn thể hiện sự hiểu biết tốt." },
                { "Consider providing more detailed explanations.", "Hãy xem xét cung cấp lời giải thích chi tiết hơn." },
                { "Good analysis with room for improvement.", "Phân tích tốt với chỗ để cải thiện." }
            };

            return feedbackTranslations.ContainsKey(englishFeedback) ? feedbackTranslations[englishFeedback] : englishFeedback;
        }

        /// <summary>
        /// Evaluate Level 1 answer (Recognition) - embedded from Level1EvaluationService
        /// </summary>
        public async Task<UnifiedEvaluationResult> EvaluateLevel1AnswerAsync(
            UnifiedQuestionData question,
            string userAnswer,
            ILambdaContext context)
        {
            context.Logger.LogInformation($"[UnifiedEval] Evaluating Level 1 response for question type: {question.QuestionType}");
            context.Logger.LogInformation($"[UnifiedEval] User answer length: {userAnswer?.Length ?? 0}, Correct answer: '{question.CorrectAnswer}'");

            // Log first 200 characters of user answer for debugging (don't log full JSON to avoid clutter)
            var userAnswerPreview = userAnswer?.Length > 200 ? userAnswer.Substring(0, 200) + "..." : userAnswer;
            context.Logger.LogInformation($"[UnifiedEval] User answer preview: '{userAnswerPreview}'");

            try
            {
                // Embedded evaluation logic from Level1EvaluationService
                var isCorrect = EvaluateLevel1Answer(question, userAnswer, context);
                var score = CalculateLevel1Score(isCorrect);
                var feedback = GenerateLevel1Feedback(isCorrect, question.CorrectAnswer, question.QuestionType);
                var detailedExplanation = GenerateLevel1DetailedExplanation(question, userAnswer, isCorrect);

                context.Logger.LogInformation($"[UnifiedEval] Level 1 evaluation result - IsCorrect: {isCorrect}, Score: {score}");

                // Generate enhanced Level 1 feedback
                var enhancedLevel1Feedback = GenerateEnhancedLevel1Feedback(isCorrect, question, userAnswer);

                return new UnifiedEvaluationResult
                {
                    IsCorrect = isCorrect,
                    Score = score,
                    Level = 1,
                    EvaluationLevel = isCorrect ? "Excellent" : "NeedsImprovement",
                    Feedback = enhancedLevel1Feedback.MainFeedback,
                    DetailedFeedback = enhancedLevel1Feedback.DetailedFeedback,
                    Explanation = detailedExplanation,
                    CorrectAnswer = question.CorrectAnswer,
                    ShouldRetry = !isCorrect,
                    ShouldProgress = isCorrect,
                    Strengths = enhancedLevel1Feedback.Strengths,
                    AreasForImprovement = enhancedLevel1Feedback.AreasForImprovement,
                    NextSteps = enhancedLevel1Feedback.NextSteps,
                    NextAction = isCorrect ? "progress_to_next_level" : "retry_current_level",
                    ReviewIntervalDays = isCorrect ? 3 : 1,
                    ReviewIntervalDescription = isCorrect ? "3 days" : "1 day",
                    DetailedAnalysis = CreateDetailedLevel1Analysis(isCorrect, question, userAnswer)
                };
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[UnifiedEval] Error evaluating Level 1 answer: {ex.Message}");
                throw;
            }
        }

        /// <summary>
        /// Evaluate Level 2 answer (Expression) - Integrated Level2 evaluation logic
        /// Uses hybrid approach: OpenAI with embedding pre-screening + Python Lambda fallback
        /// </summary>
        public async Task<UnifiedEvaluationResult> EvaluateLevel2AnswerAsync(
            UnifiedQuestionData question,
            string userAnswer,
            ILambdaContext context)
        {
            context.Logger.LogInformation($"[UnifiedEval] Evaluating Level 2 essay response for atom: {question.AtomId}");
            context.Logger.LogInformation($"[UnifiedEval] User answer length: {userAnswer?.Length ?? 0} characters");

            try
            {
                // Try OpenAI hybrid approach first (more sophisticated)
                if (!string.IsNullOrEmpty(_openAIApiKey))
                {
                    context.Logger.LogInformation($"[UnifiedEval] Using OpenAI hybrid evaluation for Level 2");
                    var openAIResult = await EvaluateLevel2WithOpenAIAsync(question, userAnswer, context);
                    return ConvertLevel2ResultToUnified(openAIResult, context);
                }

                // Fallback to Python Lambda API if OpenAI not available
                if (!string.IsNullOrEmpty(_level2EvaluationApiUrl))
                {
                    context.Logger.LogInformation($"[UnifiedEval] Using Python Lambda API for Level 2 evaluation");
                    var pythonResult = await EvaluateLevel2WithPythonAPIAsync(question, userAnswer, context);
                    return ConvertLevel2ResultToUnified(pythonResult, context);
                }

                // Final fallback to basic evaluation
                context.Logger.LogWarning($"[UnifiedEval] No Level 2 evaluation method available, using basic fallback");
                return GenerateLevel2FallbackEvaluation(userAnswer, question, context);
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[UnifiedEval] Error evaluating Level 2 answer: {ex.Message}");
                return GenerateLevel2FallbackEvaluation(userAnswer, question, context);
            }
        }

        /// <summary>
        /// Evaluate Level 3 answer (Application) - embedded from Level3EvaluationService
        /// </summary>
        public async Task<UnifiedEvaluationResult> EvaluateLevel3AnswerAsync(
            UnifiedQuestionData question,
            string userAnswer,
            ILambdaContext context)
        {
            context.Logger.LogInformation($"[UnifiedEval] Evaluating Level 3 application response for atom: {question.AtomId}");
            context.Logger.LogInformation($"[UnifiedEval] User response length: {userAnswer?.Length ?? 0} characters");
            context.Logger.LogInformation($"[UnifiedEval] Question scenario: {question.Scenario?.Substring(0, Math.Min(50, question.Scenario?.Length ?? 0))}...");
            context.Logger.LogInformation($"[UnifiedEval] Question scenario: {question.Scenario?.Substring(0, Math.Min(100, question.Scenario?.Length ?? 0))}...");
            context.Logger.LogInformation($"[UnifiedEval] Question scenario: {question.Scenario?.Substring(0, Math.Min(100, question.Scenario?.Length ?? 0))}...");

            try
            {
                // Step 1: Pre-process and analyze the response (copied from Level3EvaluationService)
                var responseAnalysis = AnalyzeResponseStructure(userAnswer);

                // Step 2: Call AI evaluation service
                var aiEvaluation = await CallLevel3EvaluationApiAsync(question, userAnswer, context);

                // Step 3: Use OpenAI evaluation directly
                var finalScore = aiEvaluation.OverallScore;
                var evaluationLevel = DetermineEvaluationLevel(finalScore);

                // Step 4: Use OpenAI feedback directly
                var feedback = aiEvaluation.Feedback ?? GenerateLevel3Feedback(finalScore, evaluationLevel);
                var detailedFeedback = aiEvaluation.DetailedFeedback ?? feedback;

                // Step 5: Simplified evaluation without complex criterion scores

                context.Logger.LogInformation($"[UnifiedEval] Level 3 evaluation complete - Score: {finalScore}, Level: {evaluationLevel}");

                // Create the unified evaluation result with enhanced fields
                var evaluationResult = new UnifiedEvaluationResult
                {
                    IsCorrect = finalScore >= 50, // Updated threshold to match Lambda function
                    Score = finalScore,
                    Level = 3,
                    EvaluationLevel = evaluationLevel,
                    Feedback = feedback,
                    DetailedFeedback = detailedFeedback,

                    // Enhanced Level 3 feedback fields from Lambda function
                    CorrectAspects = aiEvaluation.CorrectAspects ?? new List<string>(),
                    IncorrectAspects = aiEvaluation.IncorrectAspects ?? new List<string>(),
                    MissingAspects = aiEvaluation.MissingAspects ?? new List<string>(),

                    // Legacy fields for backward compatibility
                    Strengths = aiEvaluation.CorrectAspects ?? aiEvaluation.Strengths ?? new List<string>(),
                    AreasForImprovement = aiEvaluation.Improvements ?? new List<string>(),
                    NextSteps = aiEvaluation.NextSteps ?? new List<string>(),

                    // Action and progression logic
                    NextAction = aiEvaluation.NextAction ?? (finalScore >= 50 ? "continue" : "retry"),
                    ShouldRetry = finalScore < 50,
                    ShouldProgress = finalScore >= 50,
                    HasAchievedMastery = finalScore >= 50, // Updated mastery threshold
                    ConfidenceScore = aiEvaluation.ConfidenceScore,
                    ReviewIntervalDays = aiEvaluation.ReviewIntervalDays > 0 ? aiEvaluation.ReviewIntervalDays : CalculateReviewInterval(finalScore),
                    ReviewIntervalDescription = $"{(aiEvaluation.ReviewIntervalDays > 0 ? aiEvaluation.ReviewIntervalDays : CalculateReviewInterval(finalScore))} days",

                    // Level 3 detailed scoring from Python Lambda
                    ConceptualUnderstanding = aiEvaluation.ConceptualUnderstanding,
                    AppliedThinking = aiEvaluation.AppliedThinking,
                    DepthAndQuality = aiEvaluation.DepthAndQuality,
                    Communication = aiEvaluation.Communication,

                    // Additional Level 3 feedback fields from Python function
                    KnowledgeGaps = aiEvaluation.KnowledgeGaps ?? new List<string>(),
                    TeacherComment = aiEvaluation.TeacherComment ?? "",
                    StudyRecommendations = aiEvaluation.StudyRecommendations ?? new List<string>(),
                    ConceptsToReview = aiEvaluation.ConceptsToReview ?? new List<string>(),
                    PracticeActivities = aiEvaluation.PracticeActivities ?? new List<string>(),
                    EvaluationReasoning = aiEvaluation.EvaluationReasoning ?? "",

                    DetailedAnalysis = new Dictionary<string, object>
                    {
                        ["responseAnalysis"] = responseAnalysis,
                        ["aiEvaluation"] = aiEvaluation,
                        ["strengths"] = aiEvaluation.Strengths ?? new List<string>(),
                        ["improvements"] = aiEvaluation.Improvements ?? new List<string>(),
                        ["correctAspects"] = aiEvaluation.CorrectAspects ?? new List<string>(),
                        ["incorrectAspects"] = aiEvaluation.IncorrectAspects ?? new List<string>(),
                        ["missingAspects"] = aiEvaluation.MissingAspects ?? new List<string>(),
                        ["knowledgeGaps"] = aiEvaluation.KnowledgeGaps ?? new List<string>(),
                        ["teacherComment"] = aiEvaluation.TeacherComment ?? "",
                        ["studyRecommendations"] = aiEvaluation.StudyRecommendations ?? new List<string>(),
                        ["conceptsToReview"] = aiEvaluation.ConceptsToReview ?? new List<string>(),
                        ["practiceActivities"] = aiEvaluation.PracticeActivities ?? new List<string>(),
                        ["evaluationReasoning"] = aiEvaluation.EvaluationReasoning ?? ""
                    },

                    // Enhanced metadata
                    Metadata = aiEvaluation.Metadata ?? new Dictionary<string, object>(),

                    // Evaluation metadata from Level 3 Evaluation Function
                    EvaluationMetadata = aiEvaluation.EvaluationMetadata ?? new EvaluationMetadata()
                };

                return evaluationResult;
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[UnifiedEval] Error evaluating Level 3 answer: {ex.Message}");

                // Re-throw the exception to force proper error handling
                throw new InvalidOperationException($"Level 3 evaluation failed: {ex.Message}", ex);
            }
        }

        // Private helper methods - copied and embedded from individual level services

        /// <summary>
        /// Evaluate Level 1 answer - copied from Level1EvaluationService
        /// </summary>
        private bool EvaluateLevel1Answer(UnifiedQuestionData question, string userAnswer, ILambdaContext context)
        {
            if (string.IsNullOrWhiteSpace(userAnswer))
            {
                return false;
            }

            var normalizedUserAnswer = userAnswer.Trim().ToLowerInvariant();

            return question.QuestionType switch
            {
                "multiple_choice" => EvaluateMultipleChoiceAnswer(question, normalizedUserAnswer),
                "true_false" => EvaluateTrueFalseAnswer(question, normalizedUserAnswer),
                "fill_in_the_blank" => EvaluateFillInBlankAnswer(question, normalizedUserAnswer),
                "flashcard" => EvaluateFlashcardAnswer(normalizedUserAnswer, context),
                "matching" => EvaluateMatchingAnswer(userAnswer, question, context),
                _ => EvaluateDefaultAnswer(question, normalizedUserAnswer)
            };
        }

        /// <summary>
        /// Evaluate multiple choice answer
        /// </summary>
        private bool EvaluateMultipleChoiceAnswer(UnifiedQuestionData question, string normalizedUserAnswer)
        {
            if (string.IsNullOrWhiteSpace(question.CorrectAnswer))
                return false;

            var normalizedCorrectAnswer = question.CorrectAnswer.Trim().ToLowerInvariant();
            return normalizedUserAnswer == normalizedCorrectAnswer;
        }

        /// <summary>
        /// Evaluate true/false answer
        /// </summary>
        private bool EvaluateTrueFalseAnswer(UnifiedQuestionData question, string normalizedUserAnswer)
        {
            if (string.IsNullOrWhiteSpace(question.CorrectAnswer))
                return false;

            var normalizedCorrectAnswer = question.CorrectAnswer.Trim().ToLowerInvariant();
            return normalizedUserAnswer == normalizedCorrectAnswer;
        }

        /// <summary>
        /// Evaluate fill in the blank answer
        /// </summary>
        private bool EvaluateFillInBlankAnswer(UnifiedQuestionData question, string normalizedUserAnswer)
        {
            if (string.IsNullOrWhiteSpace(question.CorrectAnswer))
                return false;

            var normalizedCorrectAnswer = question.CorrectAnswer.Trim().ToLowerInvariant();
            return normalizedUserAnswer.Contains(normalizedCorrectAnswer) ||
                   normalizedCorrectAnswer.Contains(normalizedUserAnswer);
        }

        /// <summary>
        /// Evaluate flashcard answer - special handling for "Remembered" vs "Didn't Remember"
        /// </summary>
        private bool EvaluateFlashcardAnswer(string normalizedUserAnswer, ILambdaContext context)
        {
            context.Logger.LogInformation($"[UnifiedEval] Evaluating flashcard answer: '{normalizedUserAnswer}'");

            // For flashcard questions, "correct" means the user remembered the answer
            // "incorrect" means the user didn't remember the answer
            bool isCorrect = normalizedUserAnswer == "correct";

            context.Logger.LogInformation($"[UnifiedEval] Flashcard evaluation result: {isCorrect}");
            return isCorrect;
        }

        /// <summary>
        /// Evaluate default answer type
        /// </summary>
        private bool EvaluateDefaultAnswer(UnifiedQuestionData question, string normalizedUserAnswer)
        {
            if (string.IsNullOrWhiteSpace(question.CorrectAnswer))
                return false;

            var normalizedCorrectAnswer = question.CorrectAnswer.Trim().ToLowerInvariant();
            return normalizedUserAnswer == normalizedCorrectAnswer;
        }

        /// <summary>
        /// Evaluate matching question answer - validates user matches against original pairs
        /// </summary>
        private bool EvaluateMatchingAnswer(string userAnswer, UnifiedQuestionData question, ILambdaContext context)
        {
            try
            {
                context.Logger.LogInformation($"[UnifiedEval] Evaluating matching answer for question type: {question.QuestionType}");
                context.Logger.LogInformation($"[UnifiedEval] User answer length: {userAnswer?.Length ?? 0}");

                // Parse the original pairs from the question data
                var originalPairs = ExtractPairsFromQuestionData(question, context);
                if (originalPairs == null || originalPairs.Count == 0)
                {
                    context.Logger.LogError($"[UnifiedEval] No original pairs found in question data");
                    return false;
                }

                context.Logger.LogInformation($"[UnifiedEval] Found {originalPairs.Count} original pairs to validate against");

                // Try to parse user answer as JSON (frontend matching result)
                if (userAnswer.StartsWith("{") && userAnswer.EndsWith("}"))
                {
                    return EvaluateMatchingFromJson(userAnswer, originalPairs, context);
                }

                // Fallback: try to parse as formatted string (legacy format)
                return EvaluateMatchingFromString(userAnswer, originalPairs, context);
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[UnifiedEval] Error evaluating matching answer: {ex.Message}");
                return false;
            }
        }

        /// <summary>
        /// Extract pairs from question data for matching validation
        /// </summary>
        private List<QuestionPair> ExtractPairsFromQuestionData(UnifiedQuestionData question, ILambdaContext context)
        {
            try
            {
                // First try to get pairs from the Pairs property (most direct)
                if (question.Pairs != null && question.Pairs.Count > 0)
                {
                    context.Logger.LogInformation($"[UnifiedEval] Using {question.Pairs.Count} pairs from Pairs property");
                    return question.Pairs;
                }

                context.Logger.LogWarning($"[UnifiedEval] No pairs found in question data");
                return new List<QuestionPair>();
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[UnifiedEval] Error extracting pairs: {ex.Message}");
                return new List<QuestionPair>();
            }
        }

        /// <summary>
        /// Evaluate matching from JSON response (frontend format)
        /// </summary>
        private bool EvaluateMatchingFromJson(string userAnswer, List<QuestionPair> originalPairs, ILambdaContext context)
        {
            try
            {
                var matchingResult = JsonHelper.Deserialize<MatchingAnswerResult>(userAnswer);
                if (matchingResult == null)
                {
                    context.Logger.LogError($"[UnifiedEval] Failed to parse matching result JSON");
                    return false;
                }

                context.Logger.LogInformation($"[UnifiedEval] Frontend reports: IsCorrect={matchingResult.IsCorrect}, CorrectMatches={matchingResult.CorrectMatches}/{matchingResult.TotalPairs}");

                // Validate that the frontend calculation matches our expectation
                if (matchingResult.TotalPairs != originalPairs.Count)
                {
                    context.Logger.LogWarning($"[UnifiedEval] Mismatch in total pairs: frontend={matchingResult.TotalPairs}, backend={originalPairs.Count}");
                }

                // Trust the frontend's calculation if it reports all matches correct
                // The frontend has already done the detailed validation of each term-description pair
                bool isCorrect = matchingResult.IsCorrect && matchingResult.CorrectMatches == matchingResult.TotalPairs;

                context.Logger.LogInformation($"[UnifiedEval] Final matching evaluation: {isCorrect}");
                return isCorrect;
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[UnifiedEval] Error evaluating JSON matching: {ex.Message}");
                return false;
            }
        }

        /// <summary>
        /// Evaluate matching from string format (legacy support)
        /// </summary>
        private bool EvaluateMatchingFromString(string userAnswer, List<QuestionPair> originalPairs, ILambdaContext context)
        {
            try
            {
                context.Logger.LogInformation($"[UnifiedEval] Evaluating legacy string format matching");

                // For legacy string format, we'll do a simple comparison
                // This is a fallback and should rarely be used with the new frontend
                var normalizedUserAnswer = userAnswer.Trim().ToLowerInvariant();

                // Create expected answer string from pairs
                var expectedPairs = originalPairs.Select(p => $"{p.Term.ToLowerInvariant()} → {p.Description.ToLowerInvariant()}");
                var expectedAnswer = string.Join("; ", expectedPairs);

                context.Logger.LogInformation($"[UnifiedEval] Comparing with expected: {expectedAnswer}");

                return normalizedUserAnswer.Contains(expectedAnswer) || expectedAnswer.Contains(normalizedUserAnswer);
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[UnifiedEval] Error evaluating string matching: {ex.Message}");
                return false;
            }
        }

        /// <summary>
        /// Calculate Level 1 score - copied from Level1EvaluationService
        /// </summary>
        private int CalculateLevel1Score(bool isCorrect)
        {
            // Level 1 scoring: 100 for correct, 0 for incorrect (binary scoring)
            return isCorrect ? 100 : 0;
        }

        /// <summary>
        /// Generate Level 1 feedback - copied from Level1EvaluationService
        /// </summary>
        private string GenerateLevel1Feedback(bool isCorrect, string correctAnswer, string questionType)
        {
            if (isCorrect)
            {
                return questionType switch
                {
                    "multiple_choice" => "🎯 Excellent! You correctly identified the answer.",
                    "true_false" => "✅ Perfect! You recognized the correct statement.",
                    "fill_in_the_blank" => "💡 Great job! You remembered the key term.",
                    "matching" => "🔗 Well done! You made the correct connection.",
                    "flashcard" => "⭐ Awesome! You recognized the concept.",
                    _ => "🎉 Correct! Well done."
                };
            }
            else
            {
                return questionType switch
                {
                    "multiple_choice" => $"❌ Not quite right. The correct answer is: {correctAnswer}",
                    "true_false" => $"❌ Incorrect. The correct answer is: {correctAnswer}",
                    "fill_in_the_blank" => $"❌ Close, but not quite. The answer is: {correctAnswer}",
                    "matching" => $"❌ That's not the right match. The correct answer is: {correctAnswer}",
                    "flashcard" => $"❌ Not quite. The correct answer is: {correctAnswer}",
                    _ => $"❌ Incorrect. The correct answer is: {correctAnswer}"
                };
            }
        }

        /// <summary>
        /// Generate Level 1 detailed explanation - copied from Level1EvaluationService
        /// </summary>
        private string GenerateLevel1DetailedExplanation(UnifiedQuestionData question, string userAnswer, bool isCorrect)
        {
            if (isCorrect)
            {
                return "You demonstrated good recognition of the concept. This shows you're ready to progress to the next level.";
            }
            else
            {
                return $"Review the concept again. The key point to remember is: {question.CorrectAnswer}. " +
                       "Take your time to understand this before trying again.";
            }
        }

        #region Level 2 Evaluation Methods - Integrated from Original Level2 Services

        /// <summary>
        /// Evaluate Level 2 with OpenAI hybrid approach - integrated from Level2OpenAIEvaluationService
        /// </summary>
        private async Task<Level2EvaluationResult> EvaluateLevel2WithOpenAIAsync(
            UnifiedQuestionData question,
            string userAnswer,
            ILambdaContext context)
        {
            context.Logger.LogInformation($"[UnifiedEval-OpenAI] Evaluating Level 2 response for atom: {question.AtomId}");
            context.Logger.LogInformation($"[UnifiedEval-OpenAI] User answer length: {userAnswer?.Length ?? 0} characters");

            // Step 0: Detect user answer language for consistent feedback (outside try-catch for scope)
            var detectedLanguage = DetectLanguage(userAnswer);
            context.Logger.LogInformation($"[UnifiedEval-OpenAI] Detected language: {detectedLanguage}");

            try
            {
                // Step 1: For Level 2, use the atom content as reference (not NoteParagraph which is Level 3 only)
                // Get atom content from the question's atom data
                var referenceText = question.AtomContent;

                if (string.IsNullOrWhiteSpace(referenceText))
                {
                    context.Logger.LogWarning($"[UnifiedEval-OpenAI] No atom content available for Level 2 evaluation");
                    var fallbackFeedback = "Unable to evaluate response due to missing atom content.";
                    var fallbackDetailedFeedback = "The system could not find the atom content to compare your answer against. Please try again.";

                    return new Level2EvaluationResult
                    {
                        IsCorrect = false,
                        Score = 20, // Basic score for effort
                        EvaluationLevel = Level2EvaluationLevel.Inadequate,
                        Feedback = GenerateLanguageAwareFeedback(fallbackFeedback, detectedLanguage),
                        DetailedFeedback = GenerateLanguageAwareFeedback(fallbackDetailedFeedback, detectedLanguage),
                        NextAction = "retry"
                    };
                }

                context.Logger.LogInformation($"[UnifiedEval-OpenAI] Using atom content as reference text for Level 2 evaluation (length: {referenceText.Length} chars)");

                // Step 2: Get embedding similarity (fast pre-screening)
                var embeddingScore = await GetEmbeddingSimilarityAsync(referenceText, userAnswer, context);
                context.Logger.LogInformation($"[UnifiedEval-OpenAI] Embedding similarity: {embeddingScore:F3}");

                // Step 2: Three-tier decision logic for cost optimization
                if (embeddingScore < _embeddingThreshold)
                {
                    // Tier 1: Too different semantically, no need to call OpenAI
                    context.Logger.LogInformation($"[UnifiedEval-OpenAI] COST-OPTIMIZATION: Low semantic similarity ({embeddingScore:F3}), skipping OpenAI evaluation - Estimated cost saved: $0.03");
                    var lowSimilarityFeedback = "Your response shows low semantic similarity to the original content.";
                    var lowSimilarityDetailedFeedback = "The response appears to be significantly different from the expected content. Please review the material and try to explain the concepts more accurately.";

                    return new Level2EvaluationResult
                    {
                        IsCorrect = false,
                        Score = (int)(embeddingScore * 30), // Max 30% if too different
                        EvaluationLevel = Level2EvaluationLevel.Inadequate,
                        Feedback = GenerateLanguageAwareFeedback(lowSimilarityFeedback, detectedLanguage),
                        DetailedFeedback = GenerateLanguageAwareFeedback(lowSimilarityDetailedFeedback, detectedLanguage),
                        NextAction = "retry",
                        ShouldRetry = true,
                        ShouldProgress = false,
                        ShouldUnlockLevel3 = false,
                        SemanticSimilarity = embeddingScore,
                        ConceptCoverage = embeddingScore * 0.5, // Lower concept coverage for low similarity
                        IdentifiedConcepts = new List<string>(),
                        MissingConcepts = question.KeyConcepts ?? new List<string>(),
                        ReviewIntervalDays = 1,
                        ReviewIntervalDescription = "1 day"
                    };
                }
                else if (embeddingScore >= _highSimilarityThreshold)
                {
                    // Tier 2: High similarity - use OpenAI 3.5 (cost-effective for high similarity)
                    context.Logger.LogInformation($"[UnifiedEval-OpenAI] High semantic similarity ({embeddingScore:F3}), using OpenAI 3.5 evaluation");
                    var highSimilarityResult = await EvaluateWithOpenAI35Async(referenceText, userAnswer, question.KeyConcepts, embeddingScore, detectedLanguage, context);
                    return ConvertOpenAIToLevel2Result(highSimilarityResult, embeddingScore);
                }

                // Step 3: Medium similarity - use OpenAI 3.5 evaluation
                context.Logger.LogInformation($"[UnifiedEval-OpenAI] Medium semantic similarity ({embeddingScore:F3}), using OpenAI 3.5 evaluation");
                var mediumSimilarityResult = await EvaluateWithOpenAI35Async(referenceText, userAnswer, question.KeyConcepts, embeddingScore, detectedLanguage, context);

                // Step 4: Combine scores intelligently
                var finalScore = CombineScores(embeddingScore, (int)Math.Round(mediumSimilarityResult.OverallScore));
                var evaluationLevel = DetermineLevel2EvaluationLevel(finalScore);

                context.Logger.LogInformation($"[UnifiedEval-OpenAI] Final evaluation - Score: {finalScore}%, Level: {evaluationLevel}");

                return ConvertOpenAIToLevel2Result(mediumSimilarityResult, embeddingScore);
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[UnifiedEval-OpenAI] Error evaluating response: {ex.Message}");
                return CreateLevel2FallbackEvaluation(detectedLanguage);
            }
        }

        /// <summary>
        /// Evaluate Level 2 with Python Lambda API - integrated from Level2EvaluationService
        /// </summary>
        private async Task<Level2EvaluationResult> EvaluateLevel2WithPythonAPIAsync(
            UnifiedQuestionData question,
            string userAnswer,
            ILambdaContext context)
        {
            context.Logger.LogInformation($"[UnifiedEval-Python] Evaluating essay response for atom: {question.AtomId}");
            context.Logger.LogInformation($"[UnifiedEval-Python] User answer length: {userAnswer?.Length ?? 0} characters");

            // Detect language for fallback scenarios
            var detectedLanguage = DetectLanguage(userAnswer);
            context.Logger.LogInformation($"[UnifiedEval-Python] Detected language: {detectedLanguage}");

            try
            {
                // Call Python Lambda function for NLP evaluation
                var result = await CallLevel2PythonAPIAsync(
                    userAnswer,
                    question.NoteParagraph,
                    question.KeyConcepts,
                    context);

                context.Logger.LogInformation($"[UnifiedEval-Python] NLP evaluation result - Score: {result.Score}%, Level: {result.EvaluationLevel}");
                return result;
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[UnifiedEval-Python] Error evaluating response: {ex.Message}");
                return CreateLevel2FallbackEvaluation(detectedLanguage);
            }
        }

        /// <summary>
        /// Call Python Lambda API for Level 2 evaluation - integrated from Level2EvaluationService
        /// </summary>
        private async Task<Level2EvaluationResult> CallLevel2PythonAPIAsync(
            string userAnswer,
            string noteParagraph,
            List<string> keyConcepts,
            ILambdaContext context)
        {
            // Detect language for fallback scenarios
            var detectedLanguage = DetectLanguage(userAnswer);

            try
            {
                context.Logger.LogInformation($"[UnifiedEval-Python] Calling Python Lambda for NLP evaluation");

                // Prepare request payload
                var requestPayload = new
                {
                    user_answer = userAnswer,
                    note_paragraph = noteParagraph,
                    key_concepts = keyConcepts
                };

                var jsonPayload = JsonHelper.Serialize(requestPayload);
                var content = new StringContent(jsonPayload, Encoding.UTF8, "application/json");

                // Call Python Lambda function
                var response = await _httpClient.PostAsync(_level2EvaluationApiUrl, content);
                var responseContent = await response.Content.ReadAsStringAsync();

                if (!response.IsSuccessStatusCode)
                {
                    context.Logger.LogError($"[UnifiedEval-Python] Python API error: {response.StatusCode} - {responseContent}");
                    return CreateLevel2FallbackEvaluation(detectedLanguage);
                }

                // Parse response
                var pythonResult = JsonHelper.Deserialize<dynamic>(responseContent);

                return new Level2EvaluationResult
                {
                    IsCorrect = pythonResult.is_correct,
                    Score = pythonResult.score,
                    EvaluationLevel = ParseEvaluationLevel(pythonResult.evaluation_level?.ToString()),
                    Feedback = pythonResult.detailed_feedback,
                    NextAction = pythonResult.next_action,
                    ShouldRetry = !pythonResult.is_correct,
                    ShouldProgress = pythonResult.is_correct,
                    ShouldUnlockLevel3 = pythonResult.should_unlock_level3,
                    SemanticSimilarity = pythonResult.semantic_similarity,
                    ConceptCoverage = pythonResult.concept_coverage,
                    IdentifiedConcepts = pythonResult.identified_concepts?.ToObject<List<string>>() ?? new List<string>(),
                    MissingConcepts = pythonResult.missing_concepts?.ToObject<List<string>>() ?? new List<string>(),
                    DetailedFeedback = pythonResult.detailed_feedback,
                    ReviewIntervalDays = pythonResult.review_interval_days,
                    ReviewIntervalDescription = GetReviewIntervalDescription(pythonResult.review_interval_days)
                };
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[UnifiedEval-Python] Error calling Python API: {ex.Message}");
                return CreateLevel2FallbackEvaluation(detectedLanguage);
            }
        }

        #endregion

        /// <summary>
        /// Analyze response structure - copied from Level3EvaluationService
        /// </summary>
        private ResponseAnalysis AnalyzeResponseStructure(string userResponse)
        {
            if (string.IsNullOrWhiteSpace(userResponse))
            {
                return new ResponseAnalysis
                {
                    WordCount = 0,
                    CharacterCount = 0,
                    ReadabilityScore = 0,
                    StructureQuality = 0,
                    LogicalFlow = 0,
                    PracticalFeasibility = 0,
                    KeyPhrases = new List<string>(),
                    IdentifiedConcepts = new List<string>(),
                    ConceptCoverage = new Dictionary<string, double>()
                };
            }

            var words = userResponse.Split(new[] { ' ', '\t', '\n', '\r' }, StringSplitOptions.RemoveEmptyEntries);
            var sentences = userResponse.Split(new[] { '.', '!', '?' }, StringSplitOptions.RemoveEmptyEntries);
            var paragraphs = userResponse.Split(new[] { "\n\n", "\r\n\r\n" }, StringSplitOptions.RemoveEmptyEntries);

            return new ResponseAnalysis
            {
                WordCount = words.Length,
                CharacterCount = userResponse.Length,
                ReadabilityScore = CalculateReadabilityScore(words, sentences),
                StructureQuality = CalculateStructureQuality(paragraphs, sentences),
                LogicalFlow = CalculateLogicalFlow(userResponse),
                PracticalFeasibility = CalculatePracticalFeasibility(userResponse),
                KeyPhrases = ExtractKeyPhrases(userResponse),
                IdentifiedConcepts = ExtractConcepts(userResponse),
                ConceptCoverage = new Dictionary<string, double>()
            };
        }

        // Additional helper methods for Level 3 evaluation
        private double CalculateReadabilityScore(string[] words, string[] sentences)
        {
            if (sentences.Length == 0) return 0;
            var avgWordsPerSentence = words.Length / (double)sentences.Length;
            return Math.Max(0, Math.Min(100, 100 - (avgWordsPerSentence - 15) * 2));
        }

        private double CalculateStructureQuality(string[] paragraphs, string[] sentences)
        {
            var score = 50.0; // Base score
            if (paragraphs.Length > 1) score += 20; // Multiple paragraphs
            if (sentences.Length >= 3) score += 20; // Adequate sentence count
            return Math.Min(100, score);
        }

        private double CalculateLogicalFlow(string userResponse)
        {
            // Simple heuristic based on transition words and structure
            var transitionWords = new[] { "however", "therefore", "furthermore", "additionally", "consequently" };
            var score = transitionWords.Count(word => userResponse.ToLower().Contains(word)) * 20;
            return Math.Min(100, score + 40); // Base score of 40
        }

        private double CalculatePracticalFeasibility(string userResponse)
        {
            // Simple heuristic based on practical keywords
            var practicalWords = new[] { "example", "implement", "apply", "use", "practice", "real" };
            var score = practicalWords.Count(word => userResponse.ToLower().Contains(word)) * 15;
            return Math.Min(100, score + 30); // Base score of 30
        }

        private List<string> ExtractKeyPhrases(string userResponse)
        {
            // Simple extraction of longer phrases
            return userResponse.Split(new[] { '.', ',', ';' }, StringSplitOptions.RemoveEmptyEntries)
                .Where(phrase => phrase.Trim().Split(' ').Length >= 3)
                .Select(phrase => phrase.Trim())
                .Take(5)
                .ToList();
        }

        private List<string> ExtractConcepts(string userResponse)
        {
            // Simple concept extraction based on capitalized words and key terms
            var words = userResponse.Split(new[] { ' ', '\t', '\n', '\r' }, StringSplitOptions.RemoveEmptyEntries);
            return words.Where(word => word.Length > 4 && char.IsUpper(word[0]))
                .Distinct()
                .Take(10)
                .ToList();
        }

        // Fallback evaluation methods
        private UnifiedEvaluationResult GenerateLevel2FallbackEvaluation(string userAnswer, UnifiedQuestionData question, ILambdaContext context)
        {
            var score = string.IsNullOrWhiteSpace(userAnswer) ? 0 : Math.Min(75, userAnswer.Length / 10);
            var detectedLanguage = DetectLanguage(userAnswer);
            var fallbackFeedback = "Your response has been evaluated using basic criteria.";

            context.Logger.LogInformation($"[UnifiedEval] Level 2 fallback evaluation - Language: {detectedLanguage}, Score: {score}");

            return new UnifiedEvaluationResult
            {
                IsCorrect = score >= 50,
                Score = score,
                Level = 2,
                EvaluationLevel = score >= 75 ? "Good" : "NeedsImprovement",
                Feedback = GenerateLanguageAwareFeedback(fallbackFeedback, detectedLanguage),
                NextAction = score >= 50 ? "progress_to_next_level" : "fail_atom",
                ReviewIntervalDays = score >= 50 ? 3 : 1
            };
        }

        private UnifiedEvaluationResult GenerateLevel3FallbackEvaluation(string userAnswer, UnifiedQuestionData question, ILambdaContext context)
        {
            var score = string.IsNullOrWhiteSpace(userAnswer) ? 0 : Math.Min(70, userAnswer.Length / 15);
            var detectedLanguage = DetectLanguage(userAnswer);
            var fallbackFeedback = "Your response has been evaluated using basic criteria.";

            context.Logger.LogInformation($"[UnifiedEval] Level 3 fallback evaluation - Language: {detectedLanguage}, Score: {score}");

            return new UnifiedEvaluationResult
            {
                IsCorrect = score >= 50,
                Score = score,
                Level = 3,
                EvaluationLevel = score >= 50 ? "Good" : "NeedsImprovement",
                Feedback = GenerateLanguageAwareFeedback(fallbackFeedback, detectedLanguage),
                NextAction = score >= 50 ? "complete_atom" : "fail_atom",
                ReviewIntervalDays = score >= 50 ? 7 : 1,
                HasAchievedMastery = score >= 50
            };
        }

        /// <summary>
        /// Extract difficulty level from question metadata
        /// </summary>
        private string ExtractDifficultyLevel(UnifiedQuestionData question)
        {
            // Check metadata for difficulty level
            if (question.Metadata?.ContainsKey("difficultyLevel") == true)
            {
                return question.Metadata["difficultyLevel"]?.ToString() ?? "intermediate";
            }

            // Check if difficulty is embedded in question properties
            if (question.Metadata?.ContainsKey("selectedDifficulty") == true)
            {
                var difficulty = question.Metadata["selectedDifficulty"]?.ToString();
                return MapDifficultyToLevel(difficulty);
            }

            return "intermediate"; // Default
        }

        /// <summary>
        /// Map frontend difficulty values to backend levels
        /// </summary>
        private string MapDifficultyToLevel(string difficulty)
        {
            return difficulty?.ToLower() switch
            {
                "easy" => "beginner",
                "medium" => "intermediate",
                "hard" => "advanced",
                _ => "intermediate"
            };
        }

        /// <summary>
        /// Extract expected answer from question data
        /// </summary>
        private string ExtractExpectedAnswer(UnifiedQuestionData question)
        {
            // Check for expected answer in sample answers
            if (question.SampleAnswers?.Any() == true)
            {
                return question.SampleAnswers.First().AnswerText ?? "";
            }

            // Check metadata for expected answer
            if (question.Metadata?.ContainsKey("expectedAnswer") == true)
            {
                return question.Metadata["expectedAnswer"]?.ToString() ?? "";
            }

            return "";
        }

        /// <summary>
        /// Extract expected approach from question data for Level 3 evaluation
        /// </summary>
        private string ExtractExpectedApproach(UnifiedQuestionData question)
        {
            // Check evaluation data first (most accurate)
            if (question.EvaluationData?.ExpectedApproach != null)
            {
                return question.EvaluationData.ExpectedApproach;
            }

            // Check metadata for expected approach
            if (question.Metadata?.ContainsKey("expectedApproach") == true)
            {
                return question.Metadata["expectedApproach"]?.ToString() ?? "";
            }

            // Fallback to expected answer
            return ExtractExpectedAnswer(question);
        }

        /// <summary>
        /// Extract evaluation points from question data for Level 3 evaluation
        /// </summary>
        private List<string> ExtractEvaluationPoints(UnifiedQuestionData question)
        {
            // Check evaluation data first (most accurate)
            if (question.EvaluationData?.EvaluationPoints?.Any() == true)
            {
                return question.EvaluationData.EvaluationPoints;
            }

            // Check metadata for evaluation points
            if (question.Metadata?.ContainsKey("evaluationPoints") == true)
            {
                var metaPoints = question.Metadata["evaluationPoints"];
                if (metaPoints is List<string> pointsList)
                {
                    return pointsList;
                }
                else if (metaPoints is string pointsString)
                {
                    return pointsString.Split(',').Select(p => p.Trim()).ToList();
                }
            }

            // Fallback to evaluation criteria names
            if (question.EvaluationCriteria?.Any() == true)
            {
                return question.EvaluationCriteria.Select(c => c.Description).ToList();
            }

            return new List<string>();
        }

        /// <summary>
        /// Extract key concepts from question data
        /// </summary>
        private List<string> ExtractKeyConcepts(UnifiedQuestionData question)
        {
            var concepts = new List<string>();

            // Extract from evaluation criteria
            if (question.EvaluationCriteria?.Any() == true)
            {
                concepts.AddRange(question.EvaluationCriteria.Select(c => c.Name));
            }

            // Extract from metadata
            if (question.Metadata?.ContainsKey("keyConcepts") == true)
            {
                var metaConcepts = question.Metadata["keyConcepts"];
                if (metaConcepts is List<string> conceptList)
                {
                    concepts.AddRange(conceptList);
                }
                else if (metaConcepts is string conceptString)
                {
                    concepts.AddRange(conceptString.Split(',').Select(c => c.Trim()));
                }
            }

            return concepts.Distinct().ToList();
        }

        /// <summary>
        /// Enhanced Level 3 evaluation API call with sophisticated analysis
        /// </summary>
        private async Task<AIEvaluationResponse> CallLevel3EvaluationApiAsync(
            UnifiedQuestionData question,
            string userResponse,
            ILambdaContext context)
        {
            try
            {
                if (string.IsNullOrEmpty(_level3EvaluationApiUrl))
                {
                    context.Logger.LogError($"[UnifiedEval] Level 3 evaluation API URL not configured - REQUIRED for OpenAI evaluation");
                    throw new InvalidOperationException("Level 3 evaluation API URL is required but not configured");
                }

                // Prepare evaluation request according to Level3EvaluationFunction specification
                context.Logger.LogInformation($"[UnifiedEval] Evaluating Level 3 question: {question.QuestionId}");

                // Extract evaluation data from question metadata
                var difficultyLevel = ExtractDifficultyLevel(question);
                var expectedApproach = ExtractExpectedApproach(question);
                var evaluationPoints = ExtractEvaluationPoints(question);

                // Prepare request data according to Python Lambda expected format
                // The Python function expects either a single response object or an array of responses
                var requestData = new
                {
                    // Single response format (Python will handle both single and batch)
                    question = question.Question ?? "",
                    atomContent = question.AtomContent ?? "",
                    noteContent = question.Scenario ?? "", // Use scenario as note content for context
                    userAnswer = userResponse, // Python expects 'userAnswer' or 'userResponse'
                    userResponse = userResponse, // Include both for compatibility
                    expectedApproach = expectedApproach,
                    evaluationPoints = evaluationPoints,
                    questionId = question.QuestionId,
                    hints = question.Hints ?? new List<string>()
                };

                var jsonContent = JsonConvert.SerializeObject(requestData);
                var content = new StringContent(jsonContent, Encoding.UTF8, "application/json");

                context.Logger.LogInformation($"[UnifiedEval] Calling enhanced Level 3 evaluation API");
                context.Logger.LogInformation($"[UnifiedEval] Request payload: {jsonContent}");

                var response = await _httpClient.PostAsync(_level3EvaluationApiUrl, content);
                var responseContent = await response.Content.ReadAsStringAsync();

                context.Logger.LogInformation($"[UnifiedEval] Level 3 API response status: {response.StatusCode}");
                context.Logger.LogInformation($"[UnifiedEval] Level 3 API response: {responseContent}");

                if (!response.IsSuccessStatusCode)
                {
                    context.Logger.LogError($"[UnifiedEval] Level 3 evaluation API error: {response.StatusCode} - {responseContent}");

                    // Try to parse error response from Python Lambda
                    try
                    {
                        var errorResult = JsonHelper.Deserialize<JsonElement>(responseContent);
                        if (errorResult.TryGetProperty("body", out var errorBodyElement))
                        {
                            var errorBody = JsonHelper.Deserialize<JsonElement>(errorBodyElement.GetString());
                            if (errorBody.TryGetProperty("error", out var errorTypeElement) &&
                                errorBody.TryGetProperty("message", out var errorMessageElement))
                            {
                                var errorType = errorTypeElement.GetString();
                                var errorMessage = errorMessageElement.GetString();
                                throw new InvalidOperationException($"Level 3 evaluation failed - {errorType}: {errorMessage}");
                            }
                        }
                    }
                    catch (System.Text.Json.JsonException)
                    {
                        // If we can't parse the error, fall back to generic message
                    }

                    throw new InvalidOperationException($"Level 3 evaluation API failed: {response.StatusCode} - {responseContent}");
                }

                // Parse enhanced response - Python Lambda returns results in 'body' field
                var apiResult = JsonHelper.Deserialize<JsonElement>(responseContent);

                // Handle Lambda response format with body field
                JsonElement evaluationResults;
                if (apiResult.TryGetProperty("body", out var bodyElement))
                {
                    // Lambda response format - parse the body as JSON
                    var bodyContent = bodyElement.GetString();
                    if (string.IsNullOrEmpty(bodyContent))
                    {
                        throw new InvalidOperationException("Empty body in Lambda response");
                    }

                    evaluationResults = JsonHelper.Deserialize<JsonElement>(bodyContent);
                    context.Logger.LogInformation($"[UnifiedEval] Parsed Lambda response body");
                }
                else
                {
                    // Direct response format (for testing or different deployment)
                    evaluationResults = apiResult;
                    context.Logger.LogInformation($"[UnifiedEval] Using direct response format");
                }

                // Handle both single result and array response formats
                JsonElement evaluationResult;
                if (evaluationResults.ValueKind == JsonValueKind.Array && evaluationResults.GetArrayLength() > 0)
                {
                    // Python Lambda returns array, take first result
                    evaluationResult = evaluationResults[0];
                    context.Logger.LogInformation($"[UnifiedEval] Parsed array response, using first result");
                }
                else if (evaluationResults.ValueKind == JsonValueKind.Object)
                {
                    // Direct object response
                    evaluationResult = evaluationResults;
                    context.Logger.LogInformation($"[UnifiedEval] Parsed direct object response");
                }
                else
                {
                    context.Logger.LogError($"[UnifiedEval] Unexpected response format: {evaluationResults.ValueKind}");
                    throw new InvalidOperationException($"Unexpected response format from Level 3 evaluation API");
                }

                var parsedResponse = ParseEnhancedEvaluationResponse(evaluationResult, question, context);

                // Validate required fields from Python Lambda response
                ValidateLevel3EvaluationResponse(parsedResponse, context);

                return parsedResponse;
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[UnifiedEval] Error calling Level 3 evaluation API: {ex.Message}");
                throw new InvalidOperationException($"Level 3 evaluation API call failed: {ex.Message}", ex);
            }
        }

        /// <summary>
        /// Calculate criterion scores - copied from Level3EvaluationService
        /// </summary>
        private List<CriterionScore> CalculateCriterionScores(
            List<EvaluationCriterion> criteria,
            AIEvaluationResponse aiEvaluation,
            ResponseAnalysis responseAnalysis)
        {
            var scores = new List<CriterionScore>();

            foreach (var criterion in criteria)
            {
                var existingScore = aiEvaluation.CriterionScores?.FirstOrDefault(cs => cs.CriterionName == criterion.Name);
                var score = existingScore?.Score ?? (criterion.MaxScore * 0.5); // Default to 50% if not found

                scores.Add(new CriterionScore
                {
                    CriterionName = criterion.Name,
                    Score = (int)score,
                    MaxScore = criterion.MaxScore,
                    Weight = criterion.Weight,
                    Feedback = $"Score: {score:F1}/{criterion.MaxScore}"
                });
            }

            return scores;
        }

        /// <summary>
        /// Calculate Level 3 final score - copied from Level3EvaluationService
        /// </summary>
        private int CalculateLevel3Score(List<CriterionScore> criterionScores)
        {
            if (!criterionScores.Any()) return 0;

            var weightedScore = criterionScores.Sum(cs => (cs.Score / (double)cs.MaxScore) * cs.Weight * 100);
            return Math.Max(0, Math.Min(100, (int)Math.Round(weightedScore)));
        }

        /// <summary>
        /// Determine evaluation level - copied from Level3EvaluationService
        /// </summary>
        private string DetermineEvaluationLevel(int score)
        {
            return score switch
            {
                >= 90 => "Excellent",
                >= 80 => "Good",
                >= 70 => "Satisfactory",
                >= 60 => "NeedsImprovement",
                _ => "Inadequate"
            };
        }

        /// <summary>
        /// Generate Level 3 feedback - copied from Level3EvaluationService
        /// </summary>
        private string GenerateLevel3Feedback(int score, string evaluationLevel)
        {
            return evaluationLevel switch
            {
                "Excellent" => "🌟 Outstanding work! You've demonstrated excellent understanding and application of the concept.",
                "Good" => "👍 Good job! You show solid understanding with room for minor improvements.",
                "Satisfactory" => "✅ Satisfactory work. You understand the basics but could enhance your application.",
                "NeedsImprovement" => "📚 Your response shows some understanding but needs significant improvement.",
                _ => "❌ Your response indicates limited understanding. Please review the concept and try again."
            };
        }

        /// <summary>
        /// Generate Level 3 detailed feedback - copied from Level3EvaluationService
        /// </summary>
        private string GenerateLevel3DetailedFeedback(List<CriterionScore> criterionScores, AIEvaluationResponse aiEvaluation)
        {
            var feedback = new StringBuilder();

            feedback.AppendLine("Detailed Evaluation:");
            foreach (var criterion in criterionScores)
            {
                var percentage = (criterion.Score / (double)criterion.MaxScore) * 100;
                feedback.AppendLine($"• {criterion.CriterionName}: {percentage:F0}% ({criterion.Score}/{criterion.MaxScore})");
            }

            if (aiEvaluation.Strengths.Any())
            {
                feedback.AppendLine("\nStrengths:");
                foreach (var strength in aiEvaluation.Strengths)
                {
                    feedback.AppendLine($"• {strength}");
                }
            }

            if (aiEvaluation.Improvements.Any())
            {
                feedback.AppendLine("\nAreas for Improvement:");
                foreach (var improvement in aiEvaluation.Improvements)
                {
                    feedback.AppendLine($"• {improvement}");
                }
            }

            return feedback.ToString();
        }

        /// <summary>
        /// Determine Level 3 mastery - copied from Level3EvaluationService
        /// </summary>
        private bool DetermineLevel3Mastery(int finalScore, List<CriterionScore> criterionScores)
        {
            // Mastery requires high overall score and no criterion below 70%
            if (finalScore < 85) return false;

            return criterionScores.All(cs => (cs.Score / (double)cs.MaxScore) >= 0.7);
        }

        /// <summary>
        /// Calculate conceptual understanding - copied from Level3EvaluationService
        /// </summary>
        private double CalculateConceptualUnderstanding(List<CriterionScore> criterionScores)
        {
            var understandingCriterion = criterionScores.FirstOrDefault(cs => cs.CriterionName.ToLower().Contains("understanding"));
            if (understandingCriterion != null)
            {
                return understandingCriterion.Score / (double)understandingCriterion.MaxScore;
            }

            // Fallback: average of all criteria
            return criterionScores.Any() ? criterionScores.Average(cs => cs.Score / (double)cs.MaxScore) : 0.0;
        }

        /// <summary>
        /// Calculate application skill - copied from Level3EvaluationService
        /// </summary>
        private double CalculateApplicationSkill(List<CriterionScore> criterionScores)
        {
            var applicationCriterion = criterionScores.FirstOrDefault(cs => cs.CriterionName.ToLower().Contains("application"));
            if (applicationCriterion != null)
            {
                return applicationCriterion.Score / (double)applicationCriterion.MaxScore;
            }

            // Fallback: average of all criteria
            return criterionScores.Any() ? criterionScores.Average(cs => cs.Score / (double)cs.MaxScore) : 0.0;
        }

        /// <summary>
        /// Calculate practical relevance - copied from Level3EvaluationService
        /// </summary>
        private double CalculatePracticalRelevance(List<CriterionScore> criterionScores)
        {
            var practicalCriterion = criterionScores.FirstOrDefault(cs =>
                cs.CriterionName.ToLower().Contains("practical") || cs.CriterionName.ToLower().Contains("example"));
            if (practicalCriterion != null)
            {
                return practicalCriterion.Score / (double)practicalCriterion.MaxScore;
            }

            // Fallback: average of all criteria
            return criterionScores.Any() ? criterionScores.Average(cs => cs.Score / (double)cs.MaxScore) : 0.0;
        }

        /// <summary>
        /// Calculate review interval based on score - copied from Level3EvaluationService
        /// </summary>
        private int CalculateReviewInterval(int score)
        {
            return score switch
            {
                >= 90 => 14, // 2 weeks for excellent performance
                >= 80 => 7,  // 1 week for good performance
                >= 70 => 3,  // 3 days for satisfactory performance
                >= 60 => 1,  // 1 day for needs improvement
                _ => 1       // 1 day for inadequate performance
            };
        }

        /// <summary>
        /// Validate Level 3 evaluation response from Python Lambda function
        /// </summary>
        private void ValidateLevel3EvaluationResponse(AIEvaluationResponse response, ILambdaContext context)
        {
            var errors = new List<string>();

            // Validate required fields according to Python Lambda specification
            if (response.OverallScore < 0 || response.OverallScore > 100)
            {
                errors.Add($"Invalid score: {response.OverallScore} (must be 0-100)");
            }

            if (string.IsNullOrEmpty(response.Feedback) || response.Feedback.Length < 20)
            {
                errors.Add($"Invalid feedback: must be at least 20 characters (current: {response.Feedback?.Length ?? 0})");
            }

            if (string.IsNullOrEmpty(response.DetailedFeedback) || response.DetailedFeedback.Length < 100)
            {
                errors.Add($"Invalid detailedFeedback: must be at least 100 characters (current: {response.DetailedFeedback?.Length ?? 0})");
            }

            // Validate detailed scoring fields
            var scoringFields = new[]
            {
                ("conceptualUnderstanding", response.ConceptualUnderstanding),
                ("appliedThinking", response.AppliedThinking),
                ("depthAndQuality", response.DepthAndQuality),
                ("communication", response.Communication)
            };

            foreach (var (fieldName, score) in scoringFields)
            {
                if (score < 0 || score > 100)
                {
                    errors.Add($"Invalid {fieldName}: {score} (must be 0-100)");
                }
            }

            // Validate array fields have minimum required items
            if (response.CorrectAspects?.Count < 2)
            {
                errors.Add($"Invalid correctAspects: must have at least 2 items (current: {response.CorrectAspects?.Count ?? 0})");
            }

            if (response.Improvements?.Count < 2)
            {
                errors.Add($"Invalid improvements: must have at least 2 items (current: {response.Improvements?.Count ?? 0})");
            }

            // Validate nextAction
            if (string.IsNullOrEmpty(response.NextAction) ||
                (response.NextAction != "continue" && response.NextAction != "retry"))
            {
                errors.Add($"Invalid nextAction: '{response.NextAction}' (must be 'continue' or 'retry')");
            }

            // Validate evaluation metadata if present
            if (response.EvaluationMetadata != null)
            {
                if (response.EvaluationMetadata.TextSimilarity < 0 || response.EvaluationMetadata.TextSimilarity > 1)
                {
                    context.Logger.LogWarning($"[UnifiedEval] Text similarity out of range: {response.EvaluationMetadata.TextSimilarity}");
                }

                context.Logger.LogInformation($"[UnifiedEval] Evaluation metadata present: QuestionId={response.EvaluationMetadata.QuestionId}, TextSimilarity={response.EvaluationMetadata.TextSimilarity:F3}");
            }

            if (errors.Any())
            {
                var errorMessage = $"Level 3 evaluation response validation failed: {string.Join("; ", errors)}";
                context.Logger.LogError($"[UnifiedEval] {errorMessage}");
                throw new InvalidOperationException(errorMessage);
            }

            context.Logger.LogInformation($"[UnifiedEval] Level 3 evaluation response validation passed");
        }

        #region Level 2 Helper Methods - Integrated from Original Level2 Services

        /// <summary>
        /// Convert OpenAIEvaluationResult to Level2EvaluationResult
        /// </summary>
        private Level2EvaluationResult ConvertOpenAIToLevel2Result(OpenAIEvaluationResult openAIResult, double embeddingScore)
        {
            var finalScore = CombineScores(embeddingScore, (int)Math.Round(openAIResult.OverallScore));
            var evaluationLevel = DetermineLevel2EvaluationLevel(finalScore);

            return new Level2EvaluationResult
            {
                IsCorrect = finalScore >= 75,
                Score = finalScore,
                EvaluationLevel = evaluationLevel,
                Feedback = openAIResult.Feedback,
                DetailedFeedback = openAIResult.DetailedFeedback,
                NextAction = "",
                ShouldRetry = finalScore < 75,
                ShouldProgress = finalScore >= 75,
                ShouldUnlockLevel3 = finalScore >= 75,
                SemanticSimilarity = embeddingScore,
                ConceptCoverage = openAIResult.ConceptCoverage,
                IdentifiedConcepts = openAIResult.IdentifiedConcepts,
                MissingConcepts = openAIResult.MissingConcepts,
                ReviewIntervalDays = DetermineReviewInterval(finalScore),
                ReviewIntervalDescription = GetReviewIntervalDescription(DetermineReviewInterval(finalScore))
            };
        }

        /// <summary>
        /// Convert Level2EvaluationResult to UnifiedEvaluationResult with enhanced feedback
        /// </summary>
        private UnifiedEvaluationResult ConvertLevel2ResultToUnified(Level2EvaluationResult result, ILambdaContext context)
        {
            // Calculate enhanced metrics
            var conceptualUnderstanding = CalculateConceptualUnderstanding(result.Score, result.ConceptCoverage);
            var enhancedFeedback = GenerateEnhancedLevel2Feedback(result);
            var detailedAnalysis = CreateDetailedLevel2Analysis(result);

            return new UnifiedEvaluationResult
            {
                IsCorrect = result.IsCorrect,
                Score = result.Score,
                Level = 2,
                EvaluationLevel = result.EvaluationLevel.ToString(),
                Feedback = enhancedFeedback.MainFeedback,
                DetailedFeedback = enhancedFeedback.DetailedFeedback,
                ShouldRetry = !result.IsCorrect,
                ShouldProgress = result.IsCorrect,
                ShouldUnlockLevel3 = result.ShouldUnlockLevel3,
                SemanticSimilarity = result.SemanticSimilarity,
                ConceptCoverage = result.ConceptCoverage,

                IdentifiedConcepts = result.IdentifiedConcepts ?? new List<string>(),
                MissingConcepts = result.MissingConcepts ?? new List<string>(),
                Strengths = enhancedFeedback.Strengths,
                AreasForImprovement = enhancedFeedback.AreasForImprovement,
                NextSteps = enhancedFeedback.NextSteps,
                NextAction = result.IsCorrect ? "progress_to_next_level" : "fail_atom",
                ReviewIntervalDays = result.ReviewIntervalDays,
                ReviewIntervalDescription = result.ReviewIntervalDescription ?? $"{result.ReviewIntervalDays} days",
                DetailedAnalysis = detailedAnalysis
            };
        }

        /// <summary>
        /// Generate feedback based on embedding similarity for high-similarity responses
        /// </summary>
        private string GenerateEmbeddingBasedFeedback(double embeddingScore, List<string> keyConcepts)
        {
            if (embeddingScore >= 0.9)
                return "Excellent! Your response demonstrates strong understanding and closely matches the expected content.";
            else if (embeddingScore >= 0.85)
                return "Very good! Your response shows good understanding with minor variations from the expected content.";
            else
                return "Good response! Your answer captures the main concepts effectively.";
        }

        /// <summary>
        /// Generate detailed feedback based on embedding similarity
        /// </summary>
        private string GenerateDetailedEmbeddingFeedback(double embeddingScore, string userAnswer, string atomContent)
        {
            var feedback = $"Your response achieved {embeddingScore:P1} semantic similarity with the reference content. ";

            if (embeddingScore >= 0.9)
                feedback += "This indicates excellent comprehension and accurate expression of the key concepts. ";
            else if (embeddingScore >= 0.85)
                feedback += "This shows very good understanding with some minor differences in expression. ";
            else
                feedback += "This demonstrates good grasp of the main ideas. ";

            feedback += "The evaluation was completed using efficient semantic analysis, saving processing costs while maintaining accuracy.";
            return feedback;
        }

        /// <summary>
        /// Calculate conceptual understanding score based on multiple factors
        /// </summary>
        private double CalculateConceptualUnderstanding(int score, double conceptCoverage)
        {
            // Normalize score to 0-1 range and combine with concept coverage
            var normalizedScore = score / 100.0;
            var understanding = (normalizedScore * 0.7) + (conceptCoverage * 0.3);
            return Math.Max(0, Math.Min(1, understanding));
        }

        /// <summary>
        /// Generate enhanced feedback with detailed analysis
        /// </summary>
        private EnhancedFeedback GenerateEnhancedLevel2Feedback(Level2EvaluationResult result)
        {
            // Detect language from the detailed feedback (which comes from Python Lambda)
            var detectedLanguage = DetectLanguage(result.DetailedFeedback ?? "");

            var strengths = new List<string>();
            var improvements = new List<string>();
            var nextSteps = new List<string>();

            // Generate language-appropriate strengths
            if (result.SemanticSimilarity >= 0.8)
                strengths.Add(detectedLanguage == "vietnamese" ?
                    "Hiểu biết ngữ nghĩa mạnh mẽ về các khái niệm cốt lõi" :
                    "Strong semantic understanding of the core concepts");
            if (result.ConceptCoverage >= 0.8)
                strengths.Add(detectedLanguage == "vietnamese" ?
                    "Bao phủ toàn diện các khái niệm chính" :
                    "Comprehensive coverage of key concepts");
            if (result.IdentifiedConcepts?.Count >= 3)
                strengths.Add(detectedLanguage == "vietnamese" ?
                    $"Đã xác định thành công {result.IdentifiedConcepts.Count} khái niệm quan trọng" :
                    $"Successfully identified {result.IdentifiedConcepts.Count} important concepts");
            if (result.Score >= 85)
                strengths.Add(detectedLanguage == "vietnamese" ?
                    "Khả năng hiểu và diễn đạt tổng thể xuất sắc" :
                    "Excellent overall comprehension and expression");

            // Generate language-appropriate improvements
            if (result.SemanticSimilarity < 0.7)
                improvements.Add(detectedLanguage == "vietnamese" ?
                    "Cần cải thiện việc diễn đạt ý tưởng một cách rõ ràng và chính xác hơn" :
                    "Work on expressing ideas more clearly and accurately");
            if (result.ConceptCoverage < 0.7)
                improvements.Add(detectedLanguage == "vietnamese" ?
                    "Bao gồm nhiều khái niệm chính hơn trong câu trả lời của bạn" :
                    "Include more of the key concepts in your response");
            if (result.MissingConcepts?.Count > 0)
                improvements.Add(detectedLanguage == "vietnamese" ?
                    $"Giải quyết các khái niệm còn thiếu: {string.Join(", ", result.MissingConcepts)}" :
                    $"Address missing concepts: {string.Join(", ", result.MissingConcepts)}");
            if (result.Score < 75)
                improvements.Add(detectedLanguage == "vietnamese" ?
                    "Ôn tập lại tài liệu để tăng cường hiểu biết" :
                    "Review the material to strengthen understanding");

            // Generate language-appropriate next steps
            if (result.Score >= 85)
                nextSteps.Add(detectedLanguage == "vietnamese" ?
                    "Tiếp tục đến Cấp độ 3 để áp dụng kiến thức này trong các tình huống thực tế" :
                    "Continue to Level 3 to apply this knowledge in practical scenarios");
            else if (result.Score >= 75)
                nextSteps.Add(detectedLanguage == "vietnamese" ?
                    "Tiến bộ tốt! Hãy xem xét ôn tập các khái niệm còn thiếu trước khi tiến lên" :
                    "Good progress! Consider reviewing any missing concepts before advancing");
            else
                nextSteps.Add(detectedLanguage == "vietnamese" ?
                    "Ôn tập lại tài liệu và cố gắng giải thích các khái niệm bằng lời của bạn" :
                    "Review the material and try to explain the concepts in your own words");

            if (result.MissingConcepts?.Count > 0)
                nextSteps.Add(detectedLanguage == "vietnamese" ?
                    "Tập trung hiểu các khái niệm còn thiếu trong buổi học tiếp theo" :
                    "Focus on understanding the missing concepts in your next study session");

            // Generate language-appropriate main feedback
            var mainFeedback = GenerateMainFeedback(result.Score, result.EvaluationLevel.ToString(), detectedLanguage);
            var detailedFeedback = GenerateDetailedFeedback(result, detectedLanguage);

            return new EnhancedFeedback
            {
                MainFeedback = mainFeedback,
                DetailedFeedback = detailedFeedback,
                Strengths = strengths,
                AreasForImprovement = improvements,
                NextSteps = nextSteps
            };
        }

        /// <summary>
        /// Generate main feedback message with language support
        /// </summary>
        private string GenerateMainFeedback(int score, string evaluationLevel, string language = "english")
        {
            if (language == "vietnamese")
            {
                return score switch
                {
                    >= 90 => "Xuất sắc! Bạn thể hiện sự hiểu biết vượt trội về các khái niệm.",
                    >= 80 => "Rất tốt! Câu trả lời của bạn cho thấy sự hiểu biết mạnh mẽ với một số lĩnh vực nhỏ cần cải thiện.",
                    >= 70 => "Làm tốt! Bạn nắm bắt được các khái niệm chính nhưng có thể tăng cường một số lĩnh vực.",
                    >= 60 => "Hiểu biết khá. Tập trung vào các khái niệm chính và cố gắng giải thích chúng rõ ràng hơn.",
                    _ => "Tiếp tục làm việc với chủ đề này. Ôn tập tài liệu và thực hành giải thích các khái niệm."
                };
            }

            return score switch
            {
                >= 90 => "Excellent! You demonstrate outstanding understanding of the concepts.",
                >= 80 => "Very good! Your response shows strong comprehension with minor areas for refinement.",
                >= 70 => "Good work! You grasp the main concepts but could strengthen some areas.",
                >= 60 => "Fair understanding. Focus on key concepts and try to explain them more clearly.",
                _ => "Keep working on this topic. Review the material and practice explaining the concepts."
            };
        }

        /// <summary>
        /// Generate detailed feedback with specific analysis and language support
        /// </summary>
        private string GenerateDetailedFeedback(Level2EvaluationResult result, string language = "english")
        {
            string feedback;

            if (language == "vietnamese")
            {
                feedback = $"Câu trả lời của bạn đạt được điểm số {result.Score}% với {result.SemanticSimilarity:P1} độ tương đồng ngữ nghĩa. ";

                if (result.IdentifiedConcepts?.Count > 0)
                    feedback += $"Bạn đã xác định thành công các khái niệm chính này: {string.Join(", ", result.IdentifiedConcepts)}. ";

                if (result.MissingConcepts?.Count > 0)
                    feedback += $"Hãy xem xét bao gồm các khái niệm quan trọng này: {string.Join(", ", result.MissingConcepts)}. ";

                feedback += $"Độ bao phủ khái niệm của bạn là {result.ConceptCoverage:P1}, cho thấy ";
                feedback += result.ConceptCoverage >= 0.8 ? "sự hiểu biết toàn diện." :
                           result.ConceptCoverage >= 0.6 ? "sự hiểu biết tốt với chỗ để cải thiện." :
                           "rằng bạn nên ôn tập các khái niệm chính kỹ lưỡng hơn.";
            }
            else
            {
                feedback = $"Your response achieved a score of {result.Score}% with {result.SemanticSimilarity:P1} semantic similarity. ";

                if (result.IdentifiedConcepts?.Count > 0)
                    feedback += $"You successfully identified these key concepts: {string.Join(", ", result.IdentifiedConcepts)}. ";

                if (result.MissingConcepts?.Count > 0)
                    feedback += $"Consider including these important concepts: {string.Join(", ", result.MissingConcepts)}. ";

                feedback += $"Your concept coverage was {result.ConceptCoverage:P1}, indicating ";
                feedback += result.ConceptCoverage >= 0.8 ? "comprehensive understanding." :
                           result.ConceptCoverage >= 0.6 ? "good understanding with room for improvement." :
                           "that you should review the key concepts more thoroughly.";
            }

            return feedback;
        }

        /// <summary>
        /// Create detailed analysis dictionary
        /// </summary>
        private Dictionary<string, object> CreateDetailedLevel2Analysis(Level2EvaluationResult result)
        {
            return new Dictionary<string, object>
            {
                ["scoreBreakdown"] = new
                {
                    overallScore = result.Score,
                    semanticSimilarity = result.SemanticSimilarity,
                    conceptCoverage = result.ConceptCoverage,
                    evaluationMethod = result.SemanticSimilarity >= _highSimilarityThreshold ? "embedding-based" : "ai-enhanced"
                },
                ["conceptAnalysis"] = new
                {
                    identifiedConcepts = result.IdentifiedConcepts ?? new List<string>(),
                    missingConcepts = result.MissingConcepts ?? new List<string>(),
                    conceptCoveragePercentage = result.ConceptCoverage * 100
                },
                ["qualityMetrics"] = new
                {
                    clarity = CalculateClarity(result.SemanticSimilarity),
                    completeness = result.ConceptCoverage,
                    accuracy = result.Score / 100.0
                },
                ["recommendations"] = GenerateRecommendations(result)
            };
        }

        /// <summary>
        /// Calculate clarity score based on semantic similarity
        /// </summary>
        private double CalculateClarity(double semanticSimilarity)
        {
            return Math.Max(0, Math.Min(1, semanticSimilarity));
        }

        /// <summary>
        /// Generate specific recommendations
        /// </summary>
        private List<string> GenerateRecommendations(Level2EvaluationResult result)
        {
            var recommendations = new List<string>();

            if (result.Score < 75)
                recommendations.Add("Review the source material to strengthen your understanding");

            if (result.SemanticSimilarity < 0.7)
                recommendations.Add("Practice explaining concepts in clear, precise language");

            if (result.ConceptCoverage < 0.8)
                recommendations.Add("Ensure you address all key concepts in your response");

            if (result.MissingConcepts?.Count > 0)
                recommendations.Add($"Study these specific concepts: {string.Join(", ", result.MissingConcepts)}");

            if (result.Score >= 85)
                recommendations.Add("Excellent work! You're ready for more advanced applications");

            return recommendations;
        }

        /// <summary>
        /// Generate enhanced Level 1 feedback
        /// </summary>
        private EnhancedFeedback GenerateEnhancedLevel1Feedback(bool isCorrect, UnifiedQuestionData question, string userAnswer)
        {
            var strengths = new List<string>();
            var improvements = new List<string>();
            var nextSteps = new List<string>();

            if (isCorrect)
            {
                strengths.Add("Correctly identified the answer");
                strengths.Add("Demonstrated recognition of key concepts");

                if (question.QuestionType == "multiple_choice")
                    strengths.Add("Successfully distinguished between similar options");
                else if (question.QuestionType == "flashcard")
                    strengths.Add("Good recall of the concept");
                else if (question.QuestionType == "true_false")
                    strengths.Add("Accurate assessment of the statement");

                nextSteps.Add("Continue to Level 2 to deepen your understanding");
                nextSteps.Add("Practice explaining this concept in your own words");
            }
            else
            {
                improvements.Add("Review the concept to strengthen recognition");
                improvements.Add("Pay attention to key distinguishing features");

                if (question.QuestionType == "multiple_choice")
                    improvements.Add("Carefully analyze each option before selecting");
                else if (question.QuestionType == "flashcard")
                    improvements.Add("Practice active recall of the concept");

                nextSteps.Add("Review the source material for this concept");
                nextSteps.Add("Try to understand why the correct answer is right");
                nextSteps.Add("Practice similar questions to reinforce learning");
            }

            var mainFeedback = isCorrect
                ? "Excellent! You correctly recognized the concept."
                : "Not quite right. Let's review this concept together.";

            var detailedFeedback = isCorrect
                ? $"You successfully identified the correct answer. This shows good recognition of the key concept. The correct answer was '{question.CorrectAnswer}'."
                : $"The correct answer was '{question.CorrectAnswer}'. Take time to understand why this is correct and how it differs from your selection.";

            return new EnhancedFeedback
            {
                MainFeedback = mainFeedback,
                DetailedFeedback = detailedFeedback,
                Strengths = strengths,
                AreasForImprovement = improvements,
                NextSteps = nextSteps
            };
        }

        /// <summary>
        /// Create detailed Level 1 analysis
        /// </summary>
        private Dictionary<string, object> CreateDetailedLevel1Analysis(bool isCorrect, UnifiedQuestionData question, string userAnswer)
        {
            return new Dictionary<string, object>
            {
                ["recognitionAccuracy"] = isCorrect ? 1.0 : 0.0,
                ["questionType"] = question.QuestionType,
                ["responseAnalysis"] = new
                {
                    userAnswer = userAnswer,
                    correctAnswer = question.CorrectAnswer,
                    isCorrect = isCorrect
                },
                ["learningObjectives"] = new
                {
                    conceptRecognition = isCorrect ? "Achieved" : "Needs Practice",
                    readinessForLevel2 = isCorrect ? "Ready" : "Review Required"
                },
                ["recommendations"] = isCorrect
                    ? new[] { "Proceed to Level 2 for deeper understanding" }
                    : new[] { "Review the concept", "Practice similar questions", "Understand the correct answer" }
            };
        }

        /// <summary>
        /// Get embedding similarity between two texts - from Level2OpenAIEvaluationService
        /// </summary>
        private async Task<double> GetEmbeddingSimilarityAsync(string text1, string text2, ILambdaContext context)
        {
            try
            {
                // Handle null or empty inputs
                if (string.IsNullOrWhiteSpace(text1) || string.IsNullOrWhiteSpace(text2))
                {
                    context.Logger.LogWarning($"[UnifiedEval] One or both texts are null/empty for similarity calculation");
                    return 0.0;
                }

                var embedding1 = await GetEmbeddingAsync(text1, context);
                var embedding2 = await GetEmbeddingAsync(text2, context);

                return CalculateCosineSimilarity(embedding1, embedding2);
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[UnifiedEval] Error calculating embedding similarity: {ex.Message}");
                return 0.0; // Return 0 similarity on error
            }
        }

        /// <summary>
        /// Get embedding for text using OpenAI - from Level2OpenAIEvaluationService
        /// </summary>
        private async Task<float[]> GetEmbeddingAsync(string text, ILambdaContext context)
        {
            // Validate input
            if (string.IsNullOrWhiteSpace(text))
            {
                context.Logger.LogWarning($"[UnifiedEval] Empty or null text provided for embedding");
                return new float[1536]; // Return zero vector for text-embedding-3-small
            }

            // Trim and limit text length for API
            text = text.Trim();
            if (text.Length > 8000) // OpenAI embedding limit
            {
                text = text.Substring(0, 8000);
                context.Logger.LogWarning($"[UnifiedEval] Text truncated to 8000 characters for embedding");
            }

            var requestBody = new
            {
                input = text,
                model = _embeddingModel
            };

            var json = JsonConvert.SerializeObject(requestBody);
            var content = new StringContent(json, Encoding.UTF8, "application/json");

            _httpClient.DefaultRequestHeaders.Clear();
            _httpClient.DefaultRequestHeaders.Add("Authorization", $"Bearer {_openAIApiKey}");

            var response = await _httpClient.PostAsync("https://api.openai.com/v1/embeddings", content);
            var responseContent = await response.Content.ReadAsStringAsync();

            if (!response.IsSuccessStatusCode)
            {
                context.Logger.LogError($"[UnifiedEval] OpenAI embedding API error: {response.StatusCode} - {responseContent}");
                throw new Exception($"OpenAI API error: {response.StatusCode} - {responseContent}");
            }

            var result = JsonConvert.DeserializeObject<dynamic>(responseContent);
            var embeddingArray = result.data[0].embedding.ToObject<float[]>();

            return embeddingArray;
        }

        /// <summary>
        /// Calculate cosine similarity between two embeddings - from Level2OpenAIEvaluationService
        /// </summary>
        private double CalculateCosineSimilarity(float[] embedding1, float[] embedding2)
        {
            if (embedding1.Length != embedding2.Length)
                throw new ArgumentException("Embeddings must have the same length");

            double dotProduct = 0;
            double magnitude1 = 0;
            double magnitude2 = 0;

            for (int i = 0; i < embedding1.Length; i++)
            {
                dotProduct += embedding1[i] * embedding2[i];
                magnitude1 += embedding1[i] * embedding1[i];
                magnitude2 += embedding2[i] * embedding2[i];
            }

            magnitude1 = Math.Sqrt(magnitude1);
            magnitude2 = Math.Sqrt(magnitude2);

            if (magnitude1 == 0 || magnitude2 == 0)
                return 0;

            return dotProduct / (magnitude1 * magnitude2);
        }

        /// <summary>
        /// Evaluate with OpenAI 3.5 detailed analysis - cost-effective evaluation
        /// </summary>
        private async Task<OpenAIEvaluationResult> EvaluateWithOpenAI35Async(
            string noteParagraph,
            string userAnswer,
            List<string> keyConcepts,
            double embeddingScore,
            string detectedLanguage,
            ILambdaContext context)
        {
            try
            {
                // Create language-aware prompt
                var languageInstruction = detectedLanguage == "vietnamese"
                    ? "IMPORTANT: The student answered in Vietnamese. Please provide ALL feedback, concepts, and explanations in Vietnamese to maintain language consistency."
                    : "IMPORTANT: The student answered in English. Please provide ALL feedback, concepts, and explanations in English.";

                var prompt = $@"
You are an expert educational evaluator. Please evaluate this student's essay response.

{languageInstruction}

Original Content: {noteParagraph}

Student's Response: {userAnswer}

Key Concepts to Look For: {string.Join(", ", keyConcepts ?? new List<string>())}

Embedding Similarity Score: {embeddingScore:F3}

Please provide:
1. Overall Score (0-100)
2. Concept Coverage (0.0-1.0)
3. Identified Concepts (list) - in the same language as the student's response
4. Missing Concepts (list) - in the same language as the student's response
5. Feedback (brief) - in the same language as the student's response
6. Detailed Feedback (comprehensive) - in the same language as the student's response

Respond in JSON format:
{{
    ""overall_score"": 85,
    ""concept_coverage"": 0.8,
    ""identified_concepts"": [""concept1"", ""concept2""],
    ""missing_concepts"": [""concept3""],
    ""feedback"": ""Good understanding shown"",
    ""detailed_feedback"": ""Detailed analysis...""
}}";

                var requestBody = new
                {
                    model = _chatModel,
                    messages = new[]
                    {
                        new { role = "user", content = prompt }
                    },
                    temperature = 0.3,
                    max_tokens = 1000
                };

                var json = JsonConvert.SerializeObject(requestBody);
                var content = new StringContent(json, Encoding.UTF8, "application/json");

                _httpClient.DefaultRequestHeaders.Clear();
                _httpClient.DefaultRequestHeaders.Add("Authorization", $"Bearer {_openAIApiKey}");

                var response = await _httpClient.PostAsync("https://api.openai.com/v1/chat/completions", content);
                var responseContent = await response.Content.ReadAsStringAsync();

                if (!response.IsSuccessStatusCode)
                {
                    throw new Exception($"OpenAI API error: {response.StatusCode} - {responseContent}");
                }

                var result = JsonConvert.DeserializeObject<dynamic>(responseContent);
                var aiResponse = result.choices[0].message.content.ToString();

                // Parse JSON response
                var evaluation = JsonConvert.DeserializeObject<dynamic>(aiResponse);

                return new OpenAIEvaluationResult
                {
                    OverallScore = evaluation.overall_score ?? (int)(embeddingScore * 60),
                    ConceptCoverage = evaluation.concept_coverage ?? embeddingScore * 0.7,
                    IdentifiedConcepts = evaluation.identified_concepts?.ToObject<List<string>>() ?? new List<string>(),
                    MissingConcepts = evaluation.missing_concepts?.ToObject<List<string>>() ?? (keyConcepts ?? new List<string>()),
                    Feedback = evaluation.feedback?.ToString() ?? "Evaluation completed",
                    DetailedFeedback = evaluation.detailed_feedback?.ToString() ?? "Detailed evaluation completed"
                };
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[UnifiedEval] Error in OpenAI evaluation: {ex.Message}");

                // Return fallback evaluation
                return new OpenAIEvaluationResult
                {
                    OverallScore = (int)(embeddingScore * 60), // Use embedding score as fallback
                    Feedback = "Unable to complete detailed evaluation. Score based on semantic similarity.",
                    DetailedFeedback = "Technical error occurred during detailed evaluation. Please try again.",
                    ConceptCoverage = embeddingScore * 0.7,
                    IdentifiedConcepts = new List<string>(),
                    MissingConcepts = keyConcepts ?? new List<string>()
                };
            }
        }

        /// <summary>
        /// Combine embedding and OpenAI scores - from Level2OpenAIEvaluationService
        /// </summary>
        private int CombineScores(double embeddingScore, int openAIScore)
        {
            // Weighted combination: 40% embedding, 60% OpenAI
            var combinedScore = (embeddingScore * 40) + (openAIScore * 0.6);
            return Math.Max(0, Math.Min(100, (int)Math.Round(combinedScore)));
        }

        /// <summary>
        /// Determine Level 2 evaluation level from score - from Level2OpenAIEvaluationService
        /// </summary>
        private Level2EvaluationLevel DetermineLevel2EvaluationLevel(int score)
        {
            return score switch
            {
                >= 90 => Level2EvaluationLevel.Excellent,
                >= 75 => Level2EvaluationLevel.Good,
                >= 50 => Level2EvaluationLevel.NeedsImprovement,
                _ => Level2EvaluationLevel.Inadequate
            };
        }

        /// <summary>
        /// Determine review interval based on score - from Level2OpenAIEvaluationService
        /// </summary>
        private int DetermineReviewInterval(int score)
        {
            return score switch
            {
                >= 90 => 7,  // 1 week
                >= 75 => 3,  // 3 days
                >= 50 => 1,  // 1 day
                _ => 0       // 12 hours (0.5 days)
            };
        }

        /// <summary>
        /// Create fallback evaluation - from Level2OpenAIEvaluationService
        /// </summary>
        private Level2EvaluationResult CreateLevel2FallbackEvaluation(string detectedLanguage = "english")
        {
            var fallbackFeedback = "Unable to evaluate response. Please try again.";
            var fallbackDetailedFeedback = "Technical error occurred during evaluation. Please retry your submission.";

            return new Level2EvaluationResult
            {
                IsCorrect = false,
                Score = 0,
                EvaluationLevel = Level2EvaluationLevel.Inadequate,
                Feedback = GenerateLanguageAwareFeedback(fallbackFeedback, detectedLanguage),
                DetailedFeedback = GenerateLanguageAwareFeedback(fallbackDetailedFeedback, detectedLanguage),
                NextAction = "retry",
                ShouldRetry = true,
                ShouldProgress = false,
                ShouldUnlockLevel3 = false,
                SemanticSimilarity = 0.0,
                ConceptCoverage = 0.0,
                IdentifiedConcepts = new List<string>(),
                MissingConcepts = new List<string>(),
                ReviewIntervalDays = 1,
                ReviewIntervalDescription = "1 day"
            };
        }

        /// <summary>
        /// Parse evaluation level from string - from Level2EvaluationService
        /// </summary>
        private Level2EvaluationLevel ParseEvaluationLevel(string level)
        {
            return level?.ToLower() switch
            {
                "excellent" => Level2EvaluationLevel.Excellent,
                "good" => Level2EvaluationLevel.Good,
                "needsimprovement" => Level2EvaluationLevel.NeedsImprovement,
                "inadequate" => Level2EvaluationLevel.Inadequate,
                _ => Level2EvaluationLevel.Inadequate
            };
        }

        /// <summary>
        /// Get review interval description - from Level2EvaluationService
        /// </summary>
        private string GetReviewIntervalDescription(int days)
        {
            return days switch
            {
                0 => "12 hours",
                1 => "1 day",
                2 => "2 days",
                >= 3 and <= 7 => $"{days} days",
                _ => "1 week"
            };
        }

        #region Enhanced Level 3 Evaluation Methods

        /// <summary>
        /// Generate simple Level 3 evaluation fallback when OpenAI is not available
        /// </summary>
        private AIEvaluationResponse GenerateEnhancedLevel3EvaluationFallback(
            UnifiedQuestionData question,
            string userResponse,
            ILambdaContext context)
        {
            context.Logger.LogInformation($"[UnifiedEval] Generating simple Level 3 evaluation fallback");

            // Simple heuristic based on response length and basic checks
            var responseLength = userResponse.Trim().Length;
            var wordCount = userResponse.Split(new[] { ' ', '\t', '\n', '\r' }, StringSplitOptions.RemoveEmptyEntries).Length;

            int score;
            string feedback;
            var strengths = new List<string>();
            var improvements = new List<string>();

            if (responseLength < 50 || wordCount < 10)
            {
                score = 20;
                feedback = "Response is too brief. Please provide more detailed analysis.";
                improvements.Add("Provide more detailed explanations");
                improvements.Add("Include specific examples");
            }
            else if (responseLength < 150 || wordCount < 30)
            {
                score = 50;
                feedback = "Good start, but please provide more comprehensive analysis.";
                strengths.Add("Shows basic understanding");
                improvements.Add("Add more detail and examples");
            }
            else if (responseLength < 300 || wordCount < 60)
            {
                score = 70;
                feedback = "Good response with adequate detail.";
                strengths.Add("Good understanding");
                strengths.Add("Adequate detail");
                improvements.Add("Consider adding more specific examples");
            }
            else
            {
                score = 80;
                feedback = "Comprehensive response with good detail.";
                strengths.Add("Comprehensive analysis");
                strengths.Add("Good detail and structure");
            }

            return new AIEvaluationResponse
            {
                OverallScore = score,
                EvaluationLevel = score >= 70 ? "Good" : "NeedsImprovement",
                Feedback = feedback,
                DetailedFeedback = feedback,
                Strengths = strengths,
                Improvements = improvements,
                ConfidenceScore = 0.5, // Lower confidence for fallback evaluation

                // Unified fields for both Level 2 and Level 3 compatibility
                SemanticSimilarity = score >= 70 ? 0.7 : 0.4,
                ConceptCoverage = score >= 70 ? 0.7 : 0.4,
                IdentifiedConcepts = strengths,
                MissingConcepts = improvements,
                NextAction = score >= 70 ? "continue" : "retry",
                ReviewIntervalDays = score >= 70 ? 3 : 1
            };
        }

        /// <summary>
        /// Parse enhanced evaluation response from API
        /// </summary>
        private AIEvaluationResponse ParseEnhancedEvaluationResponse(
            JsonElement apiResult,
            UnifiedQuestionData question,
            ILambdaContext context)
        {
            var response = new AIEvaluationResponse();

            // Detect format: Level 2 uses "is_correct", Level 3 uses "isCorrect"
            bool isLevel2Format = apiResult.TryGetProperty("is_correct", out _);
            bool isLevel3Format = apiResult.TryGetProperty("isCorrect", out _);

            if (isLevel2Format)
            {
                // Parse Level 2 format (from Level2EvaluationFunction)
                context.Logger.LogInformation($"[UnifiedEval] Parsing Level 2 evaluation response format");

                if (apiResult.TryGetProperty("score", out var scoreElement) &&
                    scoreElement.TryGetInt32(out var score))
                {
                    response.OverallScore = score;
                }

                if (apiResult.TryGetProperty("is_correct", out var isCorrectElement))
                {
                    response.EvaluationLevel = isCorrectElement.GetBoolean() ? "Good" : "NeedsImprovement";
                }

                if (apiResult.TryGetProperty("detailed_feedback", out var detailedFeedbackElement))
                {
                    response.Feedback = detailedFeedbackElement.GetString() ?? "";
                    response.DetailedFeedback = detailedFeedbackElement.GetString() ?? "";
                }

                if (apiResult.TryGetProperty("evaluation_level", out var evalLevelElement))
                {
                    response.EvaluationLevel = evalLevelElement.GetString() ?? "NeedsImprovement";
                }

                // Parse Level 2 specific fields
                if (apiResult.TryGetProperty("semantic_similarity", out var semanticElement) &&
                    semanticElement.TryGetDouble(out var semantic))
                {
                    response.SemanticSimilarity = semantic;
                }

                if (apiResult.TryGetProperty("concept_coverage", out var coverageElement) &&
                    coverageElement.TryGetDouble(out var coverage))
                {
                    response.ConceptCoverage = coverage;
                }

                // Parse arrays
                if (apiResult.TryGetProperty("identified_concepts", out var identifiedElement) && identifiedElement.ValueKind == JsonValueKind.Array)
                {
                    response.IdentifiedConcepts = new List<string>();
                    foreach (var concept in identifiedElement.EnumerateArray())
                    {
                        var conceptText = concept.GetString();
                        if (!string.IsNullOrEmpty(conceptText))
                        {
                            response.IdentifiedConcepts.Add(conceptText);
                        }
                    }
                }

                if (apiResult.TryGetProperty("missing_concepts", out var missingElement) && missingElement.ValueKind == JsonValueKind.Array)
                {
                    response.MissingConcepts = new List<string>();
                    foreach (var concept in missingElement.EnumerateArray())
                    {
                        var conceptText = concept.GetString();
                        if (!string.IsNullOrEmpty(conceptText))
                        {
                            response.MissingConcepts.Add(conceptText);
                        }
                    }
                }

                if (apiResult.TryGetProperty("next_action", out var nextActionElement))
                {
                    response.NextAction = nextActionElement.GetString() ?? "continue";
                }

                if (apiResult.TryGetProperty("review_interval_days", out var reviewElement) &&
                    reviewElement.TryGetInt32(out var reviewDays))
                {
                    response.ReviewIntervalDays = reviewDays;
                }

                response.ConfidenceScore = 0.8; // Default for Level 2
            }
            else if (isLevel3Format)
            {
                // Parse Level 3 format (from Level3EvaluationFunction)
                context.Logger.LogInformation($"[UnifiedEval] Parsing Level 3 evaluation response format");

                if (apiResult.TryGetProperty("score", out var scoreElement) &&
                    scoreElement.TryGetInt32(out var score))
                {
                    response.OverallScore = score;
                }

                if (apiResult.TryGetProperty("isCorrect", out var isCorrectElement))
                {
                    response.EvaluationLevel = isCorrectElement.GetBoolean() ? "Good" : "NeedsImprovement";
                }

                if (apiResult.TryGetProperty("feedback", out var feedbackElement))
                {
                    response.Feedback = feedbackElement.GetString() ?? "";
                }

                if (apiResult.TryGetProperty("detailedFeedback", out var detailedFeedbackElement))
                {
                    response.DetailedFeedback = detailedFeedbackElement.GetString() ?? "";
                }

                // Parse enhanced Level 3 feedback arrays
                response.CorrectAspects = ExtractStringList(apiResult, "correctAspects");
                response.IncorrectAspects = ExtractStringList(apiResult, "incorrectAspects");
                response.MissingAspects = ExtractStringList(apiResult, "missingAspects");
                response.Improvements = ExtractStringList(apiResult, "improvements");

                // Parse evaluation metadata if available
                if (apiResult.TryGetProperty("evaluationMetadata", out var metadataElement))
                {
                    response.EvaluationMetadata = ParseEvaluationMetadata(metadataElement, context);
                }

                // Fallback to legacy fields if enhanced fields are not available
                if (response.CorrectAspects?.Count == 0)
                {
                    response.CorrectAspects = ExtractStringList(apiResult, "strengths");
                }

                if (response.MissingAspects?.Count == 0)
                {
                    response.MissingAspects = ExtractStringList(apiResult, "areasForImprovement");
                }

                if (apiResult.TryGetProperty("confidenceScore", out var confidenceElement) &&
                    confidenceElement.TryGetDouble(out var confidence))
                {
                    response.ConfidenceScore = confidence;
                }
                else
                {
                    response.ConfidenceScore = 0.8; // Default confidence
                }

                // Parse Level 3 detailed scoring fields that are missing
                if (apiResult.TryGetProperty("conceptualUnderstanding", out var conceptualElement) &&
                    conceptualElement.TryGetInt32(out var conceptualScore))
                {
                    response.ConceptualUnderstanding = conceptualScore;
                }

                if (apiResult.TryGetProperty("appliedThinking", out var appliedElement) &&
                    appliedElement.TryGetInt32(out var appliedScore))
                {
                    response.AppliedThinking = appliedScore;
                }

                if (apiResult.TryGetProperty("depthAndQuality", out var depthElement) &&
                    depthElement.TryGetInt32(out var depthScore))
                {
                    response.DepthAndQuality = depthScore;
                }

                if (apiResult.TryGetProperty("communication", out var communicationElement) &&
                    communicationElement.TryGetInt32(out var communicationScore))
                {
                    response.Communication = communicationScore;
                }

                if (apiResult.TryGetProperty("evaluationReasoning", out var reasoningElement))
                {
                    response.EvaluationReasoning = reasoningElement.GetString() ?? "";
                }

                // Parse enhanced Level 3 feedback fields
                if (apiResult.TryGetProperty("conceptGaps", out var conceptGapsElement) &&
                    conceptGapsElement.ValueKind == JsonValueKind.Array)
                {
                    response.ConceptGaps = ExtractStringList(apiResult, "conceptGaps");
                }

                if (apiResult.TryGetProperty("learningRecommendations", out var learningRecsElement) &&
                    learningRecsElement.ValueKind == JsonValueKind.Array)
                {
                    response.LearningRecommendations = ExtractStringList(apiResult, "learningRecommendations");
                }

                if (apiResult.TryGetProperty("practiceActivities", out var practiceElement) &&
                    practiceElement.ValueKind == JsonValueKind.Array)
                {
                    response.PracticeActivities = ExtractStringList(apiResult, "practiceActivities");
                }

                if (apiResult.TryGetProperty("keyInsights", out var insightsElement) &&
                    insightsElement.ValueKind == JsonValueKind.Array)
                {
                    response.KeyInsights = ExtractStringList(apiResult, "keyInsights");
                }

                if (apiResult.TryGetProperty("masteryIndicators", out var masteryElement) &&
                    masteryElement.ValueKind == JsonValueKind.Array)
                {
                    response.MasteryIndicators = ExtractStringList(apiResult, "masteryIndicators");
                }

                if (apiResult.TryGetProperty("commonMistakes", out var mistakesElement) &&
                    mistakesElement.ValueKind == JsonValueKind.Array)
                {
                    response.CommonMistakes = ExtractStringList(apiResult, "commonMistakes");
                }

                if (apiResult.TryGetProperty("resourceSuggestions", out var resourcesElement) &&
                    resourcesElement.ValueKind == JsonValueKind.Array)
                {
                    response.ResourceSuggestions = ExtractStringList(apiResult, "resourceSuggestions");
                }

                // Parse next action
                if (apiResult.TryGetProperty("nextAction", out var nextActionElement1))
                {
                    response.NextAction = nextActionElement1.GetString() ?? "continue";
                }

                // Parse review interval
                if (apiResult.TryGetProperty("reviewIntervalDays", out var reviewElement) &&
                    reviewElement.TryGetInt32(out var reviewDays))
                {
                    response.ReviewIntervalDays = reviewDays;
                }
                else
                {
                    // Default review interval based on score
                    response.ReviewIntervalDays = response.OverallScore >= 80 ? 7 :
                                                 response.OverallScore >= 60 ? 3 : 1;
                }

                if (apiResult.TryGetProperty("professionalRelevance", out var profRelevanceElement))
                {
                    response.ProfessionalRelevance = profRelevanceElement.GetString() ?? "";
                }

                // Parse actual Level 3 feedback fields from Python function
                if (apiResult.TryGetProperty("correctAspects", out var correctAspectsElement) &&
                    correctAspectsElement.ValueKind == JsonValueKind.Array)
                {
                    response.CorrectAspects = new List<string>();
                    foreach (var item in correctAspectsElement.EnumerateArray())
                    {
                        if (item.ValueKind == JsonValueKind.String)
                        {
                            response.CorrectAspects.Add(item.GetString() ?? "");
                        }
                    }
                }

                if (apiResult.TryGetProperty("incorrectAspects", out var incorrectAspectsElement) &&
                    incorrectAspectsElement.ValueKind == JsonValueKind.Array)
                {
                    response.IncorrectAspects = new List<string>();
                    foreach (var item in incorrectAspectsElement.EnumerateArray())
                    {
                        if (item.ValueKind == JsonValueKind.String)
                        {
                            response.IncorrectAspects.Add(item.GetString() ?? "");
                        }
                    }
                }

                if (apiResult.TryGetProperty("missingAspects", out var missingAspectsElement) &&
                    missingAspectsElement.ValueKind == JsonValueKind.Array)
                {
                    response.MissingAspects = new List<string>();
                    foreach (var item in missingAspectsElement.EnumerateArray())
                    {
                        if (item.ValueKind == JsonValueKind.String)
                        {
                            response.MissingAspects.Add(item.GetString() ?? "");
                        }
                    }
                }

                if (apiResult.TryGetProperty("knowledgeGaps", out var knowledgeGapsElement) &&
                    knowledgeGapsElement.ValueKind == JsonValueKind.Array)
                {
                    response.KnowledgeGaps = new List<string>();
                    foreach (var item in knowledgeGapsElement.EnumerateArray())
                    {
                        if (item.ValueKind == JsonValueKind.String)
                        {
                            response.KnowledgeGaps.Add(item.GetString() ?? "");
                        }
                    }
                }

                if (apiResult.TryGetProperty("teacherComment", out var teacherCommentElement))
                {
                    response.TeacherComment = teacherCommentElement.GetString() ?? "";
                }

                if (apiResult.TryGetProperty("studyRecommendations", out var studyRecommendationsElement) &&
                    studyRecommendationsElement.ValueKind == JsonValueKind.Array)
                {
                    response.StudyRecommendations = new List<string>();
                    foreach (var item in studyRecommendationsElement.EnumerateArray())
                    {
                        if (item.ValueKind == JsonValueKind.String)
                        {
                            response.StudyRecommendations.Add(item.GetString() ?? "");
                        }
                    }
                }

                if (apiResult.TryGetProperty("conceptsToReview", out var conceptsToReviewElement) &&
                    conceptsToReviewElement.ValueKind == JsonValueKind.Array)
                {
                    response.ConceptsToReview = new List<string>();
                    foreach (var item in conceptsToReviewElement.EnumerateArray())
                    {
                        if (item.ValueKind == JsonValueKind.String)
                        {
                            response.ConceptsToReview.Add(item.GetString() ?? "");
                        }
                    }
                }

                if (apiResult.TryGetProperty("evaluationReasoning", out var evaluationReasoningElement))
                {
                    response.EvaluationReasoning = evaluationReasoningElement.GetString() ?? "";
                }

                // Parse metadata if present
                if (apiResult.TryGetProperty("metadata", out var generalMetadataElement) &&
                    generalMetadataElement.ValueKind == JsonValueKind.Object)
                {
                    response.Metadata = new Dictionary<string, object>();
                    foreach (var property in generalMetadataElement.EnumerateObject())
                    {
                        response.Metadata[property.Name] = property.Value.ToString();
                    }
                }

                // Parse nextAction from Level 3 response
                if (apiResult.TryGetProperty("nextAction", out var nextActionElement2))
                {
                    response.NextAction = nextActionElement2.GetString() ?? "continue";
                }
                else
                {
                    response.NextAction = response.OverallScore >= 70 ? "continue" : "retry";
                }

                // Map Level 3 data to Level 2 compatible fields for unified processing
                response.IdentifiedConcepts = response.Strengths ?? new List<string>();
                response.MissingConcepts = response.Improvements ?? new List<string>();
                response.SemanticSimilarity = response.OverallScore >= 70 ? 0.7 : 0.4;
                response.ConceptCoverage = response.OverallScore >= 70 ? 0.7 : 0.4;
                response.ReviewIntervalDays = response.OverallScore >= 70 ? 3 : 1;
            }
            else
            {
                context.Logger.LogWarning($"[UnifiedEval] Unknown evaluation response format - using defaults");
                response.OverallScore = 0;
                response.EvaluationLevel = "Inadequate";
                response.Feedback = "Unable to parse evaluation response";
                response.DetailedFeedback = "Technical error occurred during evaluation parsing";
                response.ConfidenceScore = 0.1;
            }

            context.Logger.LogInformation($"[UnifiedEval] Parsed evaluation: Score={response.OverallScore}, Level='{response.EvaluationLevel}', Format={( isLevel2Format ? "Level2" : isLevel3Format ? "Level3" : "Unknown")}");
            return response;
        }

        /// <summary>
        /// Helper method to parse JsonElement to Dictionary
        /// </summary>
        private Dictionary<string, object> ParseJsonElementToDictionary(JsonElement element)
        {
            var result = new Dictionary<string, object>();

            if (element.ValueKind == JsonValueKind.Object)
            {
                foreach (var property in element.EnumerateObject())
                {
                    switch (property.Value.ValueKind)
                    {
                        case JsonValueKind.String:
                            result[property.Name] = property.Value.GetString() ?? "";
                            break;
                        case JsonValueKind.Number:
                            if (property.Value.TryGetDouble(out var doubleValue))
                                result[property.Name] = doubleValue;
                            break;
                        case JsonValueKind.True:
                        case JsonValueKind.False:
                            result[property.Name] = property.Value.GetBoolean();
                            break;
                        case JsonValueKind.Array:
                            var arrayItems = property.Value.EnumerateArray()
                                .Select(item => item.ValueKind == JsonValueKind.String ? item.GetString() : item.ToString())
                                .ToList();
                            result[property.Name] = arrayItems;
                            break;
                        default:
                            result[property.Name] = property.Value.ToString();
                            break;
                    }
                }
            }

            return result;
        }

        /// <summary>
        /// Extract string list from JsonElement property
        /// </summary>
        private List<string> ExtractStringList(JsonElement jsonElement, string propertyName)
        {
            var result = new List<string>();

            if (jsonElement.TryGetProperty(propertyName, out var property) &&
                property.ValueKind == JsonValueKind.Array)
            {
                foreach (var item in property.EnumerateArray())
                {
                    var stringValue = item.GetString();
                    if (!string.IsNullOrEmpty(stringValue))
                    {
                        result.Add(stringValue);
                    }
                }
            }

            return result;
        }

        /// <summary>
        /// Parse evaluation metadata from Level 3 Evaluation Function response
        /// </summary>
        private EvaluationMetadata ParseEvaluationMetadata(JsonElement metadataElement, ILambdaContext context)
        {
            try
            {
                var metadata = new EvaluationMetadata();

                if (metadataElement.TryGetProperty("questionId", out var questionIdElement))
                {
                    metadata.QuestionId = questionIdElement.GetString() ?? "";
                }

                if (metadataElement.TryGetProperty("evaluationTime", out var evaluationTimeElement))
                {
                    metadata.EvaluationTime = evaluationTimeElement.GetString() ?? "";
                }

                if (metadataElement.TryGetProperty("textSimilarity", out var textSimilarityElement) &&
                    textSimilarityElement.TryGetDouble(out var textSimilarity))
                {
                    metadata.TextSimilarity = textSimilarity;
                }

                if (metadataElement.TryGetProperty("penaltyApplied", out var penaltyAppliedElement))
                {
                    metadata.PenaltyApplied = penaltyAppliedElement.GetBoolean();
                }

                if (metadataElement.TryGetProperty("evaluationMethod", out var evaluationMethodElement))
                {
                    metadata.EvaluationMethod = evaluationMethodElement.GetString() ?? "";
                }

                if (metadataElement.TryGetProperty("modelVersion", out var modelVersionElement))
                {
                    metadata.ModelVersion = modelVersionElement.GetString() ?? "";
                }

                // Parse additional data as a dictionary
                foreach (var property in metadataElement.EnumerateObject())
                {
                    if (!new[] { "questionId", "evaluationTime", "textSimilarity", "penaltyApplied", "evaluationMethod", "modelVersion" }.Contains(property.Name))
                    {
                        metadata.AdditionalData[property.Name] = property.Value.ToString();
                    }
                }

                context.Logger.LogInformation($"[UnifiedEval] Parsed evaluation metadata: QuestionId={metadata.QuestionId}, TextSimilarity={metadata.TextSimilarity:F3}, PenaltyApplied={metadata.PenaltyApplied}");

                return metadata;
            }
            catch (Exception ex)
            {
                context.Logger.LogError($"[UnifiedEval] Error parsing evaluation metadata: {ex.Message}");
                return new EvaluationMetadata();
            }
        }

        /// <summary>
        /// Analyze competency demonstration in the response
        /// </summary>
        private Dictionary<string, object> AnalyzeCompetencyDemonstration(string userResponse, UnifiedQuestionData question)
        {
            var competencies = new Dictionary<string, object>();

            // Analyze different competency dimensions
            competencies["conceptual_understanding"] = AnalyzeConceptualUnderstanding(userResponse, question);
            competencies["practical_application"] = AnalyzePracticalApplication(userResponse, question);
            competencies["critical_thinking"] = AnalyzeCriticalThinking(userResponse);
            competencies["communication_clarity"] = AnalyzeCommunicationClarity(userResponse);
            competencies["problem_solving"] = AnalyzeProblemSolving(userResponse, question);
            competencies["creativity_innovation"] = AnalyzeCreativityInnovation(userResponse);

            return competencies;
        }

        /// <summary>
        /// Calculate enhanced criterion score with multiple factors
        /// </summary>
        private double CalculateEnhancedCriterionScore(
            EvaluationCriterion criterion,
            string userResponse,
            ResponseAnalysis responseAnalysis,
            Dictionary<string, object> competencyAnalysis)
        {
            var baseScore = 0.5; // Start with 50%
            var criterionName = criterion.Name.ToLower();

            // Adjust score based on criterion type and response quality
            if (criterionName.Contains("understanding") || criterionName.Contains("conceptual"))
            {
                var understanding = (double)(competencyAnalysis["conceptual_understanding"] ?? 0.5);
                baseScore = understanding;
            }
            else if (criterionName.Contains("application") || criterionName.Contains("practical"))
            {
                var application = (double)(competencyAnalysis["practical_application"] ?? 0.5);
                baseScore = application;
            }
            else if (criterionName.Contains("clarity") || criterionName.Contains("communication"))
            {
                var clarity = (double)(competencyAnalysis["communication_clarity"] ?? 0.5);
                baseScore = clarity;
            }
            else if (criterionName.Contains("critical") || criterionName.Contains("analysis"))
            {
                var criticalThinking = (double)(competencyAnalysis["critical_thinking"] ?? 0.5);
                baseScore = criticalThinking;
            }

            // Apply response quality modifiers
            var qualityModifier = CalculateQualityModifier(responseAnalysis);
            var finalScore = Math.Max(0.0, Math.Min(1.0, baseScore * qualityModifier));

            return finalScore;
        }

        /// <summary>
        /// Generate criterion-specific feedback
        /// </summary>
        private (string strength, string improvement) GenerateCriterionFeedback(
            EvaluationCriterion criterion,
            double score,
            string userResponse)
        {
            var criterionName = criterion.Name.ToLower();
            string strength = null;
            string improvement = null;

            if (score >= 0.8)
            {
                strength = $"Excellent {criterion.Name.ToLower()}: You demonstrate solid grasp of the underlying concepts";
            }
            else if (score >= 0.6)
            {
                strength = $"Good {criterion.Name.ToLower()}: You show good practical application skills";
            }

            if (score < 0.7)
            {
                improvement = $"Improve {criterion.Name.ToLower()}: Focus on strengthening this skill through targeted practice";
            }

            return (strength, improvement);
        }

        /// <summary>
        /// Generate personalized next steps based on analysis
        /// </summary>
        private List<string> GeneratePersonalizedNextSteps(
            Dictionary<string, double> criterionScores,
            Dictionary<string, object> competencyAnalysis,
            UnifiedQuestionData question)
        {
            var nextSteps = new List<string>();

            // Identify weakest areas
            if (criterionScores.Any())
            {
                var weakestCriterion = criterionScores.OrderBy(kvp => kvp.Value).First();
                var strongestCriterion = criterionScores.OrderByDescending(kvp => kvp.Value).First();

                // Generate targeted next steps
                if (weakestCriterion.Value < 0.6)
                {
                    nextSteps.Add($"Focus on improving {weakestCriterion.Key.ToLower()}: Practice with case studies and real-world scenarios");
                }

                if (strongestCriterion.Value >= 0.8)
                {
                    nextSteps.Add($"Leverage your strength in {strongestCriterion.Key.ToLower()}: Use your skills to tackle more complex problems");
                }
            }

            // Add general next steps based on question type
            var questionType = question.QuestionType?.ToLower() ?? "general";
            if (questionType.Contains("scenario"))
            {
                nextSteps.Add("Practice with similar scenarios");
            }
            else if (questionType.Contains("problem"))
            {
                nextSteps.Add("Study problem-solving methodologies");
            }
            else
            {
                nextSteps.Add("Continue practicing application skills");
            }

            return nextSteps.Take(4).ToList(); // Limit to 4 most relevant steps
        }

        /// <summary>
        /// Calculate evaluation confidence based on analysis quality
        /// </summary>
        private double CalculateEvaluationConfidence(
            ResponseAnalysis responseAnalysis,
            Dictionary<string, object> competencyAnalysis)
        {
            var baseConfidence = 0.7;

            // Adjust based on response length and structure
            if (responseAnalysis.WordCount >= 100) baseConfidence += 0.1;
            if (responseAnalysis.StructureQuality >= 70) baseConfidence += 0.1;
            if (responseAnalysis.LogicalFlow >= 70) baseConfidence += 0.1;

            return Math.Max(0.5, Math.Min(1.0, baseConfidence));
        }

        /// <summary>
        /// Analyze conceptual understanding demonstrated in response
        /// </summary>
        private double AnalyzeConceptualUnderstanding(string userResponse, UnifiedQuestionData question)
        {
            var score = 0.5; // Base score

            // Check for explanation depth
            if (userResponse.Contains("because") || userResponse.Contains("therefore") || userResponse.Contains("due to"))
                score += 0.2;

            // Check for theoretical grounding
            if (userResponse.Contains("principle") || userResponse.Contains("theory") || userResponse.Contains("concept"))
                score += 0.2;

            // Check response length for depth
            if (userResponse.Length > 200)
                score += 0.1;

            return Math.Max(0.0, Math.Min(1.0, score));
        }

        /// <summary>
        /// Analyze practical application demonstrated in response
        /// </summary>
        private double AnalyzePracticalApplication(string userResponse, UnifiedQuestionData question)
        {
            var score = 0.4; // Base score

            // Check for action-oriented language
            var actionWords = new[] { "implement", "apply", "execute", "develop", "create", "build", "design", "establish" };
            var actionCount = actionWords.Count(word => userResponse.ToLower().Contains(word));
            score += Math.Min(0.3, actionCount * 0.1);

            // Check for specific examples
            if (userResponse.Contains("example") || userResponse.Contains("instance") || userResponse.Contains("case"))
                score += 0.2;

            // Check for practical considerations
            if (userResponse.Contains("resource") || userResponse.Contains("budget") || userResponse.Contains("timeline"))
                score += 0.1;

            return Math.Max(0.0, Math.Min(1.0, score));
        }

        /// <summary>
        /// Analyze critical thinking demonstrated in response
        /// </summary>
        private double AnalyzeCriticalThinking(string userResponse)
        {
            var score = 0.4; // Base score

            // Check for analysis indicators
            var analysisWords = new[] { "analyze", "evaluate", "assess", "consider", "examine", "compare", "contrast" };
            var analysisCount = analysisWords.Count(word => userResponse.ToLower().Contains(word));
            score += Math.Min(0.3, analysisCount * 0.1);

            // Check for multiple perspectives
            if (userResponse.Contains("however") || userResponse.Contains("alternatively") || userResponse.Contains("on the other hand"))
                score += 0.2;

            // Check for questioning or uncertainty acknowledgment
            if (userResponse.Contains("might") || userResponse.Contains("could") || userResponse.Contains("potential"))
                score += 0.1;

            return Math.Max(0.0, Math.Min(1.0, score));
        }

        /// <summary>
        /// Analyze communication clarity in response
        /// </summary>
        private double AnalyzeCommunicationClarity(string userResponse)
        {
            var score = 0.5; // Base score

            // Check for clear transitions
            var transitionWords = new[] { "first", "second", "next", "then", "finally", "in conclusion", "therefore" };
            var transitionCount = transitionWords.Count(word => userResponse.ToLower().Contains(word));
            score += Math.Min(0.2, transitionCount * 0.05);

            // Check for conciseness vs completeness balance
            var words = userResponse.Split(new[] { ' ', '\n', '\r' }, StringSplitOptions.RemoveEmptyEntries);
            if (words.Length >= 50 && words.Length <= 300)
                score += 0.2;

            // Penalize for excessive length without structure
            if (words.Length > 500)
                score -= 0.1;

            return Math.Max(0.0, Math.Min(1.0, score));
        }

        /// <summary>
        /// Analyze problem-solving approach in response
        /// </summary>
        private double AnalyzeProblemSolving(string userResponse, UnifiedQuestionData question)
        {
            var score = 0.4; // Base score

            // Check for problem identification
            if (userResponse.Contains("problem") || userResponse.Contains("challenge") || userResponse.Contains("issue"))
                score += 0.2;

            // Check for solution-oriented language
            var solutionWords = new[] { "solution", "solve", "resolve", "address", "tackle", "approach" };
            var solutionCount = solutionWords.Count(word => userResponse.ToLower().Contains(word));
            score += Math.Min(0.3, solutionCount * 0.1);

            // Check for consideration of alternatives
            if (userResponse.Contains("alternative") || userResponse.Contains("option") || userResponse.Contains("approach"))
                score += 0.1;

            return Math.Max(0.0, Math.Min(1.0, score));
        }

        /// <summary>
        /// Analyze creativity and innovation in response
        /// </summary>
        private double AnalyzeCreativityInnovation(string userResponse)
        {
            var score = 0.3; // Base score (creativity is harder to detect automatically)

            // Check for innovative language
            var innovativeWords = new[] { "innovative", "creative", "novel", "unique", "original", "breakthrough" };
            var innovativeCount = innovativeWords.Count(word => userResponse.ToLower().Contains(word));
            score += Math.Min(0.3, innovativeCount * 0.1);

            // Check for out-of-the-box thinking indicators
            if (userResponse.Contains("unconventional") || userResponse.Contains("different approach") || userResponse.Contains("new way"))
                score += 0.2;

            // Check for combination of ideas
            if (userResponse.Contains("combine") || userResponse.Contains("integrate") || userResponse.Contains("merge"))
                score += 0.2;

            return Math.Max(0.0, Math.Min(1.0, score));
        }

        /// <summary>
        /// Calculate quality modifier based on response analysis
        /// </summary>
        private double CalculateQualityModifier(ResponseAnalysis responseAnalysis)
        {
            var modifier = 1.0;

            // Length modifier
            if (responseAnalysis.WordCount < 50) modifier *= 0.8;
            else if (responseAnalysis.WordCount > 300) modifier *= 1.1;

            // Structure quality modifier
            modifier *= (responseAnalysis.StructureQuality / 100.0) * 0.2 + 0.8;

            // Readability modifier
            modifier *= (responseAnalysis.ReadabilityScore / 100.0) * 0.1 + 0.9;

            return Math.Max(0.5, Math.Min(1.5, modifier));
        }

        /// <summary>
        /// Parse competency mapping from API response
        /// </summary>
        private Dictionary<string, object> ParseCompetencyMapping(JsonElement competencyElement)
        {
            var mapping = new Dictionary<string, object>();

            foreach (var competency in competencyElement.EnumerateObject())
            {
                if (competency.Value.TryGetDouble(out var score))
                {
                    mapping[competency.Name] = score;
                }
                else if (competency.Value.ValueKind == JsonValueKind.Object)
                {
                    var nestedMapping = new Dictionary<string, object>();
                    foreach (var nested in competency.Value.EnumerateObject())
                    {
                        if (nested.Value.TryGetDouble(out var nestedScore))
                        {
                            nestedMapping[nested.Name] = nestedScore;
                        }
                    }
                    mapping[competency.Name] = nestedMapping;
                }
            }

            return mapping;
        }

        /// <summary>
        /// Analyze criterion fulfillment with detailed scoring
        /// </summary>
        private Dictionary<string, object> AnalyzeCriterionFulfillment(string userResponse, List<EvaluationCriterion> criteria)
        {
            var analysis = new Dictionary<string, object>();

            foreach (var criterion in criteria)
            {
                var fulfillment = new Dictionary<string, object>
                {
                    ["criterion_name"] = criterion.Name,
                    ["description"] = criterion.Description,
                    ["evidence_found"] = FindEvidenceForCriterion(userResponse, criterion),
                    ["missing_elements"] = FindMissingElements(userResponse, criterion),
                    ["quality_indicators"] = AssessQualityIndicators(userResponse, criterion),
                    ["improvement_potential"] = AssessImprovementPotential(userResponse, criterion)
                };

                analysis[criterion.Name] = fulfillment;
            }

            return analysis;
        }

        /// <summary>
        /// Find evidence for specific criterion in response
        /// </summary>
        private List<string> FindEvidenceForCriterion(string userResponse, EvaluationCriterion criterion)
        {
            var evidence = new List<string>();
            var criterionName = criterion.Name.ToLower();

            // Look for evidence based on criterion type
            if (criterionName.Contains("understanding"))
            {
                if (userResponse.Contains("because") || userResponse.Contains("therefore"))
                    evidence.Add("Shows causal reasoning");
                if (userResponse.Contains("concept") || userResponse.Contains("principle"))
                    evidence.Add("References key concepts");
            }
            else if (criterionName.Contains("application"))
            {
                if (userResponse.Contains("implement") || userResponse.Contains("apply"))
                    evidence.Add("Uses action-oriented language");
                if (userResponse.Contains("example") || userResponse.Contains("case"))
                    evidence.Add("Provides concrete examples");
            }

            return evidence;
        }

        /// <summary>
        /// Find missing elements for criterion
        /// </summary>
        private List<string> FindMissingElements(string userResponse, EvaluationCriterion criterion)
        {
            var missing = new List<string>();
            var criterionName = criterion.Name.ToLower();

            if (criterionName.Contains("understanding") && !userResponse.Contains("because") && !userResponse.Contains("therefore"))
                missing.Add("Lacks explanatory reasoning");

            if (criterionName.Contains("application") && !userResponse.Contains("example") && !userResponse.Contains("case"))
                missing.Add("Needs concrete examples");

            return missing;
        }

        /// <summary>
        /// Assess quality indicators for criterion
        /// </summary>
        private Dictionary<string, double> AssessQualityIndicators(string userResponse, EvaluationCriterion criterion)
        {
            var indicators = new Dictionary<string, double>();
            var criterionName = criterion.Name.ToLower();

            if (criterionName.Contains("understanding"))
            {
                indicators["depth"] = userResponse.Length > 200 ? 0.8 : 0.5;
                indicators["accuracy"] = userResponse.Contains("principle") ? 0.9 : 0.6;
            }
            else if (criterionName.Contains("application"))
            {
                indicators["practicality"] = userResponse.Contains("implement") ? 0.8 : 0.5;
                indicators["specificity"] = userResponse.Contains("example") ? 0.9 : 0.4;
            }

            return indicators;
        }

        /// <summary>
        /// Assess improvement potential for criterion
        /// </summary>
        private string AssessImprovementPotential(string userResponse, EvaluationCriterion criterion)
        {
            var criterionName = criterion.Name.ToLower();

            if (criterionName.Contains("understanding"))
                return userResponse.Length > 100 ? "High - good foundation to build upon" : "Medium - needs more depth";
            else if (criterionName.Contains("application"))
                return userResponse.Contains("example") ? "High - shows practical thinking" : "Medium - needs more examples";
            else
                return "Medium - room for development";
        }

        #endregion

        #endregion
    }

    // Supporting classes for Level 3 evaluation
    public class ResponseAnalysis
    {
        public int WordCount { get; set; }
        public int CharacterCount { get; set; }
        public double ReadabilityScore { get; set; }
        public double StructureQuality { get; set; }
        public double LogicalFlow { get; set; }
        public double PracticalFeasibility { get; set; }
        public List<string> KeyPhrases { get; set; } = new List<string>();
        public List<string> IdentifiedConcepts { get; set; } = new List<string>();
        public Dictionary<string, double> ConceptCoverage { get; set; } = new Dictionary<string, double>();
    }



    #region Level 2 Data Structures - Integrated from Original Level2 Services

    /// <summary>
    /// Level 2 evaluation result with NLP analysis - integrated from ILevel2EvaluationService
    /// </summary>
    public class Level2EvaluationResult
    {
        public bool IsCorrect { get; set; }
        public int Score { get; set; } // Percentage score (0-100)
        public Level2EvaluationLevel EvaluationLevel { get; set; }
        public string Feedback { get; set; }
        public string Explanation { get; set; }
        public string NextAction { get; set; }
        public bool ShouldRetry { get; set; }
        public bool ShouldProgress { get; set; }
        public bool ShouldUnlockLevel3 { get; set; }

        // NLP analysis
        public double SemanticSimilarity { get; set; } // 0.0-1.0
        public double ConceptCoverage { get; set; } // 0.0-1.0
        public List<string> IdentifiedConcepts { get; set; } = new();
        public List<string> MissingConcepts { get; set; } = new();
        public string DetailedFeedback { get; set; }

        // Scheduling
        public int ReviewIntervalDays { get; set; }
        public string ReviewIntervalDescription { get; set; }
    }

    /// <summary>
    /// Level 2 evaluation levels - integrated from Level2ReviewResponses
    /// </summary>
    public enum Level2EvaluationLevel
    {
        Excellent,
        Good,
        NeedsImprovement,
        Inadequate
    }

    /// <summary>
    /// OpenAI evaluation result - from Level2OpenAIEvaluationService
    /// </summary>
    public class OpenAIEvaluationResult
    {
        public double OverallScore { get; set; }
        public string Feedback { get; set; }
        public string DetailedFeedback { get; set; }
        public double ConceptCoverage { get; set; }
        public List<string> IdentifiedConcepts { get; set; } = new List<string>();
        public List<string> MissingConcepts { get; set; } = new List<string>();
    }

    /// <summary>
    /// Enhanced feedback structure for detailed evaluation results
    /// </summary>
    public class EnhancedFeedback
    {
        public string MainFeedback { get; set; }
        public string DetailedFeedback { get; set; }
        public List<string> Strengths { get; set; } = new List<string>();
        public List<string> AreasForImprovement { get; set; } = new List<string>();
        public List<string> NextSteps { get; set; } = new List<string>();
    }

    #endregion
}

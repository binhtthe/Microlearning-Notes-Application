using System;
using System.Collections.Generic;
using System.Text.RegularExpressions;
using System.Threading.Tasks;
using Common.Models;
using Common.Repositories;

namespace NotificationFunction.Services
{
    public class NotificationTemplateService
    {
        private readonly INotificationTemplateRepository _templateRepository;

        public NotificationTemplateService(INotificationTemplateRepository templateRepository)
        {
            _templateRepository = templateRepository;
        }

        public async Task<ProcessedTemplate> ProcessTemplateAsync(NotificationTemplate template, Dictionary<string, object> variables)
        {
            try
            {
                Console.WriteLine($"[NotificationTemplateService] Processing template {template.TemplateId}");

                var processedTemplate = new ProcessedTemplate
                {
                    Title = ProcessTemplateString(template.TitleTemplate, variables),
                    Body = ProcessTemplateString(template.BodyTemplate, variables),
                    ActionText = ProcessTemplateString(template.ActionTextTemplate, variables),
                    ActionUrl = ProcessTemplateString(template.ActionUrlTemplate, variables)
                };

                Console.WriteLine($"[NotificationTemplateService] Template processed successfully");
                return processedTemplate;
            }
            catch (Exception ex)
            {
                Console.WriteLine($"[NotificationTemplateService] Error processing template: {ex.Message}");
                throw;
            }
        }

        public async Task<NotificationTemplate> GetTemplateAsync(string type, string subType, string language = "en-US")
        {
            try
            {
                var template = await _templateRepository.GetByTypeAndSubTypeAsync(type, subType, language);
                if (template == null)
                {
                    Console.WriteLine($"[NotificationTemplateService] Template not found: {type}:{subType}:{language}");
                    // Try to get default English template if specific language not found
                    if (language != "en-US")
                    {
                        template = await _templateRepository.GetByTypeAndSubTypeAsync(type, subType, "en-US");
                    }
                }

                return template;
            }
            catch (Exception ex)
            {
                Console.WriteLine($"[NotificationTemplateService] Error getting template: {ex.Message}");
                throw;
            }
        }

        public async Task InitializeDefaultTemplatesAsync()
        {
            try
            {
                Console.WriteLine("[NotificationTemplateService] Initializing default templates");
                await _templateRepository.InitializeDefaultTemplatesAsync();
                Console.WriteLine("[NotificationTemplateService] Default templates initialized successfully");
            }
            catch (Exception ex)
            {
                Console.WriteLine($"[NotificationTemplateService] Error initializing default templates: {ex.Message}");
                throw;
            }
        }

        public bool ValidateTemplate(NotificationTemplate template)
        {
            try
            {
                if (string.IsNullOrEmpty(template.Type) || string.IsNullOrEmpty(template.SubType))
                    return false;

                if (string.IsNullOrEmpty(template.TitleTemplate) || string.IsNullOrEmpty(template.BodyTemplate))
                    return false;

                // Validate that all variables in the template are declared
                var titleVariables = ExtractVariables(template.TitleTemplate);
                var bodyVariables = ExtractVariables(template.BodyTemplate);
                var actionTextVariables = ExtractVariables(template.ActionTextTemplate ?? "");
                var actionUrlVariables = ExtractVariables(template.ActionUrlTemplate ?? "");

                var allVariables = new HashSet<string>();
                allVariables.UnionWith(titleVariables);
                allVariables.UnionWith(bodyVariables);
                allVariables.UnionWith(actionTextVariables);
                allVariables.UnionWith(actionUrlVariables);

                var declaredVariables = new HashSet<string>(template.Variables ?? new List<string>());

                // Check if all used variables are declared
                foreach (var variable in allVariables)
                {
                    if (!declaredVariables.Contains(variable))
                    {
                        Console.WriteLine($"[NotificationTemplateService] Undeclared variable '{variable}' found in template {template.TemplateId}");
                        return false;
                    }
                }

                return true;
            }
            catch (Exception ex)
            {
                Console.WriteLine($"[NotificationTemplateService] Error validating template: {ex.Message}");
                return false;
            }
        }

        private string ProcessTemplateString(string template, Dictionary<string, object> variables)
        {
            if (string.IsNullOrEmpty(template))
                return string.Empty;

            var result = template;

            // Replace variables in the format {variableName}
            var regex = new Regex(@"\{(\w+)\}", RegexOptions.IgnoreCase);
            var matches = regex.Matches(template);

            foreach (Match match in matches)
            {
                var variableName = match.Groups[1].Value;
                if (variables.ContainsKey(variableName))
                {
                    var value = variables[variableName]?.ToString() ?? "";
                    result = result.Replace(match.Value, value);
                }
                else
                {
                    Console.WriteLine($"[NotificationTemplateService] Variable '{variableName}' not found in provided variables");
                    // Keep the placeholder if variable not found
                }
            }

            return result;
        }

        private HashSet<string> ExtractVariables(string template)
        {
            var variables = new HashSet<string>();
            if (string.IsNullOrEmpty(template))
                return variables;

            var regex = new Regex(@"\{(\w+)\}", RegexOptions.IgnoreCase);
            var matches = regex.Matches(template);

            foreach (Match match in matches)
            {
                variables.Add(match.Groups[1].Value);
            }

            return variables;
        }

        public Dictionary<string, object> CreateStudyReminderVariables(int pendingCount = 0, int overdueCount = 0, int reviewedCount = 0, int streakDays = 0, int completedCount = 0, int dailyGoal = 15, int remainingCount = 0)
        {
            return new Dictionary<string, object>
            {
                ["pendingCount"] = pendingCount,
                ["overdueCount"] = overdueCount,
                ["reviewedCount"] = reviewedCount,
                ["streakDays"] = streakDays,
                ["completedCount"] = completedCount,
                ["dailyGoal"] = dailyGoal,
                ["remainingCount"] = remainingCount
            };
        }

        public Dictionary<string, object> CreateAchievementVariables(int streakDays = 0, int reviewCount = 0, int noteCount = 0, string atomTitle = "", int goalCount = 0)
        {
            return new Dictionary<string, object>
            {
                ["streakDays"] = streakDays,
                ["reviewCount"] = reviewCount,
                ["noteCount"] = noteCount,
                ["atomTitle"] = atomTitle,
                ["goalCount"] = goalCount
            };
        }

        public Dictionary<string, object> CreateContentUpdateVariables(string noteTitle = "", int atomCount = 0, string noteId = "", int noteCount = 0, int connectionCount = 0)
        {
            return new Dictionary<string, object>
            {
                ["noteTitle"] = noteTitle,
                ["atomCount"] = atomCount,
                ["noteId"] = noteId,
                ["noteCount"] = noteCount,
                ["connectionCount"] = connectionCount
            };
        }

        public Dictionary<string, object> CreateProgressAlertVariables(double completionPercent = 0, int remainingItems = 0, int streakDays = 0, int reviewsCompleted = 0, double accuracy = 0, int newNotes = 0, string improvement = "")
        {
            return new Dictionary<string, object>
            {
                ["completionPercent"] = completionPercent,
                ["remainingItems"] = remainingItems,
                ["streakDays"] = streakDays,
                ["reviewsCompleted"] = reviewsCompleted,
                ["accuracy"] = accuracy,
                ["newNotes"] = newNotes,
                ["improvement"] = improvement
            };
        }

        public Dictionary<string, object> CreateSystemNotificationVariables(string date = "", string startTime = "", string endTime = "", int featureCount = 0, string location = "", string device = "")
        {
            return new Dictionary<string, object>
            {
                ["date"] = date,
                ["startTime"] = startTime,
                ["endTime"] = endTime,
                ["featureCount"] = featureCount,
                ["location"] = location,
                ["device"] = device
            };
        }
    }

    public class ProcessedTemplate
    {
        public string Title { get; set; } = string.Empty;
        public string Body { get; set; } = string.Empty;
        public string ActionText { get; set; } = string.Empty;
        public string ActionUrl { get; set; } = string.Empty;
    }
}

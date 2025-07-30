using System.Text.Json;

namespace Common.Helpers
{
    public static class JsonHelper
    {
        /// <summary>
        /// Standard JsonSerializerOptions used across all Lambda functions
        /// Automatically converts all property names to camelCase
        /// </summary>
        public static readonly JsonSerializerOptions StandardOptions = new JsonSerializerOptions
        {
            PropertyNameCaseInsensitive = true,
            WriteIndented = false,
            PropertyNamingPolicy = JsonNamingPolicy.CamelCase,
            DefaultIgnoreCondition = System.Text.Json.Serialization.JsonIgnoreCondition.Never, // Always include all fields, even null ones
            Converters = { new System.Text.Json.Serialization.JsonStringEnumConverter() }
        };

        /// <summary>
        /// JsonSerializerOptions for pretty-printed JSON (useful for logging)
        /// </summary>
        public static readonly JsonSerializerOptions PrettyOptions = new JsonSerializerOptions
        {
            PropertyNameCaseInsensitive = true,
            WriteIndented = true,
            PropertyNamingPolicy = JsonNamingPolicy.CamelCase,
            DefaultIgnoreCondition = System.Text.Json.Serialization.JsonIgnoreCondition.Never, // Always include all fields, even null ones
            Converters = { new System.Text.Json.Serialization.JsonStringEnumConverter() }
        };

        /// <summary>
        /// Deserialize JSON with standard options (camelCase support)
        /// </summary>
        public static T Deserialize<T>(string json) => JsonSerializer.Deserialize<T>(json, StandardOptions);

        /// <summary>
        /// Serialize object with standard options (camelCase output)
        /// </summary>
        public static string Serialize<T>(T obj) => JsonSerializer.Serialize(obj, StandardOptions);

        /// <summary>
        /// Serialize object with pretty formatting (for logging)
        /// </summary>
        public static string SerializePretty<T>(T obj) => JsonSerializer.Serialize(obj, PrettyOptions);

        /// <summary>
        /// Create a standardized API response with camelCase serialization
        /// </summary>
        public static string SerializeApiResponse<T>(bool success, T data, string? message = null, string? error = null)
        {
            var response = new
            {
                Success = success,
                Data = data,
                Message = message,
                Error = error,
                Timestamp = System.DateTime.UtcNow
            };
            return Serialize(response);
        }
    }
}
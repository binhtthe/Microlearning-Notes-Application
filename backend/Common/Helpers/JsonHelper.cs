using System.Text.Json;

namespace Common.Helpers
{
    public static class JsonHelper
    {
        /// <summary>
        /// Standard JsonSerializerOptions used across all Lambda functions
        /// </summary>
        public static readonly JsonSerializerOptions StandardOptions = new JsonSerializerOptions
        {
            PropertyNameCaseInsensitive = true,
            WriteIndented = false,
            PropertyNamingPolicy = JsonNamingPolicy.CamelCase
        };

        /// <summary>
        /// JsonSerializerOptions for pretty-printed JSON (useful for logging)
        /// </summary>
        public static readonly JsonSerializerOptions PrettyOptions = new JsonSerializerOptions
        {
            PropertyNameCaseInsensitive = true,
            WriteIndented = true,
            PropertyNamingPolicy = JsonNamingPolicy.CamelCase
        };

        /// <summary>
        /// Deserialize JSON with standard options
        /// </summary>
        public static T Deserialize<T>(string json) => JsonSerializer.Deserialize<T>(json, StandardOptions);

        /// <summary>
        /// Serialize object with standard options
        /// </summary>
        public static string Serialize<T>(T obj) => JsonSerializer.Serialize(obj, StandardOptions);

        /// <summary>
        /// Serialize object with pretty formatting (for logging)
        /// </summary>
        public static string SerializePretty<T>(T obj) => JsonSerializer.Serialize(obj, PrettyOptions);
    }
}
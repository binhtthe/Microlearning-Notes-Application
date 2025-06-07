using System.Text.Json.Serialization;

namespace Common.Requests
{
    public class CheckEmailRequest
    {
        [JsonPropertyName("email")]
        public string Email { get; set; } = string.Empty;
    }
}
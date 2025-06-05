using System.Text.Json.Serialization;

namespace Common.Requests
{
    public class ResetPasswordRequest
    {
        [JsonPropertyName("email")]
        public string Email { get; set; }
    }
}

using System.Text.Json.Serialization;

namespace Common.Requests
{
    public class ResetPasswordRequest
    {
        [JsonPropertyName("Email")]
        public string Email { get; set; }
    }
}

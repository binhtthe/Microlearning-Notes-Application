using System.Text.Json.Serialization;

namespace Common.Requests
{
    public class VerifyRequest
    {
        [JsonPropertyName("Email")]
        public string Email { get; set; }
        [JsonPropertyName("Code")]
        public string Code { get; set; }
    }

}

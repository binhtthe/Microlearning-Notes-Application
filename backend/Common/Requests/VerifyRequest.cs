using System.Text.Json.Serialization;

namespace Common.Requests
{
    public class VerifyRequest
    {
        [JsonPropertyName("email")]
        public string Email { get; set; }
        [JsonPropertyName("code")]
        public string Code { get; set; }
    }

}

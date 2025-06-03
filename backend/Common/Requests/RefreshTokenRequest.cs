using System.Text.Json.Serialization;

namespace Common.Requests
{
    public class RefreshTokenRequest
    {
        [JsonPropertyName("RefreshToken")]
        public string RefreshToken { get; set; }
    }
}

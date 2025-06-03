using System.Text.Json.Serialization;

namespace Common.Requests
{
    public class ConfirmResetPasswordRequest
    {
        [JsonPropertyName("email")]
        public string Email { get; set; }
        [JsonPropertyName("code")]
        public string Code { get; set; }
        [JsonPropertyName("newpassword")]
        public string NewPassword { get; set; }
    }
}

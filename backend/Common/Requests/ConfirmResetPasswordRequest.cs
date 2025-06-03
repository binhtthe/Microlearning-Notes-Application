using System.Text.Json.Serialization;

namespace Common.Requests
{
    public class ConfirmResetPasswordRequest
    {
        [JsonPropertyName("Email")]
        public string Email { get; set; }
        [JsonPropertyName("Code")]
        public string Code { get; set; }
        [JsonPropertyName("Newpassword")]
        public string NewPassword { get; set; }
    }
}

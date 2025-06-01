using System.Text.Json.Serialization;

namespace Common.Requests
{
    public class ChangePasswordRequest
    {
        [JsonPropertyName("oldpassword")]
        public string OldPassword { get; set; }
        [JsonPropertyName("newpassword")]
        public string NewPassword { get; set; }
    }
}

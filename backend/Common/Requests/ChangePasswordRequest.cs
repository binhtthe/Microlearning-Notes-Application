using System.Text.Json.Serialization;

namespace Common.Requests
{
    public class ChangePasswordRequest
    {
        [JsonPropertyName("Oldpassword")]
        public string OldPassword { get; set; }
        [JsonPropertyName("Newpassword")]
        public string NewPassword { get; set; }
    }
}

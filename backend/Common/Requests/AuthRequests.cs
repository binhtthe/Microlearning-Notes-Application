using System.Text.Json.Serialization;

namespace Common.Requests;

public class AuthRequests
{
    [JsonPropertyName("Email")]
    public string Email { get; set; }

    [JsonPropertyName("Password")]
    public string Password { get; set; }
}

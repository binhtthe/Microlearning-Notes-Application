using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Text.Json.Serialization;
using System.Threading.Tasks;

namespace Common.Requests
{
    public class RegisterRequest
    {
        [JsonPropertyName("Email")]
        public string Email { get; set; }
        
        [JsonPropertyName("Password")]
        public string Password { get; set; }

        [JsonPropertyName("FirstName")]
        public string FirstName { get; set; }

        [JsonPropertyName("LastName")]
        public string LastName { get; set; }
    }
}

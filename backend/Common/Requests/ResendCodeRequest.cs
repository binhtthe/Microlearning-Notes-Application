using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Text.Json.Serialization;
using System.Threading.Tasks;

namespace Common.Requests
{
    public class ResendCodeRequest
    {
        [JsonPropertyName("Email")]
        public string Email { get; set; }
    }

}

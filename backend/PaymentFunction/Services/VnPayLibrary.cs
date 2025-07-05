using System;
using System.Collections.Generic;
using System.Linq;
using System.Net;
using System.Security.Cryptography;
using System.Text;

namespace PaymentFunction.Services
{
    public class VnPayLibrary
    {
        private readonly Dictionary<string, string> _requestData = new(StringComparer.OrdinalIgnoreCase);
        private readonly Dictionary<string, string> _responseData = new(StringComparer.OrdinalIgnoreCase);

        public void AddRequestData(string key, string value)
        {
            if (!string.IsNullOrEmpty(key) && !string.IsNullOrEmpty(value))
                _requestData[key.Trim()] = value.Trim();
        }

        public void AddResponseData(string key, string value)
        {
            if (!string.IsNullOrEmpty(key) && !string.IsNullOrEmpty(value))
                _responseData[key.Trim()] = value.Trim();
        }

        public string GetResponseData(string key)
            => _responseData.TryGetValue(key, out var value) ? value : string.Empty;

        public IEnumerable<string> GetAllKeys()
            => _responseData.Keys;

        public string CreateRequestUrl(string baseUrl, string vnpHashSecret)
        {
            var sorted = _requestData.OrderBy(kv => kv.Key, StringComparer.OrdinalIgnoreCase);
            var query = string.Join("&", sorted.Select(kv =>
                $"{WebUtility.UrlEncode(kv.Key)}={WebUtility.UrlEncode(kv.Value)}"));

            var secureHash = HmacSHA512(vnpHashSecret, query);
            return $"{baseUrl}?{query}&vnp_SecureHash={secureHash}";
        }

        public bool ValidateSignature(string inputHash, string secretKey)
        {
            var sorted = _responseData
                .Where(kv => kv.Key != "vnp_SecureHash" && kv.Key != "vnp_SecureHashType")
                .OrderBy(kv => kv.Key, StringComparer.OrdinalIgnoreCase);

            var data = string.Join("&", sorted.Select(kv =>
                $"{WebUtility.UrlEncode(kv.Key)}={WebUtility.UrlEncode(kv.Value)}"));

            var calculatedHash = HmacSHA512(secretKey, data);
            return string.Equals(calculatedHash, inputHash, StringComparison.OrdinalIgnoreCase);
        }

        private static string HmacSHA512(string key, string input)
        {
            using var hmac = new HMACSHA512(Encoding.UTF8.GetBytes(key));
            var hash = hmac.ComputeHash(Encoding.UTF8.GetBytes(input));
            return BitConverter.ToString(hash).Replace("-", "").ToLowerInvariant();
        }
    }
}

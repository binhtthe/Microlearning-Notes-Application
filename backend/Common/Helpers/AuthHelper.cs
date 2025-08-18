using Amazon.Lambda.APIGatewayEvents;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Text.Json;
using System.Text;

namespace Common.Helpers
{
    public static class AuthHelper
    {
        public class AuthenticatedUser
        {
            public string UserId { get; set; } = "";
            public string Email { get; set; } = "";
            public string FirstName { get; set; } = "";
            public string LastName { get; set; } = "";
            public string Role { get; set; } = "";
            public string FullName => $"{FirstName} {LastName}".Trim();
        }

        /// <summary>
        /// Extract full user info (email, name, userId, role) from Authorization header
        /// </summary>
        public static AuthenticatedUser? GetFullUserInfoFromRequest(APIGatewayHttpApiV2ProxyRequest request)
        {
            if (request?.Headers == null)
                return null;

            var secret = Environment.GetEnvironmentVariable("JWT_SECRET");
            var userInfo = JwtHelper.GetUserInfoFromRequest(request.Headers, secret);
            if (userInfo == null)
                return null;

            return new AuthenticatedUser
            {
                UserId = userInfo.Value.UserId,
                Email = userInfo.Value.Email,
                FirstName = userInfo.Value.FirstName,
                LastName = userInfo.Value.LastName,
                Role = userInfo.Value.Role
            };
        }

        /// <summary>
        /// Extract user ID from API Gateway request (JWT claims or Authorization header)
        /// </summary>
        public static string GetUserIdFromRequest(APIGatewayHttpApiV2ProxyRequest request)
        {
            try
            {
                // Check if JWT claims are available in the request context
                if (request.RequestContext?.Authorizer?.Jwt?.Claims != null)
                {
                    var claims = request.RequestContext.Authorizer.Jwt.Claims;

                    // Try common claim names for user ID in order of preference
                    if (claims.TryGetValue("userid", out var userid) && !string.IsNullOrEmpty(userid))
                    {
                        return userid;
                    }
                    if (claims.TryGetValue("sub", out var sub) && !string.IsNullOrEmpty(sub))
                    {
                        return sub;
                    }
                    if (claims.TryGetValue("user_id", out var userId) && !string.IsNullOrEmpty(userId))
                    {
                        return userId;
                    }
                    if (claims.TryGetValue("username", out var username) && !string.IsNullOrEmpty(username))
                    {
                        return username;
                    }
                }

                // Check Authorization header for manual JWT parsing (case-insensitive)
                var authHeaderKey = request.Headers?.Keys.FirstOrDefault(k => k.Equals("Authorization", StringComparison.OrdinalIgnoreCase));
                if (!string.IsNullOrEmpty(authHeaderKey) && request.Headers.TryGetValue(authHeaderKey, out var authHeader))
                {
                    if (authHeader.StartsWith("Bearer "))
                    {
                        var token = authHeader.Substring(7);
                        var userId = TryDecodeJwtUserId(token);
                        if (!string.IsNullOrEmpty(userId))
                        {
                            return userId;
                        }
                    }
                }

                // For development/testing: return a fallback user ID only if no JWT was provided
                if (IsDevEnvironment() && (request.Headers == null || string.IsNullOrEmpty(authHeaderKey)))
                {
                    return "07ffc575-70f4-4eba-8ac9-8480f9d1bff6"; // Fixed typo: removed double dash
                }

                return null;
            }
            catch (Exception)
            {
                // For development/testing: return a fallback user ID on error only if no JWT was provided
                var authHeaderKeyInCatch = request.Headers?.Keys.FirstOrDefault(k => k.Equals("Authorization", StringComparison.OrdinalIgnoreCase));
                if (IsDevEnvironment() && (request.Headers == null || string.IsNullOrEmpty(authHeaderKeyInCatch)))
                {
                    return "07ffc575-70f4-4eba-8ac9-8480f9d1bff6"; // Fixed typo: removed double dash
                }
                return null;
            }
        }

        /// <summary>
        /// Try to decode JWT token and extract user ID
        /// </summary>
        private static string TryDecodeJwtUserId(string token)
        {
            try
            {
                // Split JWT token into parts
                var parts = token.Split('.');
                if (parts.Length != 3)
                {
                    return null;
                }

                // Decode the payload (second part)
                var payload = parts[1];
                
                // Add padding if needed for base64 decoding
                switch (payload.Length % 4)
                {
                    case 2: payload += "=="; break;
                    case 3: payload += "="; break;
                }

                var payloadBytes = Convert.FromBase64String(payload);
                var payloadJson = Encoding.UTF8.GetString(payloadBytes);
                
                using var document = JsonDocument.Parse(payloadJson);
                var root = document.RootElement;

                // Try different possible fields for user ID
                if (root.TryGetProperty("userid", out var userid) && userid.ValueKind == JsonValueKind.String)
                {
                    return userid.GetString();
                }
                if (root.TryGetProperty("sub", out var sub) && sub.ValueKind == JsonValueKind.String)
                {
                    return sub.GetString();
                }
                if (root.TryGetProperty("user_id", out var userId) && userId.ValueKind == JsonValueKind.String)
                {
                    return userId.GetString();
                }

                return null;
            }
            catch
            {
                return null;
            }
        }

        /// <summary>
        /// Check if running in development environment
        /// </summary>
        private static bool IsDevEnvironment()
        {
            var environment = Environment.GetEnvironmentVariable("ASPNETCORE_ENVIRONMENT")
                           ?? Environment.GetEnvironmentVariable("ENVIRONMENT")
                           ?? "Development";

            return environment.Equals("Development", StringComparison.OrdinalIgnoreCase) ||
                   environment.Equals("Local", StringComparison.OrdinalIgnoreCase) ||
                   environment.Equals("Test", StringComparison.OrdinalIgnoreCase) ||
                   environment.Equals("Testing", StringComparison.OrdinalIgnoreCase) ||
                   string.IsNullOrEmpty(Environment.GetEnvironmentVariable("ASPNETCORE_ENVIRONMENT"));
        }

        /// <summary>
        /// Get value from dictionary with fallback
        /// </summary>
        public static string GetValueOrDefault(IDictionary<string, string> dictionary, string key, string defaultValue = "")
        {
            if (dictionary == null || string.IsNullOrEmpty(key))
            {
                return defaultValue;
            }

            return dictionary.TryGetValue(key, out var value) ? value : defaultValue;
        }
    }
}

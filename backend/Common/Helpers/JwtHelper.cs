using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Text;
using Microsoft.IdentityModel.Tokens;

namespace Common.Helpers;

public static class JwtHelper
{
    //public static string GenerateToken(string userId, string email, string secret, int expiryMinutes = 60)
    //{
    //    var tokenHandler = new JwtSecurityTokenHandler();
    //    var key = Encoding.ASCII.GetBytes(secret);

    //    var tokenDescriptor = new SecurityTokenDescriptor
    //    {
    //        Subject = new ClaimsIdentity(new[]
    //        {
    //            new Claim("sub", userId),
    //            new Claim("email", email)
    //        }),
    //        Expires = DateTime.UtcNow.AddMinutes(expiryMinutes),
    //        SigningCredentials = new SigningCredentials(
    //            new SymmetricSecurityKey(key),
    //            SecurityAlgorithms.HmacSha256Signature
    //        )
    //    };

    //    var token = tokenHandler.CreateToken(tokenDescriptor);
    //    return tokenHandler.WriteToken(token);
    //}

    public static string GenerateToken(string userId, string email, string firstName, string lastName, string role, string secret, int expiryMinutes = 60)
    {
        var tokenHandler = new JwtSecurityTokenHandler();
        var key = Encoding.ASCII.GetBytes(secret);

        var tokenDescriptor = new SecurityTokenDescriptor
        {
            Subject = new ClaimsIdentity(new[]
            {
           new Claim("sub", userId ?? ""),
           new Claim(ClaimTypes.NameIdentifier, userId ?? ""),
           new Claim("userId", userId ?? ""), // Added for easier extraction
            new Claim("Email", email ?? ""),
            new Claim("email", email ?? ""),
            new Claim("FirstName", firstName ?? ""),
            new Claim("LastName", lastName ?? ""),
            new Claim("Role", role ?? "Basic"),
            new Claim("role", role ?? "Basic"),
        }),
            Expires = DateTime.UtcNow.AddMinutes(expiryMinutes),
            SigningCredentials = new SigningCredentials(
                new SymmetricSecurityKey(key),
                SecurityAlgorithms.HmacSha256Signature
            )
        };

        var token = tokenHandler.CreateToken(tokenDescriptor);
        return tokenHandler.WriteToken(token);
    }

    public static string GenerateRefreshToken()
    {
        return Convert.ToBase64String(Guid.NewGuid().ToByteArray());
    }

    public static ClaimsPrincipal? ValidateToken(string token, string secret, bool validateLifetime = true)
    {
        var tokenHandler = new JwtSecurityTokenHandler();
        var key = Encoding.UTF8.GetBytes(secret);

        var parameters = new TokenValidationParameters
        {
            ValidateIssuer = false,
            ValidateAudience = false,
            ValidateIssuerSigningKey = true,
            IssuerSigningKey = new SymmetricSecurityKey(key),
            ValidateLifetime = validateLifetime
        };

        try
        {
            return tokenHandler.ValidateToken(token, parameters, out _);
        }
        catch
        {
            return null;
        }
    }
    public static string GetEmailFromToken(string token, string secret)
    {
        var tokenHandler = new JwtSecurityTokenHandler();
        var validationParameters = new TokenValidationParameters
        {
            ValidateIssuer = false,
            ValidateAudience = false,
            IssuerSigningKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(secret)),
            ValidateLifetime = false // already authenticated, just extract info
        };

        var principal = tokenHandler.ValidateToken(token, validationParameters, out _);
        return principal?.Claims?.FirstOrDefault(c =>
    c.Type == "Email" || c.Type == ClaimTypes.Email
)?.Value;

    }

}

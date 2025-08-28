using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Text;
using Microsoft.IdentityModel.Tokens;

namespace Common.Helpers;

public static class JwtHelper
{
    //public static string GenerateToken(string userId, string email, string secret, int expiryMinutes = 10080)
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

    public static string GenerateToken(string userId, string email, string firstName, string lastName, string role, string secret, int expiryMinutes = 10080)
    {
        var tokenHandler = new JwtSecurityTokenHandler();
        var key = Encoding.UTF8.GetBytes(secret);

        var tokenDescriptor = new SecurityTokenDescriptor
        {
            Subject = new ClaimsIdentity(new[]
            {
            new Claim("sub", userId ?? ""),
            new Claim("userid", userId ?? ""),
            new Claim("email", email ?? ""),
            new Claim("firstname", firstName ?? ""),
            new Claim("lastname", lastName ?? ""),
            new Claim("role", role ?? "basic"),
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

    public static (string Email, string FirstName, string LastName, string UserId, string Role)? GetUserInfoFromRequest(IDictionary<string, string> headers, string secret)
    {
        var authHeader = headers.FirstOrDefault(h => h.Key.Equals("Authorization", StringComparison.OrdinalIgnoreCase)).Value;
        if (string.IsNullOrWhiteSpace(authHeader))
            return null;

        var token = authHeader.Replace("Bearer ", "");
        var claims = ValidateToken(token, secret);
        if (claims == null) return null;

        Console.WriteLine("===== [JWT CLAIMS] =====");
        foreach (var claim in claims.Claims)
        {
            Console.WriteLine($"[CLAIM] {claim.Type} = {claim.Value}");
        }
        Console.WriteLine("========================");

        var email =
    claims.FindFirst("email")?.Value ??
    claims.FindFirst(ClaimTypes.Email)?.Value ??
    claims.FindFirst("http://schemas.xmlsoap.org/ws/2005/05/identity/claims/emailaddress")?.Value ??
    "";
        var firstName = claims.FindFirst("firstname")?.Value ?? "";
        var lastName = claims.FindFirst("lastname")?.Value ?? "";
        var userId = claims.FindFirst("userid")?.Value ?? "";
        var role = claims.FindFirst("role")?.Value ?? "";
        return (email, firstName, lastName, userId, role);
    }
}

using System.Text.Json;

using Microsoft.IdentityModel.JsonWebTokens;
using Microsoft.IdentityModel.Tokens;

using Yala.Api.Tests.Support;
using Yala.Application.Auth;
using Yala.Infrastructure.Auth;

namespace Yala.Api.Tests;

public sealed class JwtAccessTokenIssuerTests
{
    [Fact]
    public async Task Issue_User_SignsAnHs256TokenThatExpiresIn15Minutes()
    {
        DateTimeOffset now = new(2026, 11, 23, 12, 0, 0, TimeSpan.Zero);
        FixedClock clock = new(now);
        JwtAccessTokenIssuer issuer = new(new JwtOptions(YalaApiFactory.TestSigningKey, false), clock);
        Guid userId = Guid.CreateVersion7();

        string token = issuer.Issue(userId, "ada@example.com", now.Add(AuthPolicies.AccessTokenLifetime));

        string[] parts = token.Split('.');
        parts.Should().HaveCount(3);
        JsonElement header = Parse(parts[0]);
        header.GetProperty("alg").GetString().Should().Be("HS256");
        JsonElement payload = Parse(parts[1]);
        payload.GetProperty("sub").GetString().Should().Be(userId.ToString("D"));
        payload.GetProperty("email").GetString().Should().Be("ada@example.com");
        long issuedAt = payload.GetProperty("iat").GetInt64();
        long expires = payload.GetProperty("exp").GetInt64();
        (expires - issuedAt).Should().Be((long)AuthPolicies.AccessTokenLifetime.TotalSeconds);

        JsonWebTokenHandler handler = new();
        TokenValidationResult valid = await handler.ValidateTokenAsync(token, Parameters(YalaApiFactory.TestSigningKey));
        valid.IsValid.Should().BeTrue();
        TokenValidationResult wrongKey = await handler.ValidateTokenAsync(token, Parameters(new string('k', 32)));
        wrongKey.IsValid.Should().BeFalse();
    }

    private static TokenValidationParameters Parameters(string key)
    {
        return new TokenValidationParameters
        {
            ValidateIssuer = false,
            ValidateAudience = false,
            ValidateLifetime = false,
            ValidateIssuerSigningKey = true,
            IssuerSigningKey = new SymmetricSecurityKey(System.Text.Encoding.UTF8.GetBytes(key)),
            ValidAlgorithms = ["HS256"],
        };
    }

    private static JsonElement Parse(string segment)
    {
        string padded = segment.Replace('-', '+').Replace('_', '/');
        padded = padded.PadRight(padded.Length + ((4 - (padded.Length % 4)) % 4), '=');
        byte[] json = Convert.FromBase64String(padded);
        using JsonDocument document = JsonDocument.Parse(json);
        return document.RootElement.Clone();
    }

    private sealed class FixedClock : TimeProvider
    {
        private readonly DateTimeOffset _utcNow;

        public FixedClock(DateTimeOffset utcNow)
        {
            _utcNow = utcNow;
        }

        public override DateTimeOffset GetUtcNow()
        {
            return _utcNow;
        }
    }
}

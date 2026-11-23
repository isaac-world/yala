using System.Net;

using Yala.Api.Tests.Support;

namespace Yala.Api.Tests;

public sealed class AuthRateLimitTests
{
    [Fact]
    public async Task Register_OverTheLimit_Returns429()
    {
        await using AuthTest api = new(new YalaApiFactoryOptions { RatePermitLimit = 1 });
        using HttpResponseMessage first = await AuthTest.PostAsync(
            api.Client,
            "/api/v1/auth/register",
            new { email = "ada@example.com", password = "correct-horse" });
        using HttpResponseMessage second = await AuthTest.PostAsync(
            api.Client,
            "/api/v1/auth/register",
            new { email = "bea@example.com", password = "correct-horse" });

        first.StatusCode.Should().Be(HttpStatusCode.Created);
        second.StatusCode.Should().Be(HttpStatusCode.TooManyRequests);
        (await AuthTest.ReadAsync(second)).GetProperty("error").GetString().Should().Be("rate_limited");
    }

    [Fact]
    public async Task Login_OverTheLimit_Returns429()
    {
        await using AuthTest api = new(new YalaApiFactoryOptions { RatePermitLimit = 1 });
        using HttpResponseMessage first = await AuthTest.PostAsync(
            api.Client,
            "/api/v1/auth/login",
            new { email = "ada@example.com", password = "correct-horse" });
        using HttpResponseMessage second = await AuthTest.PostAsync(
            api.Client,
            "/api/v1/auth/login",
            new { email = "ada@example.com", password = "correct-horse" });

        first.StatusCode.Should().Be(HttpStatusCode.Unauthorized);
        second.StatusCode.Should().Be(HttpStatusCode.TooManyRequests);
    }

    [Fact]
    public async Task ForgotPassword_OverTheLimit_Returns429()
    {
        await using AuthTest api = new(new YalaApiFactoryOptions { RatePermitLimit = 1 });
        using HttpResponseMessage first = await AuthTest.PostAsync(
            api.Client,
            "/api/v1/auth/password/forgot",
            new { email = "ada@example.com" });
        using HttpResponseMessage second = await AuthTest.PostAsync(
            api.Client,
            "/api/v1/auth/password/forgot",
            new { email = "bea@example.com" });

        first.StatusCode.Should().Be(HttpStatusCode.NoContent);
        second.StatusCode.Should().Be(HttpStatusCode.TooManyRequests);
    }
}

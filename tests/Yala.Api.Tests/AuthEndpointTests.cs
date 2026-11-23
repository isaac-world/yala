using System.Net;
using System.Text.Json;

using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

using Yala.Api.Tests.Support;
using Yala.Application.Auth;
using Yala.Domain.Sessions;
using Yala.Domain.Tracks;
using Yala.Infrastructure.Persistence;

namespace Yala.Api.Tests;

public sealed class AuthEndpointTests
{
    [Fact]
    public async Task Status_Anonymous_SaysRegistrationIsOpen()
    {
        await using AuthTest api = new();

        using HttpResponseMessage response = await api.Client.GetAsync("/api/v1/auth/status");

        response.StatusCode.Should().Be(HttpStatusCode.OK);
        JsonElement body = await AuthTest.ReadAsync(response);
        body.GetProperty("authenticated").GetBoolean().Should().BeFalse();
        body.GetProperty("email").ValueKind.Should().Be(JsonValueKind.Null);
        body.GetProperty("registrationOpen").GetBoolean().Should().BeTrue();
    }

    [Fact]
    public async Task Status_SignedIn_ReturnsTheAccountEmail()
    {
        await using AuthTest api = new();
        JsonElement tokens = await RegisterAsync(api, "Ada@Example.com", "correct-horse");
        AuthTest.UseBearer(api.Client, tokens.GetProperty("accessToken").GetString()!);

        using HttpResponseMessage response = await api.Client.GetAsync("/api/v1/auth/status");

        response.StatusCode.Should().Be(HttpStatusCode.OK);
        JsonElement body = await AuthTest.ReadAsync(response);
        body.GetProperty("authenticated").GetBoolean().Should().BeTrue();
        body.GetProperty("email").GetString().Should().Be("ada@example.com");
    }

    [Fact]
    public async Task Register_NewEmail_SignsInAndCreatesTheDefaultTrack()
    {
        await using AuthTest api = new();

        using HttpResponseMessage response = await AuthTest.PostAsync(
            api.Client,
            "/api/v1/auth/register",
            new { email = " Ada@Example.com ", password = "correct-horse" });

        response.StatusCode.Should().Be(HttpStatusCode.Created);
        JsonElement body = await AuthTest.ReadAsync(response);
        string access = body.GetProperty("accessToken").GetString()!;
        string refresh = body.GetProperty("refreshToken").GetString()!;
        access.Should().NotBeNullOrWhiteSpace();
        refresh.Should().NotBeNullOrWhiteSpace();
        body.GetProperty("expiresIn").GetInt32().Should().Be(AuthPolicies.AccessTokenExpiresInSeconds);
        await AssertStoredHashAsync(api, refresh);
        await using AsyncServiceScope scope = api.Factory.Services.CreateAsyncScope();
        YalaDbContext database = scope.ServiceProvider.GetRequiredService<YalaDbContext>();
        Track track = await database.Tracks.SingleAsync();
        track.Name.Should().Be(Track.DefaultName);
        track.IsDefault.Should().BeTrue();
        track.Position.Should().Be(Track.DefaultPosition);
        Guid userId = await database.Users.Select(user => user.Id).SingleAsync();
        track.UserId.Should().Be(userId);
    }

    [Fact]
    public async Task Register_DuplicateEmail_Returns409()
    {
        await using AuthTest api = new();
        await RegisterAsync(api, "ada@example.com", "correct-horse");

        using HttpResponseMessage response = await AuthTest.PostAsync(
            api.Client,
            "/api/v1/auth/register",
            new { email = "Ada@Example.com", password = "another-password" });

        response.StatusCode.Should().Be(HttpStatusCode.Conflict);
        JsonElement body = await AuthTest.ReadAsync(response);
        body.GetProperty("error").GetString().Should().Be("email_taken");
    }

    [Fact]
    public async Task Register_ShortPassword_Returns400()
    {
        await using AuthTest api = new();

        using HttpResponseMessage response = await AuthTest.PostAsync(
            api.Client,
            "/api/v1/auth/register",
            new { email = "ada@example.com", password = "short" });

        response.StatusCode.Should().Be(HttpStatusCode.BadRequest);
    }

    [Fact]
    public async Task Register_ClosedWithAnExistingUser_Returns403()
    {
        await using AuthTest api = new(new YalaApiFactoryOptions { AllowRegistration = false });
        using HttpResponseMessage first = await AuthTest.PostAsync(
            api.Client,
            "/api/v1/auth/register",
            new { email = "ada@example.com", password = "correct-horse" });
        first.StatusCode.Should().Be(HttpStatusCode.Created);

        using HttpResponseMessage second = await AuthTest.PostAsync(
            api.Client,
            "/api/v1/auth/register",
            new { email = "bea@example.com", password = "correct-horse" });

        second.StatusCode.Should().Be(HttpStatusCode.Forbidden);
        (await AuthTest.ReadAsync(second)).GetProperty("error").GetString().Should().Be("registration_closed");
        using HttpResponseMessage status = await api.Client.GetAsync("/api/v1/auth/status");
        (await AuthTest.ReadAsync(status)).GetProperty("registrationOpen").GetBoolean().Should().BeFalse();
    }

    [Fact]
    public async Task Login_WrongEmailAndWrongPassword_ReturnTheSame401()
    {
        await using AuthTest api = new();
        await RegisterAsync(api, "ada@example.com", "correct-horse");

        using HttpResponseMessage wrongPassword = await AuthTest.PostAsync(
            api.Client,
            "/api/v1/auth/login",
            new { email = "ada@example.com", password = "wrong-password" });
        using HttpResponseMessage wrongEmail = await AuthTest.PostAsync(
            api.Client,
            "/api/v1/auth/login",
            new { email = "missing@example.com", password = "correct-horse" });

        wrongPassword.StatusCode.Should().Be(HttpStatusCode.Unauthorized);
        wrongEmail.StatusCode.Should().Be(HttpStatusCode.Unauthorized);
        string passwordBody = await wrongPassword.Content.ReadAsStringAsync();
        string emailBody = await wrongEmail.Content.ReadAsStringAsync();
        passwordBody.Should().Be(emailBody);
        passwordBody.Should().Contain("invalid_credentials");
    }

    [Fact]
    public async Task Login_CorrectPassword_ReturnsTokens()
    {
        await using AuthTest api = new();
        await RegisterAsync(api, "ada@example.com", "correct-horse");

        using HttpResponseMessage response = await AuthTest.PostAsync(
            api.Client,
            "/api/v1/auth/login",
            new { email = "ada@example.com", password = "correct-horse" });

        response.StatusCode.Should().Be(HttpStatusCode.OK);
        JsonElement body = await AuthTest.ReadAsync(response);
        body.GetProperty("accessToken").GetString().Should().NotBeNullOrWhiteSpace();
        body.GetProperty("refreshToken").GetString().Should().NotBeNullOrWhiteSpace();
    }

    [Fact]
    public async Task Refresh_RotatedToken_RevokesEverySession()
    {
        await using AuthTest api = new();
        JsonElement first = await RegisterAsync(api, "ada@example.com", "correct-horse");
        JsonElement second = await LoginAsync(api, "ada@example.com", "correct-horse");
        string original = first.GetProperty("refreshToken").GetString()!;

        using HttpResponseMessage rotated = await AuthTest.PostAsync(
            api.Client,
            "/api/v1/auth/refresh",
            new { refreshToken = original });
        rotated.StatusCode.Should().Be(HttpStatusCode.OK);
        string replacement = (await AuthTest.ReadAsync(rotated)).GetProperty("refreshToken").GetString()!;

        using HttpResponseMessage reuse = await AuthTest.PostAsync(
            api.Client,
            "/api/v1/auth/refresh",
            new { refreshToken = original });
        reuse.StatusCode.Should().Be(HttpStatusCode.Unauthorized);

        using HttpResponseMessage other = await AuthTest.PostAsync(
            api.Client,
            "/api/v1/auth/refresh",
            new { refreshToken = second.GetProperty("refreshToken").GetString() });
        using HttpResponseMessage current = await AuthTest.PostAsync(
            api.Client,
            "/api/v1/auth/refresh",
            new { refreshToken = replacement });
        other.StatusCode.Should().Be(HttpStatusCode.Unauthorized);
        current.StatusCode.Should().Be(HttpStatusCode.Unauthorized);
    }

    [Fact]
    public async Task Refresh_UnknownToken_Returns401()
    {
        await using AuthTest api = new();

        using HttpResponseMessage response = await AuthTest.PostAsync(
            api.Client,
            "/api/v1/auth/refresh",
            new { refreshToken = "not-a-token" });

        response.StatusCode.Should().Be(HttpStatusCode.Unauthorized);
        (await AuthTest.ReadAsync(response)).GetProperty("error").GetString().Should().Be("invalid_refresh_token");
    }

    [Fact]
    public async Task Logout_CurrentToken_RejectsALaterRefresh()
    {
        await using AuthTest api = new();
        string refresh = (await RegisterAsync(api, "ada@example.com", "correct-horse")).GetProperty("refreshToken").GetString()!;

        using HttpResponseMessage logout = await AuthTest.PostAsync(
            api.Client,
            "/api/v1/auth/logout",
            new { refreshToken = refresh });
        using HttpResponseMessage refreshResponse = await AuthTest.PostAsync(
            api.Client,
            "/api/v1/auth/refresh",
            new { refreshToken = refresh });

        logout.StatusCode.Should().Be(HttpStatusCode.NoContent);
        refreshResponse.StatusCode.Should().Be(HttpStatusCode.Unauthorized);
    }

    [Fact]
    public async Task Logout_MissingToken_Returns400()
    {
        await using AuthTest api = new();

        using HttpResponseMessage response = await AuthTest.PostAsync(
            api.Client,
            "/api/v1/auth/logout",
            new { refreshToken = "" });

        response.StatusCode.Should().Be(HttpStatusCode.BadRequest);
    }

    [Fact]
    public async Task ChangePassword_CurrentSession_SignsOutTheOtherSession()
    {
        await using AuthTest api = new();
        JsonElement first = await RegisterAsync(api, "ada@example.com", "correct-horse");
        JsonElement second = await LoginAsync(api, "ada@example.com", "correct-horse");
        AuthTest.UseBearer(api.Client, first.GetProperty("accessToken").GetString()!);

        using HttpResponseMessage changed = await AuthTest.PostAsync(
            api.Client,
            "/api/v1/auth/password",
            new { currentPassword = "correct-horse", newPassword = "new-password-1" });

        changed.StatusCode.Should().Be(HttpStatusCode.OK);
        string newRefresh = (await AuthTest.ReadAsync(changed)).GetProperty("refreshToken").GetString()!;
        using HttpResponseMessage other = await AuthTest.PostAsync(
            api.Client,
            "/api/v1/auth/refresh",
            new { refreshToken = second.GetProperty("refreshToken").GetString() });
        other.StatusCode.Should().Be(HttpStatusCode.Unauthorized);
        api.Client.DefaultRequestHeaders.Authorization = null;
        using HttpResponseMessage oldPassword = await AuthTest.PostAsync(
            api.Client,
            "/api/v1/auth/login",
            new { email = "ada@example.com", password = "correct-horse" });
        using HttpResponseMessage newPassword = await AuthTest.PostAsync(
            api.Client,
            "/api/v1/auth/login",
            new { email = "ada@example.com", password = "new-password-1" });
        oldPassword.StatusCode.Should().Be(HttpStatusCode.Unauthorized);
        newPassword.StatusCode.Should().Be(HttpStatusCode.OK);
        using HttpResponseMessage stillCurrent = await AuthTest.PostAsync(
            api.Client,
            "/api/v1/auth/refresh",
            new { refreshToken = newRefresh });
        stillCurrent.StatusCode.Should().Be(HttpStatusCode.OK);
    }

    [Fact]
    public async Task ChangePassword_WrongCurrentPassword_Returns403()
    {
        await using AuthTest api = new();
        JsonElement tokens = await RegisterAsync(api, "ada@example.com", "correct-horse");
        AuthTest.UseBearer(api.Client, tokens.GetProperty("accessToken").GetString()!);

        using HttpResponseMessage response = await AuthTest.PostAsync(
            api.Client,
            "/api/v1/auth/password",
            new { currentPassword = "wrong-password", newPassword = "new-password-1" });

        response.StatusCode.Should().Be(HttpStatusCode.Forbidden);
        (await AuthTest.ReadAsync(response)).GetProperty("error").GetString().Should().Be("wrong_password");
    }

    [Fact]
    public async Task ChangePassword_SamePassword_Returns422()
    {
        await using AuthTest api = new();
        JsonElement tokens = await RegisterAsync(api, "ada@example.com", "correct-horse");
        AuthTest.UseBearer(api.Client, tokens.GetProperty("accessToken").GetString()!);

        using HttpResponseMessage response = await AuthTest.PostAsync(
            api.Client,
            "/api/v1/auth/password",
            new { currentPassword = "correct-horse", newPassword = "correct-horse" });

        response.StatusCode.Should().Be(HttpStatusCode.UnprocessableEntity);
        (await AuthTest.ReadAsync(response)).GetProperty("error").GetString().Should().Be("password_unchanged");
    }

    [Fact]
    public async Task ChangePassword_WithoutAToken_Returns401()
    {
        await using AuthTest api = new();

        using HttpResponseMessage response = await AuthTest.PostAsync(
            api.Client,
            "/api/v1/auth/password",
            new { currentPassword = "correct-horse", newPassword = "new-password-1" });

        response.StatusCode.Should().Be(HttpStatusCode.Unauthorized);
    }

    [Fact]
    public async Task ForgotPassword_RegisteredAndUnknown_HaveTheSameResponseAndOneEmail()
    {
        await using AuthTest api = new();
        string refresh = (await RegisterAsync(api, "ada@example.com", "correct-horse")).GetProperty("refreshToken").GetString()!;

        using HttpResponseMessage known = await AuthTest.PostAsync(
            api.Client,
            "/api/v1/auth/password/forgot",
            new { email = "Ada@Example.com" });
        using HttpResponseMessage unknown = await AuthTest.PostAsync(
            api.Client,
            "/api/v1/auth/password/forgot",
            new { email = "missing@example.com" });

        known.StatusCode.Should().Be(HttpStatusCode.NoContent);
        unknown.StatusCode.Should().Be(HttpStatusCode.NoContent);
        EmailMessage message = api.Factory.Email.Messages.Should().ContainSingle().Subject;
        message.To.Should().Be("ada@example.com");
        message.Text.Should().Contain("http://localhost:5080/reset-password?token=");
        string token = ReadToken(message.Text);
        await using AsyncServiceScope scope = api.Factory.Services.CreateAsyncScope();
        YalaDbContext database = scope.ServiceProvider.GetRequiredService<YalaDbContext>();
        List<string> hashes = await database.PasswordResetTokens.Select(item => item.TokenHash).ToListAsync();
        hashes.Should().Contain(TokenSecret.Hash(token));
        hashes.Should().NotContain(token);

        using HttpResponseMessage reset = await AuthTest.PostAsync(
            api.Client,
            "/api/v1/auth/password/reset",
            new { token, newPassword = "new-password-1" });
        reset.StatusCode.Should().Be(HttpStatusCode.NoContent);
        using HttpResponseMessage again = await AuthTest.PostAsync(
            api.Client,
            "/api/v1/auth/password/reset",
            new { token, newPassword = "another-password" });
        again.StatusCode.Should().Be(HttpStatusCode.UnprocessableEntity);
        using HttpResponseMessage oldRefresh = await AuthTest.PostAsync(
            api.Client,
            "/api/v1/auth/refresh",
            new { refreshToken = refresh });
        oldRefresh.StatusCode.Should().Be(HttpStatusCode.Unauthorized);
        using HttpResponseMessage login = await AuthTest.PostAsync(
            api.Client,
            "/api/v1/auth/login",
            new { email = "ada@example.com", password = "new-password-1" });
        login.StatusCode.Should().Be(HttpStatusCode.OK);
    }

    [Fact]
    public async Task ResetPassword_UnknownToken_Returns422()
    {
        await using AuthTest api = new();

        using HttpResponseMessage response = await AuthTest.PostAsync(
            api.Client,
            "/api/v1/auth/password/reset",
            new { token = "missing-token", newPassword = "new-password-1" });

        response.StatusCode.Should().Be(HttpStatusCode.UnprocessableEntity);
        (await AuthTest.ReadAsync(response)).GetProperty("error").GetString().Should().Be("invalid_reset_token");
    }

    [Fact]
    public async Task ForgotPassword_EmptyEmail_Returns400()
    {
        await using AuthTest api = new();

        using HttpResponseMessage response = await AuthTest.PostAsync(
            api.Client,
            "/api/v1/auth/password/forgot",
            new { email = "" });

        response.StatusCode.Should().Be(HttpStatusCode.BadRequest);
    }

    [Fact]
    public async Task ForgotPassword_SmtpMissingOutsideDevelopment_Returns503()
    {
        await using AuthTest api = new(new YalaApiFactoryOptions { UseCapturingEmail = false });
        await RegisterAsync(api, "ada@example.com", "correct-horse");

        using HttpResponseMessage response = await AuthTest.PostAsync(
            api.Client,
            "/api/v1/auth/password/forgot",
            new { email = "ada@example.com" });

        response.StatusCode.Should().Be(HttpStatusCode.ServiceUnavailable);
        (await AuthTest.ReadAsync(response)).GetProperty("error").GetString().Should().Be("email_not_configured");
    }

    [Fact]
    public async Task OpenApi_SignedIn_ListsTheAuthPaths()
    {
        await using AuthTest api = new();
        using HttpResponseMessage anonymous = await api.Client.GetAsync("/openapi/v1.json");
        anonymous.StatusCode.Should().Be(HttpStatusCode.Unauthorized);

        JsonElement tokens = await RegisterAsync(api, "ada@example.com", "correct-horse");
        AuthTest.UseBearer(api.Client, tokens.GetProperty("accessToken").GetString()!);
        using HttpResponseMessage response = await api.Client.GetAsync("/openapi/v1.json");

        response.StatusCode.Should().Be(HttpStatusCode.OK);
        string document = await response.Content.ReadAsStringAsync();
        document.Should().Contain("/api/v1/auth/status");
        document.Should().Contain("/api/v1/auth/register");
        document.Should().Contain("/api/v1/auth/login");
        document.Should().Contain("/api/v1/auth/refresh");
        document.Should().Contain("/api/v1/auth/logout");
        document.Should().Contain("/api/v1/auth/password/forgot");
        document.Should().Contain("/api/v1/auth/password/reset");
        document.Should().Contain("/api/v1/auth/password");
    }

    [Fact]
    public async Task DeleteUser_CascadesTracksAndTokens()
    {
        await using AuthTest api = new();
        string refresh = (await RegisterAsync(api, "ada@example.com", "correct-horse")).GetProperty("refreshToken").GetString()!;
        await AuthTest.PostAsync(api.Client, "/api/v1/auth/password/forgot", new { email = "ada@example.com" });

        await using AsyncServiceScope scope = api.Factory.Services.CreateAsyncScope();
        YalaDbContext database = scope.ServiceProvider.GetRequiredService<YalaDbContext>();
        database.Users.Remove(await database.Users.SingleAsync());
        await database.SaveChangesAsync();

        (await database.Users.CountAsync()).Should().Be(0);
        (await database.Tracks.CountAsync()).Should().Be(0);
        (await database.RefreshTokens.CountAsync()).Should().Be(0);
        (await database.PasswordResetTokens.CountAsync()).Should().Be(0);
        refresh.Should().NotBeNullOrWhiteSpace();
    }

    [Fact]
    public async Task Tracks_SecondDefaultForOneUser_IsRejected()
    {
        await using AuthTest api = new();
        await RegisterAsync(api, "ada@example.com", "correct-horse");
        await using AsyncServiceScope scope = api.Factory.Services.CreateAsyncScope();
        YalaDbContext database = scope.ServiceProvider.GetRequiredService<YalaDbContext>();
        Guid userId = await database.Users.Select(user => user.Id).SingleAsync();
        database.Tracks.Add(Track.CreateDefault(userId));

        Func<Task> act = async () => await database.SaveChangesAsync();

        await act.Should().ThrowAsync<DbUpdateException>();
    }

    private static async Task<JsonElement> RegisterAsync(AuthTest api, string email, string password)
    {
        using HttpResponseMessage response = await AuthTest.PostAsync(
            api.Client,
            "/api/v1/auth/register",
            new { email, password });
        response.StatusCode.Should().Be(HttpStatusCode.Created);
        return await AuthTest.ReadAsync(response);
    }

    private static async Task<JsonElement> LoginAsync(AuthTest api, string email, string password)
    {
        using HttpResponseMessage response = await AuthTest.PostAsync(
            api.Client,
            "/api/v1/auth/login",
            new { email, password });
        response.StatusCode.Should().Be(HttpStatusCode.OK);
        return await AuthTest.ReadAsync(response);
    }

    private static async Task AssertStoredHashAsync(AuthTest api, string refreshToken)
    {
        await using AsyncServiceScope scope = api.Factory.Services.CreateAsyncScope();
        YalaDbContext database = scope.ServiceProvider.GetRequiredService<YalaDbContext>();
        List<RefreshToken> tokens = await database.RefreshTokens.ToListAsync();
        tokens.Should().Contain(token => token.TokenHash == TokenSecret.Hash(refreshToken));
        tokens.Should().NotContain(token => token.TokenHash == refreshToken);
    }

    private static string ReadToken(string text)
    {
        int start = text.IndexOf("http://", StringComparison.Ordinal);
        int end = text.IndexOfAny(['\r', '\n', ' '], start);
        string url = end < 0 ? text[start..] : text[start..end];
        const string marker = "token=";
        int tokenIndex = url.IndexOf(marker, StringComparison.Ordinal);
        return Uri.UnescapeDataString(url[(tokenIndex + marker.Length)..]);
    }
}

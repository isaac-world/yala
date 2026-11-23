using NSubstitute;

using Yala.Application.Auth;
using Yala.Application.Tests.Support;
using Yala.Domain.Common;
using Yala.Domain.Sessions;
using Yala.Domain.Users;

namespace Yala.Application.Tests.Auth;

public sealed class SessionTokenServiceTests
{
    private readonly FixedTimeProvider _time = new(new DateTimeOffset(2026, 11, 23, 12, 0, 0, TimeSpan.Zero));
    private readonly InMemoryAuthStore _store = new();
    private readonly IAccessTokenIssuer _issuer = Substitute.For<IAccessTokenIssuer>();
    private readonly SessionTokenService _sessions;

    public SessionTokenServiceTests()
    {
        _issuer.Issue(Arg.Any<Guid>(), Arg.Any<string>(), Arg.Any<DateTimeOffset>())
            .Returns(call => "access-" + call.ArgAt<DateTimeOffset>(2).ToUniversalTime().ToString("O"));
        _sessions = new SessionTokenService(_store, _store, _issuer, _time);
    }

    [Fact]
    public async Task Issue_NewSession_StoresOnlyTheHashAndExpiresIn30Days()
    {
        User user = CreateUser();

        AuthTokens tokens = await _sessions.IssueAsync(user, CancellationToken.None);

        byte[] secret = Decode(tokens.RefreshToken);
        secret.Should().HaveCount(TokenSecret.ByteLength);
        tokens.ExpiresIn.Should().Be(AuthPolicies.AccessTokenExpiresInSeconds);
        RefreshToken stored = _store.RefreshTokens.Should().ContainSingle().Subject;
        stored.TokenHash.Should().Be(TokenSecret.Hash(tokens.RefreshToken));
        stored.TokenHash.Should().NotBe(tokens.RefreshToken);
        stored.ExpiresAt.Should().Be(_time.UtcNow.Add(AuthPolicies.RefreshTokenLifetime));
        stored.IsActive(_time.UtcNow).Should().BeTrue();
        _issuer.Received(1).Issue(user.Id, user.Email.Value, _time.UtcNow.Add(AuthPolicies.AccessTokenLifetime));
    }

    [Fact]
    public async Task Refresh_ActiveToken_RotatesAndRejectsTheOldSecret()
    {
        User user = CreateUser();
        AuthTokens issued = await _sessions.IssueAsync(user, CancellationToken.None);

        Result<AuthTokens> rotated = await _sessions.RefreshAsync(issued.RefreshToken, CancellationToken.None);

        rotated.IsSuccess.Should().BeTrue();
        AuthTokens next = rotated.GetValueOrThrow();
        next.RefreshToken.Should().NotBe(issued.RefreshToken);
        RefreshToken original = _store.RefreshTokens.Single(token => token.TokenHash == TokenSecret.Hash(issued.RefreshToken));
        RefreshToken replacement = _store.RefreshTokens.Single(token => token.TokenHash == TokenSecret.Hash(next.RefreshToken));
        original.WasRotated.Should().BeTrue();
        original.ReplacedByTokenId.Should().Be(replacement.Id);
        original.IsActive(_time.UtcNow).Should().BeFalse();
        replacement.IsActive(_time.UtcNow).Should().BeTrue();
        Result<AuthTokens> reusedOld = await _sessions.RefreshAsync(issued.RefreshToken, CancellationToken.None);
        reusedOld.IsFailure.Should().BeTrue();
    }

    [Fact]
    public async Task Refresh_RotatedToken_RevokesEverySession()
    {
        User user = CreateUser();
        AuthTokens first = await _sessions.IssueAsync(user, CancellationToken.None);
        AuthTokens second = await _sessions.IssueAsync(user, CancellationToken.None);
        AuthTokens rotated = (await _sessions.RefreshAsync(first.RefreshToken, CancellationToken.None)).GetValueOrThrow();

        Result<AuthTokens> reuse = await _sessions.RefreshAsync(first.RefreshToken, CancellationToken.None);

        reuse.Error.Should().Be(AuthErrors.InvalidRefreshToken);
        _store.IsRefreshActive(rotated.RefreshToken, _time.UtcNow).Should().BeFalse();
        _store.IsRefreshActive(second.RefreshToken, _time.UtcNow).Should().BeFalse();
        _store.RefreshTokens.Should().OnlyContain(token => !token.IsActive(_time.UtcNow));
    }

    [Fact]
    public async Task Refresh_ExpiredToken_DoesNotRevokeOtherSessions()
    {
        User user = CreateUser();
        AuthTokens expired = await _sessions.IssueAsync(user, CancellationToken.None);
        AuthTokens other = await _sessions.IssueAsync(user, CancellationToken.None);
        _time.UtcNow = _time.UtcNow.Add(AuthPolicies.RefreshTokenLifetime).AddMinutes(1);

        Result<AuthTokens> result = await _sessions.RefreshAsync(expired.RefreshToken, CancellationToken.None);

        result.Error.Should().Be(AuthErrors.InvalidRefreshToken);
        _store.RefreshTokens.Single(token => token.TokenHash == TokenSecret.Hash(other.RefreshToken))
            .RevokedAt.Should().BeNull();
    }

    [Fact]
    public async Task Logout_ActiveToken_RevokesOnlyThatToken()
    {
        User user = CreateUser();
        AuthTokens current = await _sessions.IssueAsync(user, CancellationToken.None);
        AuthTokens other = await _sessions.IssueAsync(user, CancellationToken.None);

        await _sessions.LogoutAsync(current.RefreshToken, CancellationToken.None);
        await _sessions.LogoutAsync(current.RefreshToken, CancellationToken.None);

        _store.IsRefreshActive(current.RefreshToken, _time.UtcNow).Should().BeFalse();
        _store.IsRefreshActive(other.RefreshToken, _time.UtcNow).Should().BeTrue();
    }

    [Fact]
    public async Task RevokeAll_User_RevokesEveryActiveToken()
    {
        User user = CreateUser();
        AuthTokens first = await _sessions.IssueAsync(user, CancellationToken.None);
        AuthTokens second = await _sessions.IssueAsync(user, CancellationToken.None);

        await _sessions.RevokeAllAsync(user.Id, CancellationToken.None);

        _store.IsRefreshActive(first.RefreshToken, _time.UtcNow).Should().BeFalse();
        _store.IsRefreshActive(second.RefreshToken, _time.UtcNow).Should().BeFalse();
    }

    [Fact]
    public async Task Refresh_UnknownToken_Fails()
    {
        Result<AuthTokens> result = await _sessions.RefreshAsync("missing-token", CancellationToken.None);

        result.Error.Should().Be(AuthErrors.InvalidRefreshToken);
    }

    private User CreateUser()
    {
        User user = User.Create(EmailAddress.Create("ada@example.com").GetValueOrThrow(), "hash", _time.UtcNow);
        _store.AddAsync(user, CancellationToken.None).GetAwaiter().GetResult();
        return user;
    }

    private static byte[] Decode(string secret)
    {
        string padded = secret.Replace('-', '+').Replace('_', '/');
        padded = padded.PadRight(padded.Length + ((4 - (padded.Length % 4)) % 4), '=');
        return Convert.FromBase64String(padded);
    }
}

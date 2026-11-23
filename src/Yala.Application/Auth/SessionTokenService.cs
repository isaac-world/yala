using Yala.Domain.Common;
using Yala.Domain.Sessions;
using Yala.Domain.Users;

namespace Yala.Application.Auth;

public sealed class SessionTokenService
{
    private readonly IRefreshTokenRepository _refreshTokens;
    private readonly IUserRepository _users;
    private readonly IAccessTokenIssuer _accessTokens;
    private readonly TimeProvider _time;

    public SessionTokenService(
        IRefreshTokenRepository refreshTokens,
        IUserRepository users,
        IAccessTokenIssuer accessTokens,
        TimeProvider time)
    {
        _refreshTokens = refreshTokens;
        _users = users;
        _accessTokens = accessTokens;
        _time = time;
    }

    public async Task<AuthTokens> IssueAsync(User user, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(user);
        (AuthTokens tokens, _) = await IssueCoreAsync(user, cancellationToken);
        return tokens;
    }

    public async Task<Result<AuthTokens>> RefreshAsync(string? refreshToken, CancellationToken cancellationToken)
    {
        if (string.IsNullOrWhiteSpace(refreshToken))
        {
            return Result<AuthTokens>.Failure(AuthErrors.InvalidRefreshToken);
        }

        RefreshToken? stored = await _refreshTokens.FindByHashAsync(TokenSecret.Hash(refreshToken), cancellationToken);
        if (stored is null)
        {
            return Result<AuthTokens>.Failure(AuthErrors.InvalidRefreshToken);
        }

        DateTimeOffset now = _time.GetUtcNow();
        if (stored.WasRotated)
        {
            await RevokeAllAsync(stored.UserId, cancellationToken);
            return Result<AuthTokens>.Failure(AuthErrors.InvalidRefreshToken);
        }

        if (!stored.IsActive(now))
        {
            return Result<AuthTokens>.Failure(AuthErrors.InvalidRefreshToken);
        }

        User? user = await _users.FindByIdAsync(stored.UserId, cancellationToken);
        if (user is null)
        {
            return Result<AuthTokens>.Failure(AuthErrors.InvalidRefreshToken);
        }

        (AuthTokens tokens, RefreshToken created) = await IssueCoreAsync(user, cancellationToken);
        stored.ReplaceWith(created.Id, now);
        return Result<AuthTokens>.Success(tokens);
    }

    public async Task LogoutAsync(string? refreshToken, CancellationToken cancellationToken)
    {
        if (string.IsNullOrWhiteSpace(refreshToken))
        {
            return;
        }

        RefreshToken? stored = await _refreshTokens.FindByHashAsync(TokenSecret.Hash(refreshToken), cancellationToken);
        if (stored is null || stored.RevokedAt is not null)
        {
            return;
        }

        stored.Revoke(_time.GetUtcNow());
    }

    public async Task RevokeAllAsync(Guid userId, CancellationToken cancellationToken)
    {
        IReadOnlyList<RefreshToken> tokens = await _refreshTokens.ListByUserAsync(userId, cancellationToken);
        DateTimeOffset now = _time.GetUtcNow();
        foreach (RefreshToken token in tokens)
        {
            if (token.RevokedAt is null)
            {
                token.Revoke(now);
            }
        }
    }

    private async Task<(AuthTokens Tokens, RefreshToken Stored)> IssueCoreAsync(User user, CancellationToken cancellationToken)
    {
        string secret = TokenSecret.Create();
        DateTimeOffset now = _time.GetUtcNow();
        RefreshToken stored = RefreshToken.Issue(
            user.Id,
            TokenSecret.Hash(secret),
            now.Add(AuthPolicies.RefreshTokenLifetime));
        await _refreshTokens.AddAsync(stored, cancellationToken);
        string access = _accessTokens.Issue(user.Id, user.Email.Value, now.Add(AuthPolicies.AccessTokenLifetime));
        return (new AuthTokens(access, secret, AuthPolicies.AccessTokenExpiresInSeconds), stored);
    }
}

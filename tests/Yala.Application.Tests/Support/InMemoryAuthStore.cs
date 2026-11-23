using Yala.Application.Auth;
using Yala.Domain.Sessions;
using Yala.Domain.Tracks;
using Yala.Domain.Users;

namespace Yala.Application.Tests.Support;

public sealed class InMemoryAuthStore :
    IUserRepository,
    ITrackRepository,
    IRefreshTokenRepository,
    IPasswordResetTokenRepository,
    IUnitOfWork
{
    private readonly List<User> _users = [];
    private readonly List<Track> _tracks = [];
    private readonly List<RefreshToken> _refreshTokens = [];
    private readonly List<PasswordResetToken> _resetTokens = [];

    public IReadOnlyList<User> Users => _users;

    public IReadOnlyList<Track> Tracks => _tracks;

    public IReadOnlyList<RefreshToken> RefreshTokens => _refreshTokens;

    public IReadOnlyList<PasswordResetToken> ResetTokens => _resetTokens;

    public Task<bool> AnyAsync(CancellationToken cancellationToken)
    {
        return Task.FromResult(_users.Count > 0);
    }

    public Task<User?> FindByEmailAsync(EmailAddress email, CancellationToken cancellationToken)
    {
        return Task.FromResult(_users.SingleOrDefault(user => user.Email == email));
    }

    public Task<User?> FindByIdAsync(Guid id, CancellationToken cancellationToken)
    {
        return Task.FromResult(_users.SingleOrDefault(user => user.Id == id));
    }

    public Task AddAsync(User user, CancellationToken cancellationToken)
    {
        _users.Add(user);
        return Task.CompletedTask;
    }

    public Task AddAsync(Track track, CancellationToken cancellationToken)
    {
        _tracks.Add(track);
        return Task.CompletedTask;
    }

    public Task<Track?> FindDefaultForUserAsync(Guid userId, CancellationToken cancellationToken)
    {
        return Task.FromResult(_tracks.SingleOrDefault(track => track.UserId == userId && track.IsDefault));
    }

    public Task AddAsync(RefreshToken token, CancellationToken cancellationToken)
    {
        _refreshTokens.Add(token);
        return Task.CompletedTask;
    }

    public Task<RefreshToken?> FindByHashAsync(string tokenHash, CancellationToken cancellationToken)
    {
        return Task.FromResult(_refreshTokens.SingleOrDefault(token => token.TokenHash == tokenHash));
    }

    public Task<IReadOnlyList<RefreshToken>> ListByUserAsync(Guid userId, CancellationToken cancellationToken)
    {
        IReadOnlyList<RefreshToken> tokens = _refreshTokens.Where(token => token.UserId == userId).ToList();
        return Task.FromResult(tokens);
    }

    public Task AddAsync(PasswordResetToken token, CancellationToken cancellationToken)
    {
        _resetTokens.Add(token);
        return Task.CompletedTask;
    }

    Task<PasswordResetToken?> IPasswordResetTokenRepository.FindByHashAsync(string tokenHash, CancellationToken cancellationToken)
    {
        return Task.FromResult(_resetTokens.SingleOrDefault(token => token.TokenHash == tokenHash));
    }

    public Task InvalidateUnusedAsync(Guid userId, DateTimeOffset now, CancellationToken cancellationToken)
    {
        foreach (PasswordResetToken token in _resetTokens.Where(token => token.UserId == userId && token.UsedAt is null).ToList())
        {
            token.MarkUsed(now);
        }

        return Task.CompletedTask;
    }

    public Task SaveChangesAsync(CancellationToken cancellationToken)
    {
        int distinct = _users.Select(user => user.Email.Value).Distinct(StringComparer.Ordinal).Count();
        if (distinct != _users.Count)
        {
            throw new EmailAlreadyUsedException();
        }

        return Task.CompletedTask;
    }

    public bool IsRefreshActive(string? secret, DateTimeOffset now)
    {
        if (string.IsNullOrWhiteSpace(secret))
        {
            return false;
        }

        RefreshToken? token = _refreshTokens.SingleOrDefault(item => item.TokenHash == TokenSecret.Hash(secret));
        return token is not null && token.IsActive(now);
    }
}

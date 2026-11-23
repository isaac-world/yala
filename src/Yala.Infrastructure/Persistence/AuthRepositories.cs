using Microsoft.EntityFrameworkCore;

using Yala.Application.Auth;
using Yala.Domain.Sessions;
using Yala.Domain.Tracks;
using Yala.Domain.Users;

namespace Yala.Infrastructure.Persistence;

public sealed class UserRepository : IUserRepository
{
    private readonly YalaDbContext _database;

    public UserRepository(YalaDbContext database)
    {
        _database = database;
    }

    public Task<bool> AnyAsync(CancellationToken cancellationToken)
    {
        return _database.Users.AnyAsync(cancellationToken);
    }

    public Task<User?> FindByEmailAsync(EmailAddress email, CancellationToken cancellationToken)
    {
        string value = email.Value;
        return _database.Users.FirstOrDefaultAsync(user => user.EmailValue == value, cancellationToken);
    }

    public Task<User?> FindByIdAsync(Guid id, CancellationToken cancellationToken)
    {
        return _database.Users.FirstOrDefaultAsync(user => user.Id == id, cancellationToken);
    }

    public async Task AddAsync(User user, CancellationToken cancellationToken)
    {
        await _database.Users.AddAsync(user, cancellationToken);
    }
}

public sealed class TrackRepository : ITrackRepository
{
    private readonly YalaDbContext _database;

    public TrackRepository(YalaDbContext database)
    {
        _database = database;
    }

    public async Task AddAsync(Track track, CancellationToken cancellationToken)
    {
        await _database.Tracks.AddAsync(track, cancellationToken);
    }

    public Task<Track?> FindDefaultForUserAsync(Guid userId, CancellationToken cancellationToken)
    {
        return _database.Tracks.FirstOrDefaultAsync(
            track => track.UserId == userId && track.IsDefault,
            cancellationToken);
    }
}

public sealed class RefreshTokenRepository : IRefreshTokenRepository
{
    private readonly YalaDbContext _database;

    public RefreshTokenRepository(YalaDbContext database)
    {
        _database = database;
    }

    public async Task AddAsync(RefreshToken token, CancellationToken cancellationToken)
    {
        await _database.RefreshTokens.AddAsync(token, cancellationToken);
    }

    public Task<RefreshToken?> FindByHashAsync(string tokenHash, CancellationToken cancellationToken)
    {
        return _database.RefreshTokens.FirstOrDefaultAsync(token => token.TokenHash == tokenHash, cancellationToken);
    }

    public async Task<IReadOnlyList<RefreshToken>> ListByUserAsync(Guid userId, CancellationToken cancellationToken)
    {
        return await _database.RefreshTokens.Where(token => token.UserId == userId).ToListAsync(cancellationToken);
    }
}

public sealed class PasswordResetTokenRepository : IPasswordResetTokenRepository
{
    private readonly YalaDbContext _database;

    public PasswordResetTokenRepository(YalaDbContext database)
    {
        _database = database;
    }

    public async Task AddAsync(PasswordResetToken token, CancellationToken cancellationToken)
    {
        await _database.PasswordResetTokens.AddAsync(token, cancellationToken);
    }

    public Task<PasswordResetToken?> FindByHashAsync(string tokenHash, CancellationToken cancellationToken)
    {
        return _database.PasswordResetTokens.FirstOrDefaultAsync(
            token => token.TokenHash == tokenHash,
            cancellationToken);
    }

    public async Task InvalidateUnusedAsync(Guid userId, DateTimeOffset now, CancellationToken cancellationToken)
    {
        List<PasswordResetToken> tokens = await _database.PasswordResetTokens
            .Where(token => token.UserId == userId && token.UsedAt == null)
            .ToListAsync(cancellationToken);
        foreach (PasswordResetToken token in tokens)
        {
            token.MarkUsed(now);
        }
    }
}

public sealed class EfUnitOfWork : IUnitOfWork
{
    private readonly YalaDbContext _database;

    public EfUnitOfWork(YalaDbContext database)
    {
        _database = database;
    }

    public async Task SaveChangesAsync(CancellationToken cancellationToken)
    {
        try
        {
            await _database.SaveChangesAsync(cancellationToken);
        }
        catch (DbUpdateException exception) when (IsUniqueEmail(exception))
        {
            throw new EmailAlreadyUsedException(exception.Message, exception);
        }
    }

    private static bool IsUniqueEmail(DbUpdateException exception)
    {
        return exception.InnerException is Microsoft.Data.Sqlite.SqliteException sqlite
            && sqlite.SqliteErrorCode == 19
            && sqlite.Message.Contains("Users.Email", StringComparison.Ordinal);
    }
}

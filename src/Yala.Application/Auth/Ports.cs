using Yala.Domain.Common;
using Yala.Domain.Sessions;
using Yala.Domain.Tracks;
using Yala.Domain.Users;

namespace Yala.Application.Auth;

public interface IPasswordHasher
{
    string Hash(string password);

    bool Verify(string password, string passwordHash);
}

public interface IAccessTokenIssuer
{
    string Issue(Guid userId, string email, DateTimeOffset expiresAtUtc);
}

public interface IEmailTransport
{
    Task SendAsync(SmtpSettings settings, EmailMessage message, CancellationToken cancellationToken);
}

public interface IEmailSender
{
    Result EnsureCanSend();

    Task<Result> SendAsync(EmailMessage message, CancellationToken cancellationToken);
}

public interface IUserRepository
{
    Task<bool> AnyAsync(CancellationToken cancellationToken);

    Task<User?> FindByEmailAsync(EmailAddress email, CancellationToken cancellationToken);

    Task<User?> FindByIdAsync(Guid id, CancellationToken cancellationToken);

    Task AddAsync(User user, CancellationToken cancellationToken);
}

public interface ITrackRepository
{
    Task AddAsync(Track track, CancellationToken cancellationToken);

    Task<Track?> FindDefaultForUserAsync(Guid userId, CancellationToken cancellationToken);
}

public interface IRefreshTokenRepository
{
    Task AddAsync(RefreshToken token, CancellationToken cancellationToken);

    Task<RefreshToken?> FindByHashAsync(string tokenHash, CancellationToken cancellationToken);

    Task<IReadOnlyList<RefreshToken>> ListByUserAsync(Guid userId, CancellationToken cancellationToken);
}

public interface IPasswordResetTokenRepository
{
    Task AddAsync(PasswordResetToken token, CancellationToken cancellationToken);

    Task<PasswordResetToken?> FindByHashAsync(string tokenHash, CancellationToken cancellationToken);

    Task InvalidateUnusedAsync(Guid userId, DateTimeOffset now, CancellationToken cancellationToken);
}

public interface IUnitOfWork
{
    Task SaveChangesAsync(CancellationToken cancellationToken);
}

public interface IAuthService
{
    Task<AuthStatus> GetStatusAsync(Guid? userId, CancellationToken cancellationToken);

    Task<Result<AuthTokens>> RegisterAsync(string? email, string? password, CancellationToken cancellationToken);

    Task<Result<AuthTokens>> LoginAsync(string? email, string? password, CancellationToken cancellationToken);

    Task<Result<AuthTokens>> RefreshAsync(string? refreshToken, CancellationToken cancellationToken);

    Task LogoutAsync(string? refreshToken, CancellationToken cancellationToken);

    Task<Result<AuthTokens>> ChangePasswordAsync(
        Guid userId,
        string? currentPassword,
        string? newPassword,
        CancellationToken cancellationToken);

    Task<Result> ForgotPasswordAsync(string? email, CancellationToken cancellationToken);

    Task<Result> ResetPasswordAsync(string? token, string? newPassword, CancellationToken cancellationToken);
}

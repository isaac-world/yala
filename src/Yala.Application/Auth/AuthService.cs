using Yala.Application.Tracks;
using Yala.Domain.Common;
using Yala.Domain.Sessions;
using Yala.Domain.Tracks;
using Yala.Domain.Users;

namespace Yala.Application.Auth;

public sealed class AuthService : IAuthService
{
    private readonly IUserRepository _users;
    private readonly ITrackRepository _tracks;
    private readonly IPasswordResetTokenRepository _resetTokens;
    private readonly IPasswordHasher _passwords;
    private readonly IEmailSender _email;
    private readonly IUnitOfWork _unitOfWork;
    private readonly RegistrationOptions _registration;
    private readonly TimeProvider _time;
    private readonly SessionTokenService _sessions;

    public AuthService(
        IUserRepository users,
        ITrackRepository tracks,
        IPasswordResetTokenRepository resetTokens,
        IPasswordHasher passwords,
        IEmailSender email,
        IUnitOfWork unitOfWork,
        RegistrationOptions registration,
        TimeProvider time,
        SessionTokenService sessions)
    {
        _users = users;
        _tracks = tracks;
        _resetTokens = resetTokens;
        _passwords = passwords;
        _email = email;
        _unitOfWork = unitOfWork;
        _registration = registration;
        _time = time;
        _sessions = sessions;
    }

    public async Task<AuthStatus> GetStatusAsync(Guid? userId, CancellationToken cancellationToken)
    {
        bool registrationOpen = await IsRegistrationOpenAsync(cancellationToken);
        if (userId is null || userId == Guid.Empty)
        {
            return new AuthStatus(false, null, registrationOpen);
        }

        User? user = await _users.FindByIdAsync(userId.Value, cancellationToken);
        if (user is null)
        {
            return new AuthStatus(false, null, registrationOpen);
        }

        return new AuthStatus(true, user.Email.Value, registrationOpen);
    }

    public async Task<Result<AuthTokens>> RegisterAsync(string? email, string? password, CancellationToken cancellationToken)
    {
        Result passwordCheck = PasswordPolicy.Validate(password);
        if (passwordCheck.IsFailure)
        {
            return Result<AuthTokens>.Failure(passwordCheck.Error);
        }

        Result<EmailAddress> emailResult = EmailAddress.Create(email);
        if (emailResult.IsFailure)
        {
            return Result<AuthTokens>.Failure(emailResult.Error);
        }

        if (!_registration.AllowRegistration && await _users.AnyAsync(cancellationToken))
        {
            return Result<AuthTokens>.Failure(AuthErrors.RegistrationClosed);
        }

        EmailAddress address = emailResult.GetValueOrThrow();
        if (await _users.FindByEmailAsync(address, cancellationToken) is not null)
        {
            return Result<AuthTokens>.Failure(AuthErrors.EmailTaken);
        }

        User user = User.Create(address, _passwords.Hash(password!), _time.GetUtcNow());
        await _users.AddAsync(user, cancellationToken);
        await _tracks.AddAsync(Track.CreateDefault(user.Id), cancellationToken);
        AuthTokens tokens = await _sessions.IssueAsync(user, cancellationToken);
        try
        {
            await _unitOfWork.SaveChangesAsync(cancellationToken);
        }
        catch (EmailAlreadyUsedException)
        {
            return Result<AuthTokens>.Failure(AuthErrors.EmailTaken);
        }

        return Result<AuthTokens>.Success(tokens);
    }

    public async Task<Result<AuthTokens>> LoginAsync(string? email, string? password, CancellationToken cancellationToken)
    {
        Result<EmailAddress> emailResult = EmailAddress.Create(email);
        User? user = null;
        if (emailResult.IsSuccess)
        {
            user = await _users.FindByEmailAsync(emailResult.GetValueOrThrow(), cancellationToken);
        }

        if (user is null || !_passwords.Verify(password ?? string.Empty, user.PasswordHash))
        {
            return Result<AuthTokens>.Failure(AuthErrors.InvalidCredentials);
        }

        AuthTokens tokens = await _sessions.IssueAsync(user, cancellationToken);
        await _unitOfWork.SaveChangesAsync(cancellationToken);
        return Result<AuthTokens>.Success(tokens);
    }

    public async Task<Result<AuthTokens>> RefreshAsync(string? refreshToken, CancellationToken cancellationToken)
    {
        Result<AuthTokens> result = await _sessions.RefreshAsync(refreshToken, cancellationToken);
        await _unitOfWork.SaveChangesAsync(cancellationToken);
        return result;
    }

    public async Task LogoutAsync(string? refreshToken, CancellationToken cancellationToken)
    {
        await _sessions.LogoutAsync(refreshToken, cancellationToken);
        await _unitOfWork.SaveChangesAsync(cancellationToken);
    }

    public async Task<Result<AuthTokens>> ChangePasswordAsync(
        Guid userId,
        string? currentPassword,
        string? newPassword,
        CancellationToken cancellationToken)
    {
        Result passwordCheck = PasswordPolicy.Validate(newPassword);
        if (passwordCheck.IsFailure)
        {
            return Result<AuthTokens>.Failure(passwordCheck.Error);
        }

        User? user = await _users.FindByIdAsync(userId, cancellationToken);
        if (user is null || !_passwords.Verify(currentPassword ?? string.Empty, user.PasswordHash))
        {
            return Result<AuthTokens>.Failure(AuthErrors.WrongPassword);
        }

        if (string.Equals(currentPassword, newPassword, StringComparison.Ordinal))
        {
            return Result<AuthTokens>.Failure(AuthErrors.PasswordUnchanged);
        }

        user.ChangePassword(_passwords.Hash(newPassword!));
        await _sessions.RevokeAllAsync(user.Id, cancellationToken);
        AuthTokens tokens = await _sessions.IssueAsync(user, cancellationToken);
        await _unitOfWork.SaveChangesAsync(cancellationToken);
        return Result<AuthTokens>.Success(tokens);
    }

    public async Task<Result> ForgotPasswordAsync(string? email, CancellationToken cancellationToken)
    {
        Result ready = _email.EnsureCanSend();
        if (ready.IsFailure)
        {
            return ready;
        }

        if (string.IsNullOrWhiteSpace(_registration.PublicUrl))
        {
            return Result.Failure(AuthErrors.PublicUrlMissing);
        }

        Result<EmailAddress> emailResult = EmailAddress.Create(email);
        if (emailResult.IsFailure)
        {
            return Result.Success();
        }

        User? user = await _users.FindByEmailAsync(emailResult.GetValueOrThrow(), cancellationToken);
        if (user is null)
        {
            return Result.Success();
        }

        DateTimeOffset now = _time.GetUtcNow();
        await _resetTokens.InvalidateUnusedAsync(user.Id, now, cancellationToken);
        string secret = TokenSecret.Create();
        PasswordResetToken token = PasswordResetToken.Issue(
            user.Id,
            TokenSecret.Hash(secret),
            now.Add(AuthPolicies.PasswordResetLifetime));
        await _resetTokens.AddAsync(token, cancellationToken);
        await _unitOfWork.SaveChangesAsync(cancellationToken);

        string link = PasswordResetEmail.BuildLink(_registration.PublicUrl, secret);
        EmailMessage message = PasswordResetEmail.Create(user.Email.Value, link);
        return await _email.SendAsync(message, cancellationToken);
    }

    public async Task<Result> ResetPasswordAsync(string? token, string? newPassword, CancellationToken cancellationToken)
    {
        Result passwordCheck = PasswordPolicy.Validate(newPassword);
        if (passwordCheck.IsFailure)
        {
            return passwordCheck;
        }

        if (string.IsNullOrWhiteSpace(token))
        {
            return Result.Failure(AuthErrors.InvalidResetToken);
        }

        PasswordResetToken? stored = await _resetTokens.FindByHashAsync(TokenSecret.Hash(token), cancellationToken);
        DateTimeOffset now = _time.GetUtcNow();
        if (stored is null || !stored.IsUsable(now))
        {
            return Result.Failure(AuthErrors.InvalidResetToken);
        }

        User? user = await _users.FindByIdAsync(stored.UserId, cancellationToken);
        if (user is null)
        {
            return Result.Failure(AuthErrors.InvalidResetToken);
        }

        user.ChangePassword(_passwords.Hash(newPassword!));
        stored.MarkUsed(now);
        await _sessions.RevokeAllAsync(user.Id, cancellationToken);
        await _unitOfWork.SaveChangesAsync(cancellationToken);
        return Result.Success();
    }

    private async Task<bool> IsRegistrationOpenAsync(CancellationToken cancellationToken)
    {
        if (_registration.AllowRegistration)
        {
            return true;
        }

        return !await _users.AnyAsync(cancellationToken);
    }
}

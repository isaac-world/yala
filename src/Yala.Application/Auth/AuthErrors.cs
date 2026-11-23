using Yala.Domain.Common;

namespace Yala.Application.Auth;

public static class AuthErrors
{
    public static readonly Error EmailTaken = new(
        "email_taken",
        "An account with this email already exists.");

    public static readonly Error RegistrationClosed = new(
        "registration_closed",
        "Registration is closed.");

    public static readonly Error InvalidCredentials = new(
        "invalid_credentials",
        "The email or password is incorrect.");

    public static readonly Error InvalidRefreshToken = new(
        "invalid_refresh_token",
        "The refresh token is invalid.");

    public static readonly Error WrongPassword = new(
        "wrong_password",
        "The current password is incorrect.");

    public static readonly Error PasswordUnchanged = new(
        "password_unchanged",
        "Choose a different password.");

    public static readonly Error InvalidResetToken = new(
        "invalid_reset_token",
        "This reset link is invalid or has expired.");

    public static readonly Error EmailNotConfigured = new(
        "email_not_configured",
        "Password reset email is unavailable because SMTP is not configured.");

    public static readonly Error PublicUrlMissing = new(
        "public_url_missing",
        "Password reset email is unavailable because YALA_PUBLIC_URL is not set.");

    public static readonly Error EmailFailed = new(
        "email_failed",
        "Password reset email could not be sent.");
}

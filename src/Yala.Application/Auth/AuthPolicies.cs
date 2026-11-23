namespace Yala.Application.Auth;

public static class AuthPolicies
{
    public static readonly TimeSpan AccessTokenLifetime = TimeSpan.FromMinutes(15);

    public static readonly TimeSpan RefreshTokenLifetime = TimeSpan.FromDays(30);

    public static readonly TimeSpan PasswordResetLifetime = TimeSpan.FromHours(1);

    public static int AccessTokenExpiresInSeconds => (int)AccessTokenLifetime.TotalSeconds;
}

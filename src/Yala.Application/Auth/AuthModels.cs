namespace Yala.Application.Auth;

public sealed record AuthTokens(string AccessToken, string RefreshToken, int ExpiresIn);

public sealed record AuthStatus(bool Authenticated, string? Email, bool RegistrationOpen);

public sealed record EmailMessage(string To, string Subject, string Text);

public sealed class RegistrationOptions
{
    public RegistrationOptions(bool allowRegistration, string publicUrl)
    {
        AllowRegistration = allowRegistration;
        PublicUrl = publicUrl ?? string.Empty;
    }

    public bool AllowRegistration { get; }

    public string PublicUrl { get; }
}

public enum EmailFallback
{
    Log = 0,
    FailClosed = 1,
}

public enum SmtpSecurity
{
    None = 0,
    StartTls = 1,
    Tls = 2,
}

public sealed record SmtpSettings(
    string Host,
    int Port,
    string? Username,
    string? Password,
    string From,
    SmtpSecurity Security);

public sealed class EmailOptions
{
    public EmailOptions(bool smtpConfigured, EmailFallback fallback, SmtpSettings? smtp)
    {
        if (smtpConfigured && smtp is null)
        {
            throw new ArgumentException("SMTP settings are required when SMTP is configured.", nameof(smtp));
        }

        SmtpConfigured = smtpConfigured;
        Fallback = fallback;
        Smtp = smtp;
    }

    public bool SmtpConfigured { get; }

    public EmailFallback Fallback { get; }

    public SmtpSettings? Smtp { get; }
}

public sealed class EmailAlreadyUsedException : Exception
{
    public EmailAlreadyUsedException()
        : base("An account with this email already exists.")
    {
    }

    public EmailAlreadyUsedException(string message)
        : base(message)
    {
    }

    public EmailAlreadyUsedException(string message, Exception innerException)
        : base(message, innerException)
    {
    }
}

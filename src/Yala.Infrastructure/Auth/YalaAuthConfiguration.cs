using Microsoft.Extensions.Configuration;

using Yala.Application.Auth;

namespace Yala.Infrastructure.Auth;

public static class YalaAuthConfiguration
{
    public const string DevelopmentSigningKey = "yala-development-signing-key-not-for-production";

    public static JwtOptions ReadJwt(IConfiguration configuration, bool isDevelopment)
    {
        string? configured = configuration["YALA_JWT_SIGNING_KEY"];
        if (string.IsNullOrWhiteSpace(configured))
        {
            if (!isDevelopment)
            {
                throw new InvalidOperationException("YALA_JWT_SIGNING_KEY is required outside Development.");
            }

            return new JwtOptions(DevelopmentSigningKey, UsingDevelopmentSigningKey: true);
        }

        string key = configured.Trim();
        if (System.Text.Encoding.UTF8.GetByteCount(key) < 32)
        {
            throw new InvalidOperationException("YALA_JWT_SIGNING_KEY must be at least 32 bytes.");
        }

        return new JwtOptions(key, UsingDevelopmentSigningKey: false);
    }

    public static bool ReadAllowRegistration(IConfiguration configuration)
    {
        string? value = configuration["YALA_ALLOW_REGISTRATION"];
        if (string.IsNullOrWhiteSpace(value))
        {
            return true;
        }

        if (bool.TryParse(value, out bool parsed))
        {
            return parsed;
        }

        throw new InvalidOperationException("YALA_ALLOW_REGISTRATION must be true or false.");
    }

    public static RegistrationOptions ReadRegistration(IConfiguration configuration)
    {
        string publicUrl = configuration["YALA_PUBLIC_URL"]?.Trim() ?? string.Empty;
        return new RegistrationOptions(ReadAllowRegistration(configuration), publicUrl);
    }

    public static EmailOptions ReadEmail(IConfiguration configuration, bool isDevelopment)
    {
        EmailFallback fallback = isDevelopment ? EmailFallback.Log : EmailFallback.FailClosed;
        string? host = configuration["YALA_SMTP_HOST"]?.Trim();
        if (string.IsNullOrEmpty(host))
        {
            return new EmailOptions(smtpConfigured: false, fallback, smtp: null);
        }

        string? from = configuration["YALA_SMTP_FROM"]?.Trim();
        if (string.IsNullOrEmpty(from))
        {
            throw new InvalidOperationException("YALA_SMTP_FROM is required when YALA_SMTP_HOST is set.");
        }

        SmtpSettings smtp = SmtpSettingsParser.Create(
            host,
            configuration["YALA_SMTP_PORT"],
            configuration["YALA_SMTP_USERNAME"],
            configuration["YALA_SMTP_PASSWORD"],
            from,
            configuration["YALA_SMTP_SECURITY"]);
        return new EmailOptions(smtpConfigured: true, fallback, smtp);
    }
}

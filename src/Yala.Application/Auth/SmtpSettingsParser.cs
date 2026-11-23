using System.Globalization;

namespace Yala.Application.Auth;

public static class SmtpSettingsParser
{
    public const int DefaultNonePort = 25;

    public const int DefaultStartTlsPort = 587;

    public const int DefaultTlsPort = 465;

    public static SmtpSettings Create(
        string host,
        string? port,
        string? username,
        string? password,
        string from,
        string? security)
    {
        ArgumentException.ThrowIfNullOrWhiteSpace(host);
        ArgumentException.ThrowIfNullOrWhiteSpace(from);
        SmtpSecurity parsedSecurity = ParseSecurity(security);
        int parsedPort = ParsePort(port, parsedSecurity);
        string? user = string.IsNullOrWhiteSpace(username) ? null : username.Trim();
        string? pass = string.IsNullOrEmpty(password) ? null : password;
        return new SmtpSettings(host.Trim(), parsedPort, user, pass, from.Trim(), parsedSecurity);
    }

    public static SmtpSecurity ParseSecurity(string? security)
    {
        if (string.IsNullOrWhiteSpace(security))
        {
            return SmtpSecurity.StartTls;
        }

        string value = security.Trim();
        if (value.Equals("none", StringComparison.OrdinalIgnoreCase))
        {
            return SmtpSecurity.None;
        }

        if (value.Equals("starttls", StringComparison.OrdinalIgnoreCase))
        {
            return SmtpSecurity.StartTls;
        }

        if (value.Equals("tls", StringComparison.OrdinalIgnoreCase))
        {
            return SmtpSecurity.Tls;
        }

        throw new InvalidOperationException("YALA_SMTP_SECURITY must be none, starttls, or tls.");
    }

    private static int ParsePort(string? port, SmtpSecurity security)
    {
        if (string.IsNullOrWhiteSpace(port))
        {
            return security switch
            {
                SmtpSecurity.None => DefaultNonePort,
                SmtpSecurity.Tls => DefaultTlsPort,
                _ => DefaultStartTlsPort,
            };
        }

        if (!int.TryParse(port.Trim(), NumberStyles.None, CultureInfo.InvariantCulture, out int parsed)
            || parsed is < 1 or > 65535)
        {
            throw new InvalidOperationException("YALA_SMTP_PORT must be a port number.");
        }

        return parsed;
    }
}

using MailKit.Net.Smtp;
using MailKit.Security;

using MimeKit;

using Yala.Application.Auth;

namespace Yala.Infrastructure.Auth;

public sealed class MailKitEmailTransport : IEmailTransport
{
    public async Task SendAsync(SmtpSettings settings, EmailMessage message, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(settings);
        ArgumentNullException.ThrowIfNull(message);

        using MimeMessage mime = new();
        mime.From.Add(MailboxAddress.Parse(settings.From));
        mime.To.Add(MailboxAddress.Parse(message.To));
        mime.Subject = message.Subject;
        mime.Body = new TextPart("plain")
        {
            Text = message.Text,
        };

        using SmtpClient client = new();
        await client.ConnectAsync(settings.Host, settings.Port, Map(settings.Security), cancellationToken);
        if (!string.IsNullOrEmpty(settings.Username))
        {
            await client.AuthenticateAsync(settings.Username, settings.Password ?? string.Empty, cancellationToken);
        }

        await client.SendAsync(mime, cancellationToken);
        await client.DisconnectAsync(quit: true, cancellationToken);
    }

    private static SecureSocketOptions Map(SmtpSecurity security)
    {
        return security switch
        {
            SmtpSecurity.None => SecureSocketOptions.None,
            SmtpSecurity.StartTls => SecureSocketOptions.StartTls,
            SmtpSecurity.Tls => SecureSocketOptions.SslOnConnect,
            _ => throw new InvalidOperationException("SMTP security is not supported."),
        };
    }
}

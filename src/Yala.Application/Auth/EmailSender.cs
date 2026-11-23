using Microsoft.Extensions.Logging;

using Yala.Domain.Common;

namespace Yala.Application.Auth;

public sealed class EmailSender : IEmailSender
{
    private readonly EmailOptions _options;
    private readonly IEmailTransport _transport;
    private readonly ILogger<EmailSender> _logger;

    public EmailSender(EmailOptions options, IEmailTransport transport, ILogger<EmailSender> logger)
    {
        _options = options;
        _transport = transport;
        _logger = logger;
    }

    public Result EnsureCanSend()
    {
        if (_options.SmtpConfigured || _options.Fallback == EmailFallback.Log)
        {
            return Result.Success();
        }

        return Result.Failure(AuthErrors.EmailNotConfigured);
    }

    public async Task<Result> SendAsync(EmailMessage message, CancellationToken cancellationToken)
    {
        ArgumentNullException.ThrowIfNull(message);
        if (_options.SmtpConfigured)
        {
            try
            {
                await _transport.SendAsync(_options.Smtp!, message, cancellationToken);
                return Result.Success();
            }
            catch (Exception exception)
            {
                _logger.LogWarning(exception, "Password reset email could not be sent.");
                return Result.Failure(AuthErrors.EmailFailed);
            }
        }

        if (_options.Fallback == EmailFallback.Log)
        {
            _logger.LogInformation(
                "Development email fallback. To: {To}. Subject: {Subject}. Body: {Body}",
                message.To,
                message.Subject,
                message.Text);
            return Result.Success();
        }

        _logger.LogWarning("Password reset email was not sent because SMTP is not configured.");
        return Result.Failure(AuthErrors.EmailNotConfigured);
    }
}

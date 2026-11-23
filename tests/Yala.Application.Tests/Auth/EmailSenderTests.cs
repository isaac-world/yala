using NSubstitute;

using Yala.Application.Auth;
using Yala.Application.Tests.Support;
using Yala.Domain.Common;

namespace Yala.Application.Tests.Auth;

public sealed class EmailSenderTests
{
    private const string Token = "reset-token-super-secret";

    private readonly IEmailTransport _transport = Substitute.For<IEmailTransport>();
    private readonly CollectingLogger<EmailSender> _logger = new();
    private readonly EmailMessage _message = new("ada@example.com", "Reset your Yala password", "Link " + Token);

    public EmailSenderTests()
    {
        _transport.SendAsync(Arg.Any<SmtpSettings>(), Arg.Any<EmailMessage>(), Arg.Any<CancellationToken>())
            .Returns(Task.CompletedTask);
    }

    [Fact]
    public async Task Send_SmtpConfigured_HandsTheMessageToTheTransport()
    {
        SmtpSettings settings = SmtpSettingsParser.Create(
            "smtp.example.com",
            "2525",
            "mailer",
            "secret",
            "yala@example.com",
            "starttls");
        EmailSender sender = Create(new EmailOptions(true, EmailFallback.FailClosed, settings));

        Result result = await sender.SendAsync(_message, CancellationToken.None);

        result.IsSuccess.Should().BeTrue();
        await _transport.Received(1).SendAsync(settings, _message, Arg.Any<CancellationToken>());
        string logged = string.Join('\n', _logger.Messages);
        logged.Should().NotContain(Token);
    }

    [Fact]
    public async Task Send_DevelopmentWithoutSmtp_WritesTheEmailToTheLog()
    {
        EmailSender sender = Create(new EmailOptions(false, EmailFallback.Log, null));

        Result result = await sender.SendAsync(_message, CancellationToken.None);

        result.IsSuccess.Should().BeTrue();
        await _transport.DidNotReceiveWithAnyArgs().SendAsync(null!, null!, CancellationToken.None);
        string logged = string.Join('\n', _logger.Messages);
        logged.Should().Contain("ada@example.com");
        logged.Should().Contain("Reset your Yala password");
        logged.Should().Contain(Token);
    }

    [Fact]
    public async Task Send_ProductionWithoutSmtp_FailsClosedWithoutLoggingTheToken()
    {
        EmailSender sender = Create(new EmailOptions(false, EmailFallback.FailClosed, null));

        Result ready = sender.EnsureCanSend();
        Result result = await sender.SendAsync(_message, CancellationToken.None);

        ready.Error.Should().Be(AuthErrors.EmailNotConfigured);
        result.Error.Should().Be(AuthErrors.EmailNotConfigured);
        await _transport.DidNotReceiveWithAnyArgs().SendAsync(null!, null!, CancellationToken.None);
        string logged = string.Join('\n', _logger.Messages);
        logged.Should().Contain("SMTP is not configured");
        logged.Should().NotContain(Token);
        logged.Should().NotContain(_message.Text);
    }

    [Fact]
    public async Task Send_SmtpThrows_FailsWithoutLoggingTheToken()
    {
        SmtpSettings settings = SmtpSettingsParser.Create("smtp.example.com", null, null, null, "yala@example.com", "tls");
        _transport.SendAsync(settings, _message, Arg.Any<CancellationToken>())
            .Returns(_ => Task.FromException(new InvalidOperationException("smtp down")));
        EmailSender sender = Create(new EmailOptions(true, EmailFallback.FailClosed, settings));

        Result result = await sender.SendAsync(_message, CancellationToken.None);

        result.Error.Should().Be(AuthErrors.EmailFailed);
        string logged = string.Join('\n', _logger.Messages);
        logged.Should().NotContain(Token);
    }

    private EmailSender Create(EmailOptions options)
    {
        return new EmailSender(options, _transport, _logger);
    }
}

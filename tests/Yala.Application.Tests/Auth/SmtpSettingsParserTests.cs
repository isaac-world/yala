using Yala.Application.Auth;

namespace Yala.Application.Tests.Auth;

public sealed class SmtpSettingsParserTests
{
    [Theory]
    [InlineData(null, SmtpSecurity.StartTls, SmtpSettingsParser.DefaultStartTlsPort)]
    [InlineData("starttls", SmtpSecurity.StartTls, SmtpSettingsParser.DefaultStartTlsPort)]
    [InlineData("none", SmtpSecurity.None, SmtpSettingsParser.DefaultNonePort)]
    [InlineData("tls", SmtpSecurity.Tls, SmtpSettingsParser.DefaultTlsPort)]
    public void Create_Security_UsesTheMatchingDefaultPort(string? security, SmtpSecurity expected, int port)
    {
        SmtpSettings settings = SmtpSettingsParser.Create(
            " smtp.example.com ",
            null,
            " ",
            null,
            " yala@example.com ",
            security);

        settings.Host.Should().Be("smtp.example.com");
        settings.From.Should().Be("yala@example.com");
        settings.Security.Should().Be(expected);
        settings.Port.Should().Be(port);
        settings.Username.Should().BeNull();
    }

    [Fact]
    public void Create_ExplicitPort_KeepsThatPort()
    {
        SmtpSettings settings = SmtpSettingsParser.Create(
            "smtp.example.com",
            "2525",
            "mailer",
            "secret",
            "yala@example.com",
            "NONE");

        settings.Port.Should().Be(2525);
        settings.Username.Should().Be("mailer");
        settings.Password.Should().Be("secret");
        settings.Security.Should().Be(SmtpSecurity.None);
    }

    [Theory]
    [InlineData("ssl")]
    [InlineData("0")]
    public void ParseSecurity_UnknownValue_Throws(string security)
    {
        Action act = () => SmtpSettingsParser.ParseSecurity(security);

        act.Should().Throw<InvalidOperationException>().WithMessage("*none, starttls, or tls*");
    }

    [Fact]
    public void Create_BadPort_Throws()
    {
        Action act = () => SmtpSettingsParser.Create("smtp.example.com", "nope", null, null, "yala@example.com", "tls");

        act.Should().Throw<InvalidOperationException>().WithMessage("*YALA_SMTP_PORT*");
    }
}

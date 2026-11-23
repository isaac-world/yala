using Reqnroll;

using Yala.Application.Auth;
using Yala.Application.Tests.Support;
using Yala.Domain.Common;

namespace Yala.Application.Tests.Features.Auth;

[Binding]
public sealed class PasswordResetSteps
{
    private readonly AuthWorld _world;

    public PasswordResetSteps(AuthWorld world)
    {
        _world = world;
    }

    [When("I request a password reset for {string}")]
    public async Task RequestReset(string email)
    {
        Result result = await _world.Auth.ForgotPasswordAsync(email, CancellationToken.None);
        _world.ResetResults.Add(result);
        _world.LastReset = result;
    }

    [When("I reset the password with the emailed link to {string}")]
    public async Task ResetWithTheLink(string newPassword)
    {
        string token = ReadToken(_world.Emails[^1].Text);
        _world.LastReset = await _world.Auth.ResetPasswordAsync(token, newPassword, CancellationToken.None);
    }

    [Then("the reset request is accepted")]
    [Then("both reset requests were accepted")]
    public void ResetRequestsAccepted()
    {
        _world.ResetResults.Should().NotBeEmpty();
        _world.ResetResults.Should().OnlyContain(result => result.IsSuccess);
    }

    [Then("one reset email is sent to {string}")]
    public void OneResetEmailIsSent(string email)
    {
        EmailMessage message = _world.Emails.Should().ContainSingle().Subject;
        message.To.Should().Be(email);
        message.Subject.Should().Be("Reset your Yala password");
        message.Text.Should().Contain(AuthWorld.PublicUrl + "/reset-password?token=");
        message.Text.Should().Contain("You asked to reset your Yala password.");
        message.Text.Should().NotContain("<html");
    }

    [Then("the number of reset emails is {int}")]
    public void ResetEmailCount(int count)
    {
        _world.Emails.Should().HaveCount(count);
    }

    [Then("the reset succeeds")]
    public void ResetSucceeds()
    {
        _world.LastReset.Should().NotBeNull();
        _world.LastReset!.IsSuccess.Should().BeTrue();
    }

    [Then("the reset fails because the link is invalid")]
    public void ResetLinkInvalid()
    {
        _world.LastReset!.Error.Should().Be(AuthErrors.InvalidResetToken);
    }

    [Then("the reset request fails because email is not configured")]
    public void EmailIsNotConfigured()
    {
        _world.LastReset!.Error.Should().Be(AuthErrors.EmailNotConfigured);
    }

    private static string ReadToken(string text)
    {
        int start = text.IndexOf("https://", StringComparison.Ordinal);
        start.Should().BeGreaterThanOrEqualTo(0);
        int end = text.IndexOfAny(['\r', '\n', ' '], start);
        string url = end < 0 ? text[start..] : text[start..end];
        const string marker = "token=";
        int tokenIndex = url.IndexOf(marker, StringComparison.Ordinal);
        tokenIndex.Should().BeGreaterThanOrEqualTo(0);
        return Uri.UnescapeDataString(url[(tokenIndex + marker.Length)..]);
    }
}

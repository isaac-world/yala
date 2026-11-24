using Reqnroll;

using Yala.Application.Auth;
using Yala.Application.Tests.Support;
using Yala.Domain.Common;
using Yala.Domain.Tracks;
using Yala.Domain.Users;

namespace Yala.Application.Tests.Features.Auth;

[Binding]
public sealed class AuthSteps
{
    private readonly AuthWorld _world;

    public AuthSteps(AuthWorld world)
    {
        _world = world;
    }

    [Given("registration is closed")]
    public void RegistrationIsClosed()
    {
        _world.AllowRegistration = false;
    }

    [Given("password reset email is unavailable")]
    public void PasswordResetEmailIsUnavailable()
    {
        _world.EmailAvailable = false;
    }

    [Given("a user {string} with password {string}")]
    [When("a user {string} with password {string}")]
    public async Task AUserExists(string email, string password)
    {
        await Register(email, password);
        _world.LastRegistration!.IsSuccess.Should().BeTrue(_world.LastRegistration.Error.Message);
    }

    [When("I register with email {string} and password {string}")]
    public async Task Register(string email, string password)
    {
        _world.LastRegistration = await _world.Auth.RegisterAsync(email, password, CancellationToken.None);
        if (_world.LastRegistration.IsSuccess)
        {
            _world.RememberSession(email.Trim().ToLowerInvariant(), _world.LastRegistration.GetValueOrThrow());
        }
    }

    [Given("I sign in as {string} with password {string}")]
    [When("I sign in as {string} with password {string}")]
    public async Task SignIn(string email, string password)
    {
        Result<AuthTokens> result = await _world.Auth.LoginAsync(email, password, CancellationToken.None);
        if (result.IsSuccess)
        {
            _world.RememberSession(email.Trim().ToLowerInvariant(), result.GetValueOrThrow());
            return;
        }

        _world.SignInErrors.Add(result.Error);
    }

    [When("I refresh the first session")]
    public async Task RefreshTheFirstSession()
    {
        AuthSession session = _world.Sessions[0];
        string previous = session.RefreshToken;
        Result<AuthTokens> result = await _world.Auth.RefreshAsync(previous, CancellationToken.None);
        result.IsSuccess.Should().BeTrue(result.Error.Message);
        AuthTokens tokens = result.GetValueOrThrow();
        session.PreviousRefreshToken = previous;
        session.RefreshToken = tokens.RefreshToken;
        session.AccessToken = tokens.AccessToken;
    }

    [When("I present the previous refresh token of the first session")]
    public async Task PresentThePreviousRefreshToken()
    {
        Result<AuthTokens> result = await _world.Auth.RefreshAsync(
            _world.Sessions[0].PreviousRefreshToken,
            CancellationToken.None);
        result.IsFailure.Should().BeTrue();
    }

    [When("I change the password on the first session from {string} to {string}")]
    public async Task ChangePassword(string currentPassword, string newPassword)
    {
        AuthSession session = _world.Sessions[0];
        User user = _world.Store.Users.Single(item => item.Email.Value == session.Email.Trim().ToLowerInvariant());
        Result<AuthTokens> result = await _world.Auth.ChangePasswordAsync(
            user.Id,
            currentPassword,
            newPassword,
            CancellationToken.None);
        result.IsSuccess.Should().BeTrue(result.Error.Message);
        AuthTokens tokens = result.GetValueOrThrow();
        session.PreviousRefreshToken = session.RefreshToken;
        session.RefreshToken = tokens.RefreshToken;
        session.AccessToken = tokens.AccessToken;
    }

    [When("the clock moves forward {int} hours")]
    [Given("the clock moves forward {int} hours")]
    public void MoveTheClock(int hours)
    {
        _world.Time.UtcNow = _world.Time.UtcNow.AddHours(hours);
    }

    [Then("the registration succeeds")]
    public void RegistrationSucceeds()
    {
        _world.LastRegistration.Should().NotBeNull();
        _world.LastRegistration!.IsSuccess.Should().BeTrue();
    }

    [Then("the registration fails because the email is taken")]
    public void RegistrationEmailTaken()
    {
        _world.LastRegistration!.Error.Should().Be(AuthErrors.EmailTaken);
    }

    [Then("the registration fails because registration is closed")]
    public void RegistrationClosed()
    {
        _world.LastRegistration!.Error.Should().Be(AuthErrors.RegistrationClosed);
    }

    [Then("I am signed in")]
    public void IAmSignedIn()
    {
        AuthSession session = _world.Sessions.Should().NotBeEmpty().And.Subject.Last();
        session.AccessToken.Should().NotBeNullOrWhiteSpace();
        session.RefreshToken.Should().NotBeNullOrWhiteSpace();
    }

    [Then("the default track is named {string}")]
    public void DefaultTrackIsNamed(string name)
    {
        User user = _world.Store.Users.Should().ContainSingle().Subject;
        Track track = _world.Store.Tracks.Should().ContainSingle().Subject;
        track.UserId.Should().Be(user.Id);
        track.Name.Should().Be(name);
        track.IsDefault.Should().BeTrue();
        track.Position.Should().Be(Track.DefaultPosition);
    }

    [Then("the sign-in succeeds")]
    public void SignInSucceeds()
    {
        _world.SignInErrors.Should().BeEmpty();
        _world.Sessions.Should().NotBeEmpty();
    }

    [Then("both sign-in attempts failed with the same error")]
    public void BothSignInsFailedTheSameWay()
    {
        _world.SignInErrors.Should().HaveCount(2);
        _world.SignInErrors[0].Should().Be(AuthErrors.InvalidCredentials);
        _world.SignInErrors[1].Should().Be(_world.SignInErrors[0]);
    }

    [Then("the first session has a new refresh token")]
    public void FirstSessionHasANewRefreshToken()
    {
        AuthSession session = _world.Sessions[0];
        session.PreviousRefreshToken.Should().NotBeNullOrWhiteSpace();
        session.RefreshToken.Should().NotBe(session.PreviousRefreshToken);
        _world.Store.IsRefreshActive(session.RefreshToken, _world.Time.UtcNow).Should().BeTrue();
        _world.Store.IsRefreshActive(session.PreviousRefreshToken, _world.Time.UtcNow).Should().BeFalse();
    }

    [Then("the other session is still signed in")]
    public void OtherSessionIsStillSignedIn()
    {
        _world.Store.IsRefreshActive(_world.Sessions[1].RefreshToken, _world.Time.UtcNow).Should().BeTrue();
    }

    [Then("every session for that user is revoked")]
    public void EverySessionIsRevoked()
    {
        _world.Store.RefreshTokens.Should().NotBeEmpty();
        _world.Store.RefreshTokens.Should().OnlyContain(token => !token.IsActive(_world.Time.UtcNow));
    }

    [Then("the first session has new tokens")]
    public void FirstSessionHasNewTokens()
    {
        AuthSession session = _world.Sessions[0];
        session.AccessToken.Should().NotBeNullOrWhiteSpace();
        session.RefreshToken.Should().NotBe(session.PreviousRefreshToken);
        _world.Store.IsRefreshActive(session.RefreshToken, _world.Time.UtcNow).Should().BeTrue();
    }

    [Then("the other session is revoked")]
    public void OtherSessionIsRevoked()
    {
        _world.Store.IsRefreshActive(_world.Sessions[1].RefreshToken, _world.Time.UtcNow).Should().BeFalse();
    }

    [Then("I can sign in as {string} with password {string}")]
    public async Task ICanSignIn(string email, string password)
    {
        Result<AuthTokens> result = await _world.Auth.LoginAsync(email, password, CancellationToken.None);
        result.IsSuccess.Should().BeTrue(result.IsFailure ? result.Error.Message : string.Empty);
    }
}

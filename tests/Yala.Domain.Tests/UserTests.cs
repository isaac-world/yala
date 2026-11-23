using Yala.Domain.Users;

namespace Yala.Domain.Tests;

public sealed class UserTests
{
    private static readonly DateTimeOffset CreatedAt = new(2026, 11, 23, 12, 0, 0, TimeSpan.Zero);

    [Fact]
    public void Create_ValidValues_AssignsIdEmailHashAndTime()
    {
        EmailAddress email = EmailAddress.Create("Ada@Example.com").GetValueOrThrow();

        User user = User.Create(email, "hashed-password", CreatedAt);

        user.Id.Version.Should().Be(7);
        user.Email.Should().Be(email);
        user.PasswordHash.Should().Be("hashed-password");
        user.CreatedAt.Should().Be(CreatedAt);
    }

    [Fact]
    public void ChangePassword_NewHash_ReplacesTheStoredHash()
    {
        User user = User.Create(EmailAddress.Create("ada@example.com").GetValueOrThrow(), "old-hash", CreatedAt);

        user.ChangePassword("new-hash");

        user.PasswordHash.Should().Be("new-hash");
    }

    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData("   ")]
    public void Create_MissingHash_Throws(string? hash)
    {
        EmailAddress email = EmailAddress.Create("ada@example.com").GetValueOrThrow();

        Action act = () => User.Create(email, hash!, CreatedAt);

        act.Should().Throw<ArgumentException>();
    }

    [Fact]
    public void Create_DefaultTime_Throws()
    {
        EmailAddress email = EmailAddress.Create("ada@example.com").GetValueOrThrow();

        Action act = () => User.Create(email, "hashed-password", default);

        act.Should().Throw<ArgumentException>();
    }

    [Fact]
    public void ChangePassword_MissingHash_Throws()
    {
        User user = User.Create(EmailAddress.Create("ada@example.com").GetValueOrThrow(), "old-hash", CreatedAt);

        Action act = () => user.ChangePassword(" ");

        act.Should().Throw<ArgumentException>();
        user.PasswordHash.Should().Be("old-hash");
    }
}

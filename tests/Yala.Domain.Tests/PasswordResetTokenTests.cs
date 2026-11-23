using Yala.Domain.Sessions;

namespace Yala.Domain.Tests;

public sealed class PasswordResetTokenTests
{
    private static readonly DateTimeOffset Now = new(2026, 11, 23, 12, 0, 0, TimeSpan.Zero);

    [Fact]
    public void Issue_ValidValues_IsUsableUntilExpiry()
    {
        Guid userId = Guid.CreateVersion7();
        DateTimeOffset expiresAt = Now.AddHours(1);

        PasswordResetToken token = PasswordResetToken.Issue(userId, "hash", expiresAt);

        token.Id.Version.Should().Be(7);
        token.UserId.Should().Be(userId);
        token.TokenHash.Should().Be("hash");
        token.UsedAt.Should().BeNull();
        token.IsUsable(expiresAt.AddTicks(-1)).Should().BeTrue();
        token.IsUsable(expiresAt).Should().BeFalse();
    }

    [Fact]
    public void MarkUsed_UsableToken_CanBeMarkedOnce()
    {
        PasswordResetToken token = PasswordResetToken.Issue(Guid.CreateVersion7(), "hash", Now.AddHours(1));

        token.MarkUsed(Now);

        token.UsedAt.Should().Be(Now);
        token.IsUsable(Now).Should().BeFalse();
        Action again = () => token.MarkUsed(Now.AddMinutes(1));
        again.Should().Throw<InvalidOperationException>();
    }

    [Fact]
    public void Issue_MissingUserOrHashOrExpiry_Throws()
    {
        Action missingUser = () => PasswordResetToken.Issue(Guid.Empty, "hash", Now);
        Action missingHash = () => PasswordResetToken.Issue(Guid.CreateVersion7(), "", Now);
        Action missingExpiry = () => PasswordResetToken.Issue(Guid.CreateVersion7(), "hash", default);

        missingUser.Should().Throw<ArgumentException>();
        missingHash.Should().Throw<ArgumentException>();
        missingExpiry.Should().Throw<ArgumentException>();
    }
}

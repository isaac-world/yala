using Yala.Domain.Sessions;

namespace Yala.Domain.Tests;

public sealed class RefreshTokenTests
{
    private static readonly DateTimeOffset Now = new(2026, 11, 23, 12, 0, 0, TimeSpan.Zero);

    [Fact]
    public void Issue_ValidValues_IsActiveUntilExpiry()
    {
        Guid userId = Guid.CreateVersion7();
        DateTimeOffset expiresAt = Now.AddDays(30);

        RefreshToken token = RefreshToken.Issue(userId, "hash", expiresAt);

        token.Id.Version.Should().Be(7);
        token.UserId.Should().Be(userId);
        token.TokenHash.Should().Be("hash");
        token.ExpiresAt.Should().Be(expiresAt);
        token.RevokedAt.Should().BeNull();
        token.ReplacedByTokenId.Should().BeNull();
        token.WasRotated.Should().BeFalse();
        token.IsActive(expiresAt.AddTicks(-1)).Should().BeTrue();
        token.IsActive(expiresAt).Should().BeFalse();
    }

    [Fact]
    public void Revoke_ActiveToken_SetsRevokedAtOnce()
    {
        RefreshToken token = RefreshToken.Issue(Guid.CreateVersion7(), "hash", Now.AddDays(1));

        token.Revoke(Now);
        token.Revoke(Now.AddMinutes(5));

        token.RevokedAt.Should().Be(Now);
        token.IsActive(Now).Should().BeFalse();
    }

    [Fact]
    public void ReplaceWith_NewToken_RevokesAndPointsAtTheReplacement()
    {
        RefreshToken token = RefreshToken.Issue(Guid.CreateVersion7(), "hash", Now.AddDays(1));
        Guid replacement = Guid.CreateVersion7();

        token.ReplaceWith(replacement, Now);

        token.WasRotated.Should().BeTrue();
        token.ReplacedByTokenId.Should().Be(replacement);
        token.RevokedAt.Should().Be(Now);
    }

    [Fact]
    public void ReplaceWith_AlreadyRotated_Throws()
    {
        RefreshToken token = RefreshToken.Issue(Guid.CreateVersion7(), "hash", Now.AddDays(1));
        token.ReplaceWith(Guid.CreateVersion7(), Now);

        Action act = () => token.ReplaceWith(Guid.CreateVersion7(), Now.AddMinutes(1));

        act.Should().Throw<InvalidOperationException>();
    }

    [Fact]
    public void Issue_MissingUserOrHashOrExpiry_Throws()
    {
        Action missingUser = () => RefreshToken.Issue(Guid.Empty, "hash", Now);
        Action missingHash = () => RefreshToken.Issue(Guid.CreateVersion7(), " ", Now);
        Action missingExpiry = () => RefreshToken.Issue(Guid.CreateVersion7(), "hash", default);

        missingUser.Should().Throw<ArgumentException>();
        missingHash.Should().Throw<ArgumentException>();
        missingExpiry.Should().Throw<ArgumentException>();
    }

    [Fact]
    public void ReplaceWith_EmptyId_Throws()
    {
        RefreshToken token = RefreshToken.Issue(Guid.CreateVersion7(), "hash", Now.AddDays(1));

        Action act = () => token.ReplaceWith(Guid.Empty, Now);

        act.Should().Throw<ArgumentException>();
    }
}

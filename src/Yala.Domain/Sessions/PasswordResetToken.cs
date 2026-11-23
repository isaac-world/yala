namespace Yala.Domain.Sessions;

public sealed class PasswordResetToken
{
    private PasswordResetToken()
    {
        TokenHash = null!;
    }

    private PasswordResetToken(Guid id, Guid userId, string tokenHash, DateTimeOffset expiresAt)
    {
        Id = id;
        UserId = userId;
        TokenHash = tokenHash;
        ExpiresAt = expiresAt;
    }

    public Guid Id { get; private set; }

    public Guid UserId { get; private set; }

    public string TokenHash { get; private set; }

    public DateTimeOffset ExpiresAt { get; private set; }

    public DateTimeOffset? UsedAt { get; private set; }

    public static PasswordResetToken Issue(Guid userId, string tokenHash, DateTimeOffset expiresAt)
    {
        if (userId == Guid.Empty)
        {
            throw new ArgumentException("A user id is required.", nameof(userId));
        }

        if (string.IsNullOrWhiteSpace(tokenHash))
        {
            throw new ArgumentException("A token hash is required.", nameof(tokenHash));
        }

        if (expiresAt == default)
        {
            throw new ArgumentException("An expiry is required.", nameof(expiresAt));
        }

        return new PasswordResetToken(Guid.CreateVersion7(), userId, tokenHash, expiresAt);
    }

    public bool IsUsable(DateTimeOffset now)
    {
        return UsedAt is null && ExpiresAt > now;
    }

    public void MarkUsed(DateTimeOffset now)
    {
        if (UsedAt is not null)
        {
            throw new InvalidOperationException("This reset token was already used.");
        }

        UsedAt = now;
    }
}

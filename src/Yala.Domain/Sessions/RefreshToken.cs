namespace Yala.Domain.Sessions;

public sealed class RefreshToken
{
    private RefreshToken()
    {
        TokenHash = null!;
    }

    private RefreshToken(Guid id, Guid userId, string tokenHash, DateTimeOffset expiresAt)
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

    public DateTimeOffset? RevokedAt { get; private set; }

    public Guid? ReplacedByTokenId { get; private set; }

    public bool WasRotated => ReplacedByTokenId is not null;

    public static RefreshToken Issue(Guid userId, string tokenHash, DateTimeOffset expiresAt)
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

        return new RefreshToken(Guid.CreateVersion7(), userId, tokenHash, expiresAt);
    }

    public bool IsActive(DateTimeOffset now)
    {
        return RevokedAt is null && ExpiresAt > now;
    }

    public void Revoke(DateTimeOffset now)
    {
        if (RevokedAt is null)
        {
            RevokedAt = now;
        }
    }

    public void ReplaceWith(Guid newTokenId, DateTimeOffset now)
    {
        if (newTokenId == Guid.Empty)
        {
            throw new ArgumentException("A replacement token id is required.", nameof(newTokenId));
        }

        if (WasRotated)
        {
            throw new InvalidOperationException("This refresh token was already rotated.");
        }

        ReplacedByTokenId = newTokenId;
        Revoke(now);
    }
}

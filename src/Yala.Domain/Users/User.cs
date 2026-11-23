namespace Yala.Domain.Users;

public sealed class User
{
    private User()
    {
        EmailValue = null!;
        PasswordHash = null!;
    }

    private User(Guid id, EmailAddress email, string passwordHash, DateTimeOffset createdAt)
    {
        Id = id;
        EmailValue = email.Value;
        PasswordHash = passwordHash;
        CreatedAt = createdAt;
    }

    public Guid Id { get; private set; }

    public EmailAddress Email => EmailAddress.FromPersisted(EmailValue);

    internal string EmailValue { get; private set; }

    public string PasswordHash { get; private set; }

    public DateTimeOffset CreatedAt { get; private set; }

    public static User Create(EmailAddress email, string passwordHash, DateTimeOffset createdAt)
    {
        ArgumentNullException.ThrowIfNull(email);
        if (string.IsNullOrWhiteSpace(passwordHash))
        {
            throw new ArgumentException("A password hash is required.", nameof(passwordHash));
        }

        if (createdAt == default)
        {
            throw new ArgumentException("A creation time is required.", nameof(createdAt));
        }

        return new User(Guid.CreateVersion7(), email, passwordHash, createdAt);
    }

    public void ChangePassword(string passwordHash)
    {
        if (string.IsNullOrWhiteSpace(passwordHash))
        {
            throw new ArgumentException("A password hash is required.", nameof(passwordHash));
        }

        PasswordHash = passwordHash;
    }
}

namespace Yala.Domain.Tracks;

public sealed class Track
{
    public const string DefaultName = "My Track";

    public const int DefaultPosition = 0;

    private Track()
    {
        Name = null!;
    }

    private Track(Guid id, Guid userId, string name, int position, bool isDefault)
    {
        if (name.Length is < 1 or > 100)
        {
            throw new ArgumentException("A track name must be 1 to 100 characters.", nameof(name));
        }

        Id = id;
        UserId = userId;
        Name = name;
        Position = position;
        IsDefault = isDefault;
    }

    public Guid Id { get; private set; }

    public Guid UserId { get; private set; }

    public string Name { get; private set; }

    public int Position { get; private set; }

    public bool IsDefault { get; private set; }

    public static Track CreateDefault(Guid userId)
    {
        if (userId == Guid.Empty)
        {
            throw new ArgumentException("A user id is required.", nameof(userId));
        }

        return new Track(Guid.CreateVersion7(), userId, DefaultName, DefaultPosition, isDefault: true);
    }
}

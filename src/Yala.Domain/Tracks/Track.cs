using Yala.Domain.Common;

namespace Yala.Domain.Tracks;

public sealed class Track
{
    public const string DefaultName = "My Track";

    public const int DefaultPosition = 0;

    public const int MaxNameLength = 100;

    private Track()
    {
        Name = null!;
    }

    private Track(Guid id, Guid userId, string name, int position, bool isDefault)
    {
        if (name.Length is < 1 or > MaxNameLength)
        {
            throw new ArgumentException("A track name must be 1 to 100 characters.", nameof(name));
        }

        if (position < 0)
        {
            throw new ArgumentOutOfRangeException(nameof(position), "A track position cannot be negative.");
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

    public static Result<string> NormalizeName(string? name)
    {
        if (string.IsNullOrWhiteSpace(name))
        {
            return Result<string>.Failure(TrackErrors.InvalidName);
        }

        string trimmed = name.Trim();
        if (trimmed.Length > MaxNameLength)
        {
            return Result<string>.Failure(TrackErrors.InvalidName);
        }

        return Result<string>.Success(trimmed);
    }

    public Result Rename(string? name)
    {
        Result<string> normalized = NormalizeName(name);
        if (normalized.IsFailure)
        {
            return normalized;
        }

        Name = normalized.GetValueOrThrow();
        return Result.Success();
    }

    internal static Track Create(Guid userId, string name, int position, bool isDefault)
    {
        if (userId == Guid.Empty)
        {
            throw new ArgumentException("A user id is required.", nameof(userId));
        }

        return new Track(Guid.CreateVersion7(), userId, name, position, isDefault);
    }

    internal void MarkDefault()
    {
        IsDefault = true;
    }

    internal void ClearDefault()
    {
        IsDefault = false;
    }

    internal void MoveTo(int position)
    {
        if (position < 0)
        {
            throw new ArgumentOutOfRangeException(nameof(position), "A track position cannot be negative.");
        }

        Position = position;
    }
}

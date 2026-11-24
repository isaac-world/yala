using Yala.Domain.Common;

namespace Yala.Domain.Tracks;

public sealed class LogType
{
    public const int MaxNameLength = 100;

    private LogType()
    {
        Name = null!;
        ColorKey = null!;
    }

    private LogType(
        Guid id,
        Guid trackId,
        string name,
        string colorKey,
        IconKind iconKind,
        string? iconValue,
        int position,
        bool trackStreaks)
    {
        if (name.Length is < 1 or > MaxNameLength)
        {
            throw new ArgumentException("A log type name must be 1 to 100 characters.", nameof(name));
        }

        if (position < 0)
        {
            throw new ArgumentOutOfRangeException(nameof(position), "A log type position cannot be negative.");
        }

        Id = id;
        TrackId = trackId;
        Name = name;
        ColorKey = colorKey;
        IconKind = iconKind;
        IconValue = iconValue;
        Position = position;
        TrackStreaks = trackStreaks;
    }

    public Guid Id { get; private set; }

    public Guid TrackId { get; private set; }

    public string Name { get; private set; }

    internal string ColorKey { get; private set; }

    public LogTypeColor Color => LogTypeColor.FromPersisted(ColorKey);

    public IconKind IconKind { get; private set; }

    public string? IconValue { get; private set; }

    public LogTypeIcon Icon => LogTypeIcon.FromPersisted(IconKind, IconValue);

    public int Position { get; private set; }

    /// <summary>
    /// When false, current and longest streaks are left empty. Count, last date, and days since stay.
    /// </summary>
    public bool TrackStreaks { get; private set; }

    public static Result<string> NormalizeName(string? name)
    {
        if (string.IsNullOrWhiteSpace(name))
        {
            return Result<string>.Failure(LogTypeErrors.InvalidName);
        }

        string trimmed = name.Trim();
        if (trimmed.Length > MaxNameLength)
        {
            return Result<string>.Failure(LogTypeErrors.InvalidName);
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

    public Result Recolor(string? color)
    {
        Result<LogTypeColor> parsed = LogTypeColor.Create(color);
        if (parsed.IsFailure)
        {
            return parsed;
        }

        ColorKey = parsed.GetValueOrThrow().Key;
        return Result.Success();
    }

    public Result ChangeIcon(string? kind, string? value)
    {
        Result<LogTypeIcon> parsed = LogTypeIcon.Create(kind, value);
        if (parsed.IsFailure)
        {
            return parsed;
        }

        LogTypeIcon icon = parsed.GetValueOrThrow();
        IconKind = icon.Kind;
        IconValue = icon.Value;
        return Result.Success();
    }

    public void SetTrackStreaks(bool trackStreaks)
    {
        TrackStreaks = trackStreaks;
    }

    internal static LogType Create(
        Guid trackId,
        string name,
        LogTypeColor color,
        LogTypeIcon icon,
        int position,
        bool trackStreaks = true)
    {
        ArgumentNullException.ThrowIfNull(color);
        ArgumentNullException.ThrowIfNull(icon);
        if (trackId == Guid.Empty)
        {
            throw new ArgumentException("A track id is required.", nameof(trackId));
        }

        return new LogType(
            Guid.CreateVersion7(),
            trackId,
            name,
            color.Key,
            icon.Kind,
            icon.Value,
            position,
            trackStreaks);
    }

    internal void MoveTo(int position)
    {
        if (position < 0)
        {
            throw new ArgumentOutOfRangeException(nameof(position), "A log type position cannot be negative.");
        }

        Position = position;
    }
}

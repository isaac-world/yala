namespace Yala.Application.Tracks;

public sealed record TrackDetails(
    Guid Id,
    string Name,
    int Position,
    bool IsDefault,
    int LogTypeCount,
    int EntryCount);

public sealed record LogTypeDetails(
    Guid Id,
    Guid TrackId,
    string Name,
    string Color,
    string IconKind,
    string? IconValue,
    int Position,
    bool TrackStreaks,
    int EntryCount);

namespace Yala.Application.Statistics;

public sealed record TrackStats(
    Guid? TrackId,
    string Period,
    DateOnly? Start,
    DateOnly? End,
    IReadOnlyList<StatsItem> LogTypes);

public sealed record StatsItem(
    Guid Id,
    string Name,
    string Color,
    string IconKind,
    string? IconValue,
    bool TrackStreaks,
    int Count,
    DateOnly? LastDate,
    int? DaysSinceLast,
    int? CurrentStreak,
    int? LongestStreak,
    Guid TrackId,
    string TrackName);

public sealed record LogTypeDateCount(Guid LogTypeId, DateOnly Date, int Count);

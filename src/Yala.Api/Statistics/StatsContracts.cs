using System.ComponentModel;

using Microsoft.AspNetCore.Mvc;

namespace Yala.Api.Statistics;

public sealed record GetStatsRequest(
    [property: Description("Track to summarize.")] Guid? TrackId,
    [property: Description("month, year, or all. Defaults to month.")] string? Period,
    [property: FromQuery(Name = "ref")]
    [property: Description("Calendar date that selects the month or year. Defaults to today.")]
    string? Reference,
    [property: Description("The client's calendar date, YYYY-MM-DD. Required. The server does not apply a time zone.")]
    string? Today);

public sealed record StatsResponse(
    Guid TrackId,
    string Period,
    DateOnly? Start,
    DateOnly? End,
    IReadOnlyList<StatsLogTypeResponse> LogTypes);

public sealed record StatsLogTypeResponse(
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
    int? LongestStreak);

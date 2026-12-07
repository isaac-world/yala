using System.ComponentModel;

using Microsoft.AspNetCore.Mvc;

namespace Yala.Api.Statistics;

public sealed record GetStatsRequest(
    [property: FromQuery(Name = "trackId")]
    [property: Description("Tracks to summarize. Repeat it to combine those tracks. Omit it to include every log type the signed-in user owns. One value keeps that track.")] Guid[]? TrackIds,
    [property: FromQuery(Name = "period")]
    [property: Description("month, year, or all. Defaults to month.")] string? Period,
    [property: FromQuery(Name = "ref")]
    [property: Description("Calendar date that selects the month or year. Defaults to today.")]
    string? Reference,
    [property: FromQuery(Name = "today")]
    [property: Description("The client's calendar date, YYYY-MM-DD. Required. The server does not apply a time zone.")]
    string? Today);

public sealed record StatsResponse(
    [property: Description("The requested track when exactly one trackId was sent. Null when the query covers every track or a checked subset.")] Guid? TrackId,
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
    int? LongestStreak,
    [property: Description("The track this log type belongs to.")] Guid TrackId,
    [property: Description("The name of that track.")] string TrackName);

using Yala.Application.Tracks;
using Yala.Domain.Common;
using Yala.Domain.Statistics;
using Yala.Domain.Tracks;

namespace Yala.Application.Statistics;

public sealed class StatsService : IStatsService
{
    private readonly ITrackRepository _tracks;
    private readonly ILogTypeRepository _logTypes;
    private readonly ILogTypeDateReader _dates;

    public StatsService(ITrackRepository tracks, ILogTypeRepository logTypes, ILogTypeDateReader dates)
    {
        _tracks = tracks;
        _logTypes = logTypes;
        _dates = dates;
    }

    public async Task<Result<TrackStats>> GetAsync(
        Guid userId,
        IReadOnlyCollection<Guid>? trackIds,
        string? period,
        string? reference,
        string? today,
        CancellationToken cancellationToken)
    {
        if (!CalendarDate.TryParse(today, out DateOnly todayDate))
        {
            return Result<TrackStats>.Failure(StatisticsErrors.InvalidDate);
        }

        DateOnly referenceDate = todayDate;
        if (!string.IsNullOrWhiteSpace(reference) && !CalendarDate.TryParse(reference, out referenceDate))
        {
            return Result<TrackStats>.Failure(StatisticsErrors.InvalidDate);
        }

        if (!StatsPeriodNames.TryParse(period, out StatsPeriod parsed))
        {
            return Result<TrackStats>.Failure(StatisticsErrors.InvalidPeriod);
        }

        StatsWindow window = StatsWindow.For(parsed, referenceDate);
        Result<Selection> selection = await TrackSelection.ResolveAsync(_tracks, userId, trackIds, cancellationToken);
        if (selection.IsFailure)
        {
            return Result<TrackStats>.Failure(selection.Error);
        }

        Selection chosen = selection.GetValueOrThrow();
        if (chosen.RestrictsTracks && chosen.Tracks.Count == 1)
        {
            Track track = chosen.Tracks[0];
            IReadOnlyList<LogType> logTypes = await _logTypes.ListByTrackAsync(userId, track.Id, cancellationToken);
            IReadOnlyList<LogTypeDateCount> rows = await _dates.ListByTrackAsync(userId, track.Id, cancellationToken);
            return Result<TrackStats>.Success(Build(
                track.Id,
                parsed,
                window,
                todayDate,
                logTypes,
                rows,
                new Dictionary<Guid, Track> { [track.Id] = track }));
        }

        IReadOnlyList<LogType> owned = await _logTypes.ListByUserAsync(userId, cancellationToken);
        if (chosen.RestrictsTracks)
        {
            HashSet<Guid> ids = chosen.Tracks.Select(track => track.Id).ToHashSet();
            owned = owned.Where(logType => ids.Contains(logType.TrackId)).ToList();
        }

        IReadOnlyList<LogTypeDateCount> rowsForUser = await _dates.ListByUserAsync(userId, cancellationToken);
        Dictionary<Guid, Track> byId = chosen.Tracks.ToDictionary(track => track.Id);
        return Result<TrackStats>.Success(Build(chosen.RequestedTrackId, parsed, window, todayDate, owned, rowsForUser, byId));
    }

    private static TrackStats Build(
        Guid? trackId,
        StatsPeriod period,
        StatsWindow window,
        DateOnly today,
        IReadOnlyList<LogType> logTypes,
        IReadOnlyList<LogTypeDateCount> rows,
        IReadOnlyDictionary<Guid, Track> tracks)
    {
        Dictionary<Guid, List<EntryDateCount>> byLogType = Group(rows);
        List<StatsItem> items = [];
        foreach (LogType logType in logTypes)
        {
            Track track = tracks[logType.TrackId];
            IReadOnlyList<EntryDateCount> dates = byLogType.TryGetValue(logType.Id, out List<EntryDateCount>? found)
                ? found
                : [];
            LogTypeSummary summary = LogTypeStatistics.Calculate(dates, window, today, logType.TrackStreaks);
            items.Add(new StatsItem(
                logType.Id,
                logType.Name,
                logType.Color.Key,
                IconKindNames.ToWire(logType.IconKind),
                logType.IconValue,
                logType.TrackStreaks,
                summary.Count,
                summary.LastDate,
                summary.DaysSinceLast,
                summary.CurrentStreak,
                summary.LongestStreak,
                track.Id,
                track.Name));
        }

        return new TrackStats(
            trackId,
            StatsPeriodNames.ToWire(period),
            window.Start,
            window.End,
            items);
    }

    private static Dictionary<Guid, List<EntryDateCount>> Group(IReadOnlyList<LogTypeDateCount> rows)
    {
        Dictionary<Guid, List<EntryDateCount>> byLogType = [];
        foreach (LogTypeDateCount row in rows)
        {
            if (!byLogType.TryGetValue(row.LogTypeId, out List<EntryDateCount>? dates))
            {
                dates = [];
                byLogType[row.LogTypeId] = dates;
            }

            dates.Add(new EntryDateCount(row.Date, row.Count));
        }

        return byLogType;
    }
}

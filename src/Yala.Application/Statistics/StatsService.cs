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
        Guid trackId,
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

        if (await _tracks.FindByIdAsync(userId, trackId, cancellationToken) is null)
        {
            return Result<TrackStats>.Failure(TrackErrors.NotFound);
        }

        StatsWindow window = StatsWindow.For(parsed, referenceDate);
        IReadOnlyList<LogType> logTypes = await _logTypes.ListByTrackAsync(userId, trackId, cancellationToken);
        IReadOnlyList<LogTypeDateCount> rows = await _dates.ListByTrackAsync(userId, trackId, cancellationToken);
        Dictionary<Guid, List<EntryDateCount>> byLogType = Group(rows);

        List<StatsItem> items = [];
        foreach (LogType logType in logTypes)
        {
            IReadOnlyList<EntryDateCount> dates = byLogType.TryGetValue(logType.Id, out List<EntryDateCount>? found)
                ? found
                : [];
            LogTypeSummary summary = LogTypeStatistics.Calculate(dates, window, todayDate, logType.TrackStreaks);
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
                summary.LongestStreak));
        }

        return Result<TrackStats>.Success(new TrackStats(
            trackId,
            StatsPeriodNames.ToWire(parsed),
            window.Start,
            window.End,
            items));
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

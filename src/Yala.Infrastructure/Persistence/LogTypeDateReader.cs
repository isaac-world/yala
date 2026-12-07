using Microsoft.EntityFrameworkCore;

using Yala.Application.Statistics;

namespace Yala.Infrastructure.Persistence;

public sealed class LogTypeDateReader : ILogTypeDateReader
{
    private readonly YalaDbContext _database;

    public LogTypeDateReader(YalaDbContext database)
    {
        _database = database;
    }

    public async Task<IReadOnlyList<LogTypeDateCount>> ListByTrackAsync(
        Guid userId,
        Guid trackId,
        CancellationToken cancellationToken)
    {
        // One grouped query for the track. Streaks need every date; the count needs every entry on that date.
        List<LogTypeDateCount> rows = await (
            from entry in _database.Entries
            join logType in _database.LogTypes on entry.LogTypeId equals logType.Id
            join track in _database.Tracks on logType.TrackId equals track.Id
            where track.UserId == userId && track.Id == trackId
            group entry by new { entry.LogTypeId, entry.Date } into days
            select new LogTypeDateCount(days.Key.LogTypeId, days.Key.Date, days.Count()))
            .ToListAsync(cancellationToken);

        return rows;
    }

    public async Task<IReadOnlyList<LogTypeDateCount>> ListByUserAsync(
        Guid userId,
        CancellationToken cancellationToken)
    {
        List<LogTypeDateCount> rows = await (
            from entry in _database.Entries
            join logType in _database.LogTypes on entry.LogTypeId equals logType.Id
            join track in _database.Tracks on logType.TrackId equals track.Id
            where track.UserId == userId
            group entry by new { entry.LogTypeId, entry.Date } into days
            select new LogTypeDateCount(days.Key.LogTypeId, days.Key.Date, days.Count()))
            .ToListAsync(cancellationToken);

        return rows;
    }
}

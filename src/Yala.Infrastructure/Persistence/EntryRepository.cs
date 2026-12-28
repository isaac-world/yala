using Microsoft.EntityFrameworkCore;

using Yala.Application.Entries;
using Yala.Application.Tracks;
using Yala.Domain.Entries;

namespace Yala.Infrastructure.Persistence;

public sealed class EntryRepository : IEntryRepository
{
    private readonly YalaDbContext _database;

    public EntryRepository(YalaDbContext database)
    {
        _database = database;
    }

    public async Task AddAsync(Entry entry, CancellationToken cancellationToken)
    {
        await _database.Entries.AddAsync(entry, cancellationToken);
    }

    public Task<Entry?> FindByIdAsync(Guid userId, Guid entryId, CancellationToken cancellationToken)
    {
        return (
            from entry in _database.Entries
            join logType in _database.LogTypes on entry.LogTypeId equals logType.Id
            join track in _database.Tracks on logType.TrackId equals track.Id
            where track.UserId == userId && entry.Id == entryId
            select entry).FirstOrDefaultAsync(cancellationToken);
    }

    public async Task<IReadOnlyList<TrackedEntry>> ListAsync(
        Guid userId,
        IReadOnlyCollection<Guid>? trackIds,
        Guid? logTypeId,
        DateOnly? from,
        DateOnly? to,
        CancellationToken cancellationToken)
    {
        DateOnly? start = from;
        DateOnly? end = to;
        Guid[]? trackFilter = trackIds is { Count: > 0 } ? trackIds.Distinct().ToArray() : null;
        Guid? typeFilter = logTypeId;
        var query =
            from entry in _database.Entries
            join logType in _database.LogTypes on entry.LogTypeId equals logType.Id
            join track in _database.Tracks on logType.TrackId equals track.Id
            where track.UserId == userId
                && (typeFilter == null || entry.LogTypeId == typeFilter)
                && (start == null || entry.Date >= start)
                && (end == null || entry.Date <= end)
            select new { entry, TrackId = track.Id };
        if (trackFilter is not null)
        {
            query = query.Where(row => trackFilter.Contains(row.TrackId));
        }

        List<EntryListRow> rows = await query
            .Select(row => new EntryListRow { Entry = row.entry, TrackId = row.TrackId })
            .ToListAsync(cancellationToken);

        // SQLite cannot ORDER BY a DateTimeOffset. Creation order is applied in memory after the query.
        return rows
            .OrderBy(row => row.Entry.Date)
            .ThenBy(row => row.Entry.CreatedAt)
            .ThenBy(row => row.Entry.Id)
            .Select(row => new TrackedEntry(row.Entry, row.TrackId))
            .ToList();
    }

    public async Task<IReadOnlyList<Entry>> ListByUserAsync(Guid userId, CancellationToken cancellationToken)
    {
        return await (
            from entry in _database.Entries.AsNoTracking()
            join logType in _database.LogTypes on entry.LogTypeId equals logType.Id
            join track in _database.Tracks on logType.TrackId equals track.Id
            where track.UserId == userId
            select entry).ToListAsync(cancellationToken);
    }

    public async Task<IReadOnlySet<DateOnly>> ListDatesWithLogTypeAsync(
        Guid userId,
        Guid logTypeId,
        DateOnly from,
        DateOnly to,
        CancellationToken cancellationToken)
    {
        DateOnly start = from;
        DateOnly end = to;
        List<DateOnly> dates = await (
            from entry in _database.Entries
            join logType in _database.LogTypes on entry.LogTypeId equals logType.Id
            join track in _database.Tracks on logType.TrackId equals track.Id
            where track.UserId == userId
                && entry.LogTypeId == logTypeId
                && entry.Date >= start
                && entry.Date <= end
            select entry.Date).ToListAsync(cancellationToken);
        return dates.ToHashSet();
    }

    public async Task<IReadOnlyList<Entry>> ListByRangeIdAsync(
        Guid userId,
        Guid rangeId,
        CancellationToken cancellationToken)
    {
        return await (
            from entry in _database.Entries
            join logType in _database.LogTypes on entry.LogTypeId equals logType.Id
            join track in _database.Tracks on logType.TrackId equals track.Id
            where track.UserId == userId && entry.RangeId == rangeId
            select entry).ToListAsync(cancellationToken);
    }

    public Task RemoveAsync(Entry entry, CancellationToken cancellationToken)
    {
        _database.Entries.Remove(entry);
        return Task.CompletedTask;
    }

    private sealed class EntryListRow
    {
        public Entry Entry { get; set; } = null!;

        public Guid TrackId { get; set; }
    }
}

public sealed class EntryCounter : IEntryCounter
{
    private readonly YalaDbContext _database;

    public EntryCounter(YalaDbContext database)
    {
        _database = database;
    }

    public async Task<IReadOnlyDictionary<Guid, int>> CountForTracksAsync(
        Guid userId,
        IReadOnlyCollection<Guid> trackIds,
        CancellationToken cancellationToken)
    {
        Dictionary<Guid, int> counts = Zeros(trackIds);
        if (counts.Count == 0)
        {
            return counts;
        }

        Guid[] ids = counts.Keys.ToArray();
        List<Guid> matched = await (
            from entry in _database.Entries
            join logType in _database.LogTypes on entry.LogTypeId equals logType.Id
            join track in _database.Tracks on logType.TrackId equals track.Id
            where track.UserId == userId && ids.Contains(track.Id)
            select track.Id).ToListAsync(cancellationToken);
        foreach (Guid trackId in matched)
        {
            counts[trackId]++;
        }

        return counts;
    }

    public async Task<IReadOnlyDictionary<Guid, int>> CountForLogTypesAsync(
        Guid userId,
        IReadOnlyCollection<Guid> logTypeIds,
        CancellationToken cancellationToken)
    {
        Dictionary<Guid, int> counts = Zeros(logTypeIds);
        if (counts.Count == 0)
        {
            return counts;
        }

        Guid[] ids = counts.Keys.ToArray();
        List<Guid> matched = await (
            from entry in _database.Entries
            join logType in _database.LogTypes on entry.LogTypeId equals logType.Id
            join track in _database.Tracks on logType.TrackId equals track.Id
            where track.UserId == userId && ids.Contains(logType.Id)
            select logType.Id).ToListAsync(cancellationToken);
        foreach (Guid logTypeId in matched)
        {
            counts[logTypeId]++;
        }

        return counts;
    }

    private static Dictionary<Guid, int> Zeros(IReadOnlyCollection<Guid> ids)
    {
        ArgumentNullException.ThrowIfNull(ids);
        Dictionary<Guid, int> counts = [];
        foreach (Guid id in ids)
        {
            counts[id] = 0;
        }

        return counts;
    }
}

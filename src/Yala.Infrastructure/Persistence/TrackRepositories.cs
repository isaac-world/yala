using Microsoft.EntityFrameworkCore;

using Yala.Application.Tracks;
using Yala.Domain.Tracks;

namespace Yala.Infrastructure.Persistence;

public sealed class TrackRepository : ITrackRepository
{
    private readonly YalaDbContext _database;

    public TrackRepository(YalaDbContext database)
    {
        _database = database;
    }

    public async Task AddAsync(Track track, CancellationToken cancellationToken)
    {
        await _database.Tracks.AddAsync(track, cancellationToken);
    }

    public Task<Track?> FindDefaultForUserAsync(Guid userId, CancellationToken cancellationToken)
    {
        return _database.Tracks.FirstOrDefaultAsync(
            track => track.UserId == userId && track.IsDefault,
            cancellationToken);
    }

    public async Task<IReadOnlyList<Track>> ListByUserAsync(Guid userId, CancellationToken cancellationToken)
    {
        return await _database.Tracks
            .Where(track => track.UserId == userId)
            .OrderBy(track => track.Position)
            .ThenBy(track => track.Id)
            .ToListAsync(cancellationToken);
    }

    public Task<Track?> FindByIdAsync(Guid userId, Guid trackId, CancellationToken cancellationToken)
    {
        return _database.Tracks.FirstOrDefaultAsync(
            track => track.UserId == userId && track.Id == trackId,
            cancellationToken);
    }

    public Task RemoveAsync(Track track, CancellationToken cancellationToken)
    {
        _database.Tracks.Remove(track);
        return Task.CompletedTask;
    }
}

public sealed class LogTypeRepository : ILogTypeRepository
{
    private readonly YalaDbContext _database;

    public LogTypeRepository(YalaDbContext database)
    {
        _database = database;
    }

    public async Task AddAsync(LogType logType, CancellationToken cancellationToken)
    {
        await _database.LogTypes.AddAsync(logType, cancellationToken);
    }

    public async Task<IReadOnlyList<LogType>> ListByTrackAsync(
        Guid userId,
        Guid trackId,
        CancellationToken cancellationToken)
    {
        return await (
            from logType in _database.LogTypes
            join track in _database.Tracks on logType.TrackId equals track.Id
            where track.UserId == userId && track.Id == trackId
            orderby logType.Position, logType.Id
            select logType).ToListAsync(cancellationToken);
    }

    public async Task<IReadOnlyList<LogType>> ListByUserAsync(Guid userId, CancellationToken cancellationToken)
    {
        return await (
            from logType in _database.LogTypes
            join track in _database.Tracks on logType.TrackId equals track.Id
            where track.UserId == userId
            orderby track.Position, track.Id, logType.Position, logType.Id
            select logType).ToListAsync(cancellationToken);
    }

    public Task<LogType?> FindByIdAsync(Guid userId, Guid logTypeId, CancellationToken cancellationToken)
    {
        return (
            from logType in _database.LogTypes
            join track in _database.Tracks on logType.TrackId equals track.Id
            where track.UserId == userId && logType.Id == logTypeId
            select logType).FirstOrDefaultAsync(cancellationToken);
    }

    public async Task<IReadOnlyDictionary<Guid, int>> CountByTracksAsync(
        Guid userId,
        IReadOnlyCollection<Guid> trackIds,
        CancellationToken cancellationToken)
    {
        Dictionary<Guid, int> counts = [];
        foreach (Guid trackId in trackIds)
        {
            counts[trackId] = 0;
        }

        if (counts.Count == 0)
        {
            return counts;
        }

        Guid[] ids = counts.Keys.ToArray();
        List<Guid> matched = await (
            from logType in _database.LogTypes
            join track in _database.Tracks on logType.TrackId equals track.Id
            where track.UserId == userId && ids.Contains(track.Id)
            select track.Id).ToListAsync(cancellationToken);
        foreach (Guid trackId in matched)
        {
            counts[trackId]++;
        }

        return counts;
    }

    public Task RemoveAsync(LogType logType, CancellationToken cancellationToken)
    {
        _database.LogTypes.Remove(logType);
        return Task.CompletedTask;
    }
}

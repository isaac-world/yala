using Yala.Application.Auth;
using Yala.Application.Entries;
using Yala.Application.Statistics;
using Yala.Application.Tracks;
using Yala.Domain.Entries;
using Yala.Domain.Sessions;
using Yala.Domain.Tracks;
using Yala.Domain.Users;

namespace Yala.Application.Tests.Support;

public sealed class InMemoryAuthStore :
    IUserRepository,
    ITrackRepository,
    ILogTypeRepository,
    IEntryRepository,
    IEntryCounter,
    ILogTypeDateReader,
    IRefreshTokenRepository,
    IPasswordResetTokenRepository,
    IUnitOfWork
{
    private readonly List<User> _users = [];
    private readonly List<Track> _tracks = [];
    private readonly List<LogType> _logTypes = [];
    private readonly List<Entry> _entries = [];
    private readonly List<RefreshToken> _refreshTokens = [];
    private readonly List<PasswordResetToken> _resetTokens = [];

    public IReadOnlyList<User> Users => _users;

    public IReadOnlyList<Track> Tracks => _tracks;

    public IReadOnlyList<LogType> LogTypes => _logTypes;

    public IReadOnlyList<Entry> Entries => _entries;

    public IReadOnlyList<RefreshToken> RefreshTokens => _refreshTokens;

    public IReadOnlyList<PasswordResetToken> ResetTokens => _resetTokens;

    public Task<bool> AnyAsync(CancellationToken cancellationToken)
    {
        return Task.FromResult(_users.Count > 0);
    }

    public Task<User?> FindByEmailAsync(EmailAddress email, CancellationToken cancellationToken)
    {
        return Task.FromResult(_users.SingleOrDefault(user => user.Email == email));
    }

    public Task<User?> FindByIdAsync(Guid id, CancellationToken cancellationToken)
    {
        return Task.FromResult(_users.SingleOrDefault(user => user.Id == id));
    }

    public Task AddAsync(User user, CancellationToken cancellationToken)
    {
        _users.Add(user);
        return Task.CompletedTask;
    }

    public Task AddAsync(Track track, CancellationToken cancellationToken)
    {
        _tracks.Add(track);
        return Task.CompletedTask;
    }

    public Task<Track?> FindDefaultForUserAsync(Guid userId, CancellationToken cancellationToken)
    {
        return Task.FromResult(_tracks.SingleOrDefault(track => track.UserId == userId && track.IsDefault));
    }

    Task<IReadOnlyList<Track>> ITrackRepository.ListByUserAsync(Guid userId, CancellationToken cancellationToken)
    {
        IReadOnlyList<Track> tracks = _tracks
            .Where(track => track.UserId == userId)
            .OrderBy(track => track.Position)
            .ThenBy(track => track.Id)
            .ToList();
        return Task.FromResult(tracks);
    }

    public Task<Track?> FindByIdAsync(Guid userId, Guid trackId, CancellationToken cancellationToken)
    {
        return Task.FromResult(_tracks.FirstOrDefault(track => track.UserId == userId && track.Id == trackId));
    }

    public Task RemoveAsync(Track track, CancellationToken cancellationToken)
    {
        HashSet<Guid> logTypeIds = _logTypes
            .Where(logType => logType.TrackId == track.Id)
            .Select(logType => logType.Id)
            .ToHashSet();
        _tracks.Remove(track);
        _logTypes.RemoveAll(logType => logType.TrackId == track.Id);
        _entries.RemoveAll(entry => logTypeIds.Contains(entry.LogTypeId));
        return Task.CompletedTask;
    }

    public Task AddAsync(LogType logType, CancellationToken cancellationToken)
    {
        _logTypes.Add(logType);
        return Task.CompletedTask;
    }

    public Task<IReadOnlyList<LogType>> ListByTrackAsync(Guid userId, Guid trackId, CancellationToken cancellationToken)
    {
        Track? track = _tracks.FirstOrDefault(item => item.UserId == userId && item.Id == trackId);
        if (track is null)
        {
            return Task.FromResult<IReadOnlyList<LogType>>([]);
        }

        IReadOnlyList<LogType> logTypes = _logTypes
            .Where(logType => logType.TrackId == track.Id)
            .OrderBy(logType => logType.Position)
            .ThenBy(logType => logType.Id)
            .ToList();
        return Task.FromResult(logTypes);
    }

    Task<IReadOnlyList<LogType>> ILogTypeRepository.ListByUserAsync(Guid userId, CancellationToken cancellationToken)
    {
        Dictionary<Guid, Track> tracks = _tracks
            .Where(track => track.UserId == userId)
            .ToDictionary(track => track.Id);
        IReadOnlyList<LogType> logTypes = _logTypes
            .Where(logType => tracks.ContainsKey(logType.TrackId))
            .OrderBy(logType => tracks[logType.TrackId].Position)
            .ThenBy(logType => tracks[logType.TrackId].Id)
            .ThenBy(logType => logType.Position)
            .ThenBy(logType => logType.Id)
            .ToList();
        return Task.FromResult(logTypes);
    }

    Task<LogType?> ILogTypeRepository.FindByIdAsync(Guid userId, Guid logTypeId, CancellationToken cancellationToken)
    {
        LogType? logType = _logTypes.FirstOrDefault(item => item.Id == logTypeId);
        if (logType is null)
        {
            return Task.FromResult<LogType?>(null);
        }

        Track? track = _tracks.FirstOrDefault(item => item.Id == logType.TrackId && item.UserId == userId);
        return Task.FromResult(track is null ? null : logType);
    }

    public Task<IReadOnlyDictionary<Guid, int>> CountByTracksAsync(
        Guid userId,
        IReadOnlyCollection<Guid> trackIds,
        CancellationToken cancellationToken)
    {
        HashSet<Guid> owned = _tracks
            .Where(track => track.UserId == userId && trackIds.Contains(track.Id))
            .Select(track => track.Id)
            .ToHashSet();
        Dictionary<Guid, int> counts = [];
        foreach (Guid trackId in trackIds)
        {
            counts[trackId] = 0;
        }

        foreach (LogType logType in _logTypes)
        {
            if (owned.Contains(logType.TrackId))
            {
                counts[logType.TrackId]++;
            }
        }

        return Task.FromResult<IReadOnlyDictionary<Guid, int>>(counts);
    }

    public Task RemoveAsync(LogType logType, CancellationToken cancellationToken)
    {
        _logTypes.Remove(logType);
        _entries.RemoveAll(entry => entry.LogTypeId == logType.Id);
        return Task.CompletedTask;
    }

    public Task AddAsync(Entry entry, CancellationToken cancellationToken)
    {
        _entries.Add(entry);
        return Task.CompletedTask;
    }

    Task<Entry?> IEntryRepository.FindByIdAsync(Guid userId, Guid entryId, CancellationToken cancellationToken)
    {
        Entry? entry = _entries.FirstOrDefault(item => item.Id == entryId);
        if (entry is null)
        {
            return Task.FromResult<Entry?>(null);
        }

        LogType? logType = _logTypes.FirstOrDefault(item => item.Id == entry.LogTypeId);
        if (logType is null)
        {
            return Task.FromResult<Entry?>(null);
        }

        Track? track = _tracks.FirstOrDefault(item => item.Id == logType.TrackId && item.UserId == userId);
        return Task.FromResult(track is null ? null : entry);
    }

    public Task<IReadOnlyList<TrackedEntry>> ListAsync(
        Guid userId,
        IReadOnlyCollection<Guid>? trackIds,
        Guid? logTypeId,
        DateOnly? from,
        DateOnly? to,
        CancellationToken cancellationToken)
    {
        HashSet<Guid>? selected = trackIds is { Count: > 0 } ? trackIds.ToHashSet() : null;
        Dictionary<Guid, Guid> logTypeTracks = _logTypes
            .Where(logType => _tracks.Any(track =>
                track.Id == logType.TrackId
                && track.UserId == userId
                && (selected is null || selected.Contains(track.Id))))
            .ToDictionary(logType => logType.Id, logType => logType.TrackId);
        if (logTypeId is Guid filter && !logTypeTracks.ContainsKey(filter))
        {
            return Task.FromResult<IReadOnlyList<TrackedEntry>>([]);
        }

        IReadOnlyList<TrackedEntry> entries = _entries
            .Where(entry => logTypeTracks.ContainsKey(entry.LogTypeId)
                && (logTypeId is null || entry.LogTypeId == logTypeId)
                && (from is null || entry.Date >= from)
                && (to is null || entry.Date <= to))
            .OrderBy(entry => entry.Date)
            .ThenBy(entry => entry.CreatedAt)
            .ThenBy(entry => entry.Id)
            .Select(entry => new TrackedEntry(entry, logTypeTracks[entry.LogTypeId]))
            .ToList();
        return Task.FromResult(entries);
    }

    Task<IReadOnlyList<Entry>> IEntryRepository.ListByUserAsync(Guid userId, CancellationToken cancellationToken)
    {
        HashSet<Guid> trackIds = _tracks
            .Where(track => track.UserId == userId)
            .Select(track => track.Id)
            .ToHashSet();
        HashSet<Guid> logTypeIds = _logTypes
            .Where(logType => trackIds.Contains(logType.TrackId))
            .Select(logType => logType.Id)
            .ToHashSet();
        IReadOnlyList<Entry> entries = _entries
            .Where(entry => logTypeIds.Contains(entry.LogTypeId))
            .ToList();
        return Task.FromResult(entries);
    }

    public Task<IReadOnlySet<DateOnly>> ListDatesWithLogTypeAsync(
        Guid userId,
        Guid logTypeId,
        DateOnly from,
        DateOnly to,
        CancellationToken cancellationToken)
    {
        if (!OwnsLogType(userId, logTypeId))
        {
            return Task.FromResult<IReadOnlySet<DateOnly>>(new HashSet<DateOnly>());
        }

        IReadOnlySet<DateOnly> dates = _entries
            .Where(entry => entry.LogTypeId == logTypeId && entry.Date >= from && entry.Date <= to)
            .Select(entry => entry.Date)
            .ToHashSet();
        return Task.FromResult(dates);
    }

    public Task<IReadOnlyList<Entry>> ListByRangeIdAsync(
        Guid userId,
        Guid rangeId,
        CancellationToken cancellationToken)
    {
        HashSet<Guid> logTypeIds = LogTypeIdsFor(userId);
        IReadOnlyList<Entry> entries = _entries
            .Where(entry => entry.RangeId == rangeId && logTypeIds.Contains(entry.LogTypeId))
            .ToList();
        return Task.FromResult(entries);
    }

    public Task RemoveAsync(Entry entry, CancellationToken cancellationToken)
    {
        _entries.Remove(entry);
        return Task.CompletedTask;
    }

    private bool OwnsLogType(Guid userId, Guid logTypeId)
    {
        LogType? logType = _logTypes.FirstOrDefault(item => item.Id == logTypeId);
        if (logType is null)
        {
            return false;
        }

        return _tracks.Any(track => track.Id == logType.TrackId && track.UserId == userId);
    }

    private HashSet<Guid> LogTypeIdsFor(Guid userId)
    {
        HashSet<Guid> trackIds = _tracks
            .Where(track => track.UserId == userId)
            .Select(track => track.Id)
            .ToHashSet();
        return _logTypes
            .Where(logType => trackIds.Contains(logType.TrackId))
            .Select(logType => logType.Id)
            .ToHashSet();
    }

    Task<IReadOnlyList<LogTypeDateCount>> ILogTypeDateReader.ListByTrackAsync(
        Guid userId,
        Guid trackId,
        CancellationToken cancellationToken)
    {
        cancellationToken.ThrowIfCancellationRequested();
        Track? track = _tracks.FirstOrDefault(item => item.UserId == userId && item.Id == trackId);
        if (track is null)
        {
            return Task.FromResult<IReadOnlyList<LogTypeDateCount>>([]);
        }

        HashSet<Guid> logTypeIds = _logTypes
            .Where(item => item.TrackId == track.Id)
            .Select(item => item.Id)
            .ToHashSet();
        IReadOnlyList<LogTypeDateCount> counts = _entries
            .Where(entry => logTypeIds.Contains(entry.LogTypeId))
            .GroupBy(entry => new { entry.LogTypeId, entry.Date })
            .Select(group => new LogTypeDateCount(group.Key.LogTypeId, group.Key.Date, group.Count()))
            .ToList();
        return Task.FromResult(counts);
    }

    Task<IReadOnlyList<LogTypeDateCount>> ILogTypeDateReader.ListByUserAsync(
        Guid userId,
        CancellationToken cancellationToken)
    {
        cancellationToken.ThrowIfCancellationRequested();
        HashSet<Guid> trackIds = _tracks
            .Where(track => track.UserId == userId)
            .Select(track => track.Id)
            .ToHashSet();
        HashSet<Guid> logTypeIds = _logTypes
            .Where(logType => trackIds.Contains(logType.TrackId))
            .Select(logType => logType.Id)
            .ToHashSet();
        IReadOnlyList<LogTypeDateCount> counts = _entries
            .Where(entry => logTypeIds.Contains(entry.LogTypeId))
            .GroupBy(entry => new { entry.LogTypeId, entry.Date })
            .Select(group => new LogTypeDateCount(group.Key.LogTypeId, group.Key.Date, group.Count()))
            .ToList();
        return Task.FromResult(counts);
    }

    public Task<IReadOnlyDictionary<Guid, int>> CountForTracksAsync(
        Guid userId,
        IReadOnlyCollection<Guid> trackIds,
        CancellationToken cancellationToken)
    {
        cancellationToken.ThrowIfCancellationRequested();
        ArgumentNullException.ThrowIfNull(trackIds);
        Dictionary<Guid, int> counts = [];
        foreach (Guid trackId in trackIds)
        {
            counts[trackId] = 0;
        }

        HashSet<Guid> owned = _tracks
            .Where(track => track.UserId == userId && counts.ContainsKey(track.Id))
            .Select(track => track.Id)
            .ToHashSet();
        Dictionary<Guid, Guid> logTypeTracks = _logTypes
            .Where(logType => owned.Contains(logType.TrackId))
            .ToDictionary(logType => logType.Id, logType => logType.TrackId);
        foreach (Entry entry in _entries)
        {
            if (logTypeTracks.TryGetValue(entry.LogTypeId, out Guid trackId))
            {
                counts[trackId]++;
            }
        }

        return Task.FromResult<IReadOnlyDictionary<Guid, int>>(counts);
    }

    public Task<IReadOnlyDictionary<Guid, int>> CountForLogTypesAsync(
        Guid userId,
        IReadOnlyCollection<Guid> logTypeIds,
        CancellationToken cancellationToken)
    {
        cancellationToken.ThrowIfCancellationRequested();
        ArgumentNullException.ThrowIfNull(logTypeIds);
        Dictionary<Guid, int> counts = [];
        foreach (Guid id in logTypeIds)
        {
            counts[id] = 0;
        }

        HashSet<Guid> owned = _logTypes
            .Where(logType => counts.ContainsKey(logType.Id) && _tracks.Any(track => track.Id == logType.TrackId && track.UserId == userId))
            .Select(logType => logType.Id)
            .ToHashSet();
        foreach (Entry entry in _entries)
        {
            if (owned.Contains(entry.LogTypeId))
            {
                counts[entry.LogTypeId]++;
            }
        }

        return Task.FromResult<IReadOnlyDictionary<Guid, int>>(counts);
    }

    public Task AddAsync(RefreshToken token, CancellationToken cancellationToken)
    {
        _refreshTokens.Add(token);
        return Task.CompletedTask;
    }

    public Task<RefreshToken?> FindByHashAsync(string tokenHash, CancellationToken cancellationToken)
    {
        return Task.FromResult(_refreshTokens.SingleOrDefault(token => token.TokenHash == tokenHash));
    }

    public Task<IReadOnlyList<RefreshToken>> ListByUserAsync(Guid userId, CancellationToken cancellationToken)
    {
        IReadOnlyList<RefreshToken> tokens = _refreshTokens.Where(token => token.UserId == userId).ToList();
        return Task.FromResult(tokens);
    }

    public Task AddAsync(PasswordResetToken token, CancellationToken cancellationToken)
    {
        _resetTokens.Add(token);
        return Task.CompletedTask;
    }

    Task<PasswordResetToken?> IPasswordResetTokenRepository.FindByHashAsync(string tokenHash, CancellationToken cancellationToken)
    {
        return Task.FromResult(_resetTokens.SingleOrDefault(token => token.TokenHash == tokenHash));
    }

    public Task InvalidateUnusedAsync(Guid userId, DateTimeOffset now, CancellationToken cancellationToken)
    {
        foreach (PasswordResetToken token in _resetTokens.Where(token => token.UserId == userId && token.UsedAt is null).ToList())
        {
            token.MarkUsed(now);
        }

        return Task.CompletedTask;
    }

    public Task SaveChangesAsync(CancellationToken cancellationToken)
    {
        int distinct = _users.Select(user => user.Email.Value).Distinct(StringComparer.Ordinal).Count();
        if (distinct != _users.Count)
        {
            throw new EmailAlreadyUsedException();
        }

        return Task.CompletedTask;
    }

    public bool IsRefreshActive(string? secret, DateTimeOffset now)
    {
        if (string.IsNullOrWhiteSpace(secret))
        {
            return false;
        }

        RefreshToken? token = _refreshTokens.SingleOrDefault(item => item.TokenHash == TokenSecret.Hash(secret));
        return token is not null && token.IsActive(now);
    }
}

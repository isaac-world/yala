using Yala.Domain.Common;
using Yala.Domain.Tracks;

namespace Yala.Application.Tracks;

public interface ITrackRepository
{
    Task AddAsync(Track track, CancellationToken cancellationToken);

    Task<Track?> FindDefaultForUserAsync(Guid userId, CancellationToken cancellationToken);

    Task<IReadOnlyList<Track>> ListByUserAsync(Guid userId, CancellationToken cancellationToken);

    Task<Track?> FindByIdAsync(Guid userId, Guid trackId, CancellationToken cancellationToken);

    Task RemoveAsync(Track track, CancellationToken cancellationToken);
}

public interface ILogTypeRepository
{
    Task AddAsync(LogType logType, CancellationToken cancellationToken);

    Task<IReadOnlyList<LogType>> ListByTrackAsync(Guid userId, Guid trackId, CancellationToken cancellationToken);

    /// <summary>
    /// Every log type the user owns, ordered by track position, then log type position.
    /// A track with no log types adds no rows.
    /// </summary>
    Task<IReadOnlyList<LogType>> ListByUserAsync(Guid userId, CancellationToken cancellationToken);

    Task<LogType?> FindByIdAsync(Guid userId, Guid logTypeId, CancellationToken cancellationToken);

    Task<IReadOnlyDictionary<Guid, int>> CountByTracksAsync(
        Guid userId,
        IReadOnlyCollection<Guid> trackIds,
        CancellationToken cancellationToken);

    Task RemoveAsync(LogType logType, CancellationToken cancellationToken);
}

/// <summary>
/// Entry totals for delete confirmations. The ids are already scoped to the signed-in user.
/// </summary>
public interface IEntryCounter
{
    Task<IReadOnlyDictionary<Guid, int>> CountForTracksAsync(
        Guid userId,
        IReadOnlyCollection<Guid> trackIds,
        CancellationToken cancellationToken);

    Task<IReadOnlyDictionary<Guid, int>> CountForLogTypesAsync(
        Guid userId,
        IReadOnlyCollection<Guid> logTypeIds,
        CancellationToken cancellationToken);
}

public interface ITrackService
{
    Task<IReadOnlyList<TrackDetails>> ListAsync(Guid userId, CancellationToken cancellationToken);

    Task<Result<TrackDetails>> GetAsync(Guid userId, Guid trackId, CancellationToken cancellationToken);

    Task<Result<TrackDetails>> CreateAsync(Guid userId, string? name, CancellationToken cancellationToken);

    Task<Result<TrackDetails>> UpdateAsync(
        Guid userId,
        Guid trackId,
        string? name,
        bool? isDefault,
        CancellationToken cancellationToken);

    Task<Result> DeleteAsync(Guid userId, Guid trackId, CancellationToken cancellationToken);

    Task<Result<IReadOnlyList<TrackDetails>>> ReorderAsync(
        Guid userId,
        IReadOnlyList<Guid>? trackIds,
        CancellationToken cancellationToken);
}

public interface ILogTypeService
{
    Task<Result<IReadOnlyList<LogTypeDetails>>> ListAsync(Guid userId, Guid trackId, CancellationToken cancellationToken);

    Task<Result<LogTypeDetails>> CreateAsync(
        Guid userId,
        Guid trackId,
        string? name,
        string? color,
        string? iconKind,
        string? iconValue,
        bool? trackStreaks,
        CancellationToken cancellationToken);

    Task<Result<LogTypeDetails>> UpdateAsync(
        Guid userId,
        Guid logTypeId,
        string? name,
        string? color,
        string? iconKind,
        string? iconValue,
        bool updateIcon,
        bool? trackStreaks,
        CancellationToken cancellationToken);

    Task<Result> DeleteAsync(Guid userId, Guid logTypeId, CancellationToken cancellationToken);

    Task<Result<IReadOnlyList<LogTypeDetails>>> ReorderAsync(
        Guid userId,
        Guid trackId,
        IReadOnlyList<Guid>? logTypeIds,
        CancellationToken cancellationToken);
}

using Yala.Domain.Common;

namespace Yala.Application.Statistics;

/// <summary>
/// Entry dates for one track, grouped by log type and calendar date. One query, not one per log type.
/// </summary>
public interface ILogTypeDateReader
{
    Task<IReadOnlyList<LogTypeDateCount>> ListByTrackAsync(
        Guid userId,
        Guid trackId,
        CancellationToken cancellationToken);

    /// <summary>
    /// Entry dates for every track the user owns, grouped by log type and calendar date.
    /// </summary>
    Task<IReadOnlyList<LogTypeDateCount>> ListByUserAsync(Guid userId, CancellationToken cancellationToken);
}

public interface IStatsService
{
    /// <summary>
    /// Per-log-type statistics. When <paramref name="trackIds"/> is null or empty, every log type the user owns is included.
    /// Several ids include only those tracks. There are no combined totals.
    /// </summary>
    Task<Result<TrackStats>> GetAsync(
        Guid userId,
        IReadOnlyCollection<Guid>? trackIds,
        string? period,
        string? reference,
        string? today,
        CancellationToken cancellationToken);
}

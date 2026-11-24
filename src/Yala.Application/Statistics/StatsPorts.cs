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
}

public interface IStatsService
{
    Task<Result<TrackStats>> GetAsync(
        Guid userId,
        Guid trackId,
        string? period,
        string? reference,
        string? today,
        CancellationToken cancellationToken);
}

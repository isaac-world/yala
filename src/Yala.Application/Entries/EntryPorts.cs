using Yala.Domain.Common;
using Yala.Domain.Entries;

namespace Yala.Application.Entries;

/// <summary>
/// An entry plus the track that owns its log type. The track id is not stored on the entry.
/// </summary>
public sealed record TrackedEntry(Entry Entry, Guid TrackId);

public interface IEntryRepository
{
    Task AddAsync(Entry entry, CancellationToken cancellationToken);

    Task<Entry?> FindByIdAsync(Guid userId, Guid entryId, CancellationToken cancellationToken);

    /// <summary>
    /// Entries in the inclusive range, ordered by date, then creation time.
    /// When <paramref name="from"/> and <paramref name="to"/> are null, every matching entry is included.
    /// When <paramref name="trackIds"/> is null, every track of the user is included.
    /// </summary>
    Task<IReadOnlyList<TrackedEntry>> ListAsync(
        Guid userId,
        IReadOnlyCollection<Guid>? trackIds,
        Guid? logTypeId,
        DateOnly? from,
        DateOnly? to,
        CancellationToken cancellationToken);

    /// <summary>
    /// Every entry owned by the user, through that user's tracks and log types.
    /// </summary>
    Task<IReadOnlyList<Entry>> ListByUserAsync(Guid userId, CancellationToken cancellationToken);

    /// <summary>
    /// Distinct dates in the inclusive window that already have an entry of this log type.
    /// </summary>
    Task<IReadOnlySet<DateOnly>> ListDatesWithLogTypeAsync(
        Guid userId,
        Guid logTypeId,
        DateOnly from,
        DateOnly to,
        CancellationToken cancellationToken);

    /// <summary>
    /// Entries owned by the user that share a range id.
    /// </summary>
    Task<IReadOnlyList<Entry>> ListByRangeIdAsync(
        Guid userId,
        Guid rangeId,
        CancellationToken cancellationToken);

    Task RemoveAsync(Entry entry, CancellationToken cancellationToken);
}

public interface IEntryService
{
    /// <summary>
    /// When <paramref name="trackIds"/> is null or empty, every track is included.
    /// One id stays that track. Several ids are only those tracks.
    /// When <paramref name="from"/> and <paramref name="to"/> are null, every matching entry is included
    /// (used with a log type for that type's full history).
    /// </summary>
    Task<Result<IReadOnlyList<EntryDetails>>> ListAsync(
        Guid userId,
        IReadOnlyCollection<Guid>? trackIds,
        Guid? logTypeId,
        DateOnly? from,
        DateOnly? to,
        CancellationToken cancellationToken);

    Task<Result<EntryDetails>> GetAsync(Guid userId, Guid entryId, CancellationToken cancellationToken);

    Task<Result<EntryDetails>> CreateAsync(
        Guid userId,
        Guid logTypeId,
        DateOnly date,
        string? note,
        CancellationToken cancellationToken);

    Task<Result<CreatedEntryRange>> CreateRangeAsync(
        Guid userId,
        Guid logTypeId,
        DateOnly start,
        DateOnly end,
        string? note,
        CancellationToken cancellationToken);

    Task<Result<EntryDetails>> UpdateAsync(
        Guid userId,
        Guid entryId,
        DateOnly? date,
        bool updateNote,
        string? note,
        Guid? logTypeId,
        CancellationToken cancellationToken);

    Task<Result> DeleteAsync(Guid userId, Guid entryId, CancellationToken cancellationToken);

    Task<Result> DeleteRangeAsync(Guid userId, Guid entryId, CancellationToken cancellationToken);
}

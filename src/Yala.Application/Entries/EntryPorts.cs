using Yala.Domain.Common;
using Yala.Domain.Entries;

namespace Yala.Application.Entries;

public interface IEntryRepository
{
    Task AddAsync(Entry entry, CancellationToken cancellationToken);

    Task<Entry?> FindByIdAsync(Guid userId, Guid entryId, CancellationToken cancellationToken);

    Task<IReadOnlyList<Entry>> ListAsync(
        Guid userId,
        Guid trackId,
        Guid? logTypeId,
        DateOnly from,
        DateOnly to,
        CancellationToken cancellationToken);

    /// <summary>
    /// Every entry owned by the user, through that user's tracks and log types.
    /// </summary>
    Task<IReadOnlyList<Entry>> ListByUserAsync(Guid userId, CancellationToken cancellationToken);

    Task RemoveAsync(Entry entry, CancellationToken cancellationToken);
}

public interface IEntryService
{
    Task<Result<IReadOnlyList<EntryDetails>>> ListAsync(
        Guid userId,
        Guid trackId,
        Guid? logTypeId,
        DateOnly from,
        DateOnly to,
        CancellationToken cancellationToken);

    Task<Result<EntryDetails>> GetAsync(Guid userId, Guid entryId, CancellationToken cancellationToken);

    Task<Result<EntryDetails>> CreateAsync(
        Guid userId,
        Guid logTypeId,
        DateOnly date,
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
}

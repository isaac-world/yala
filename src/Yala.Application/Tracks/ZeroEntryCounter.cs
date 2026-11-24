namespace Yala.Application.Tracks;

/// <summary>
/// Stand-in until Epic #4 adds entries. Every count is zero.
/// Replace the DI registration with a database counter; the call sites stay the same.
/// </summary>
public sealed class ZeroEntryCounter : IEntryCounter
{
    public Task<IReadOnlyDictionary<Guid, int>> CountForTracksAsync(
        Guid userId,
        IReadOnlyCollection<Guid> trackIds,
        CancellationToken cancellationToken)
    {
        return Task.FromResult(Zeros(userId, trackIds, cancellationToken));
    }

    public Task<IReadOnlyDictionary<Guid, int>> CountForLogTypesAsync(
        Guid userId,
        IReadOnlyCollection<Guid> logTypeIds,
        CancellationToken cancellationToken)
    {
        return Task.FromResult(Zeros(userId, logTypeIds, cancellationToken));
    }

    private static IReadOnlyDictionary<Guid, int> Zeros(
        Guid userId,
        IReadOnlyCollection<Guid> ids,
        CancellationToken cancellationToken)
    {
        _ = userId;
        cancellationToken.ThrowIfCancellationRequested();
        ArgumentNullException.ThrowIfNull(ids);
        Dictionary<Guid, int> counts = [];
        foreach (Guid id in ids)
        {
            counts[id] = 0;
        }

        return counts;
    }
}

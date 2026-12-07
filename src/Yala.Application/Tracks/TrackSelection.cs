using Yala.Domain.Common;
using Yala.Domain.Tracks;

namespace Yala.Application.Tracks;

/// <summary>
/// The tracks a list or stats query covers. An empty request means every track the user owns.
/// One requested id stays that track. Several ids are the checked subset, in track position order.
/// </summary>
public static class TrackSelection
{
    public static async Task<Result<Selection>> ResolveAsync(
        ITrackRepository tracks,
        Guid userId,
        IReadOnlyCollection<Guid>? trackIds,
        CancellationToken cancellationToken)
    {
        IReadOnlyList<Track> owned = await tracks.ListByUserAsync(userId, cancellationToken);
        if (trackIds is null || trackIds.Count == 0)
        {
            return Result<Selection>.Success(new Selection(owned, RestrictsTracks: false, RequestedTrackId: null));
        }

        Dictionary<Guid, Track> byId = owned.ToDictionary(track => track.Id);
        List<Track> selected = [];
        foreach (Guid id in trackIds.Distinct())
        {
            if (!byId.TryGetValue(id, out Track? track))
            {
                return Result<Selection>.Failure(TrackErrors.NotFound);
            }

            selected.Add(track);
        }

        selected.Sort(static (left, right) =>
        {
            int position = left.Position.CompareTo(right.Position);
            return position != 0 ? position : left.Id.CompareTo(right.Id);
        });

        Guid? requestedTrackId = selected.Count == 1 ? selected[0].Id : null;
        return Result<Selection>.Success(new Selection(selected, RestrictsTracks: true, RequestedTrackId: requestedTrackId));
    }
}

public sealed record Selection(IReadOnlyList<Track> Tracks, bool RestrictsTracks, Guid? RequestedTrackId)
{
    public Guid[]? FilterIds => RestrictsTracks ? Tracks.Select(track => track.Id).ToArray() : null;
}

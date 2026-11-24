using Yala.Domain.Common;

namespace Yala.Domain.Tracks;

public static class TrackCollection
{
    public static Result<Track> Add(IReadOnlyCollection<Track> tracks, Guid userId, string? name)
    {
        ArgumentNullException.ThrowIfNull(tracks);
        if (userId == Guid.Empty)
        {
            throw new ArgumentException("A user id is required.", nameof(userId));
        }

        Result<string> normalized = Track.NormalizeName(name);
        if (normalized.IsFailure)
        {
            return Result<Track>.Failure(normalized.Error);
        }

        bool isDefault = tracks.Count == 0 || !tracks.Any(track => track.IsDefault);
        int position = tracks.Count == 0 ? Track.DefaultPosition : tracks.Max(track => track.Position) + 1;
        Track created = Track.Create(userId, normalized.GetValueOrThrow(), position, isDefault);
        return Result<Track>.Success(created);
    }

    public static Result MakeDefault(IReadOnlyList<Track> tracks, Guid trackId)
    {
        ArgumentNullException.ThrowIfNull(tracks);
        Track? target = tracks.FirstOrDefault(track => track.Id == trackId);
        if (target is null)
        {
            return Result.Failure(TrackErrors.NotFound);
        }

        foreach (Track track in tracks)
        {
            if (track.IsDefault && track.Id != trackId)
            {
                track.ClearDefault();
            }
        }

        target.MarkDefault();
        return Result.Success();
    }

    public static Result Delete(IReadOnlyList<Track> tracks, Guid trackId)
    {
        ArgumentNullException.ThrowIfNull(tracks);
        Track? target = tracks.FirstOrDefault(track => track.Id == trackId);
        if (target is null)
        {
            return Result.Failure(TrackErrors.NotFound);
        }

        if (tracks.Count < 2)
        {
            return Result.Failure(TrackErrors.OnlyTrack);
        }

        if (target.IsDefault)
        {
            Track successor = NextByPosition(tracks, target);
            target.ClearDefault();
            successor.MarkDefault();
        }

        return Result.Success();
    }

    public static Result Reorder(IReadOnlyList<Track> tracks, IReadOnlyList<Guid>? orderedIds)
    {
        ArgumentNullException.ThrowIfNull(tracks);
        if (!IsExactOrder(tracks, orderedIds))
        {
            return Result.Failure(TrackErrors.InvalidOrder);
        }

        Dictionary<Guid, Track> byId = tracks.ToDictionary(track => track.Id);
        for (int index = 0; index < orderedIds!.Count; index++)
        {
            byId[orderedIds[index]].MoveTo(index);
        }

        return Result.Success();
    }

    private static Track NextByPosition(IReadOnlyList<Track> tracks, Track deleted)
    {
        Track? successor = tracks
            .Where(track => track.Id != deleted.Id && track.Position > deleted.Position)
            .OrderBy(track => track.Position)
            .ThenBy(track => track.Id)
            .FirstOrDefault();
        if (successor is not null)
        {
            return successor;
        }

        return tracks
            .Where(track => track.Id != deleted.Id)
            .OrderBy(track => track.Position)
            .ThenBy(track => track.Id)
            .First();
    }

    private static bool IsExactOrder(IReadOnlyList<Track> tracks, IReadOnlyList<Guid>? orderedIds)
    {
        if (orderedIds is null || orderedIds.Count != tracks.Count)
        {
            return false;
        }

        HashSet<Guid> known = tracks.Select(track => track.Id).ToHashSet();
        HashSet<Guid> seen = [];
        foreach (Guid id in orderedIds)
        {
            if (!known.Contains(id) || !seen.Add(id))
            {
                return false;
            }
        }

        return seen.Count == tracks.Count;
    }
}

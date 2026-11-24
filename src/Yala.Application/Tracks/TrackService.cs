using Yala.Application.Auth;
using Yala.Domain.Common;
using Yala.Domain.Tracks;

namespace Yala.Application.Tracks;

public sealed class TrackService : ITrackService
{
    private readonly ITrackRepository _tracks;
    private readonly ILogTypeRepository _logTypes;
    private readonly IEntryCounter _entries;
    private readonly IUnitOfWork _unitOfWork;

    public TrackService(
        ITrackRepository tracks,
        ILogTypeRepository logTypes,
        IEntryCounter entries,
        IUnitOfWork unitOfWork)
    {
        _tracks = tracks;
        _logTypes = logTypes;
        _entries = entries;
        _unitOfWork = unitOfWork;
    }

    public async Task<IReadOnlyList<TrackDetails>> ListAsync(Guid userId, CancellationToken cancellationToken)
    {
        IReadOnlyList<Track> tracks = await _tracks.ListByUserAsync(userId, cancellationToken);
        return await WithCountsAsync(userId, tracks, cancellationToken);
    }

    public async Task<Result<TrackDetails>> GetAsync(Guid userId, Guid trackId, CancellationToken cancellationToken)
    {
        Track? track = await _tracks.FindByIdAsync(userId, trackId, cancellationToken);
        if (track is null)
        {
            return Result<TrackDetails>.Failure(TrackErrors.NotFound);
        }

        return Result<TrackDetails>.Success(await WithCountsAsync(userId, track, cancellationToken));
    }

    public async Task<Result<TrackDetails>> CreateAsync(Guid userId, string? name, CancellationToken cancellationToken)
    {
        IReadOnlyList<Track> existing = await _tracks.ListByUserAsync(userId, cancellationToken);
        Result<Track> created = TrackCollection.Add(existing, userId, name);
        if (created.IsFailure)
        {
            return Result<TrackDetails>.Failure(created.Error);
        }

        Track track = created.GetValueOrThrow();
        await _tracks.AddAsync(track, cancellationToken);
        await _unitOfWork.SaveChangesAsync(cancellationToken);
        return Result<TrackDetails>.Success(await WithCountsAsync(userId, track, cancellationToken));
    }

    public async Task<Result<TrackDetails>> UpdateAsync(
        Guid userId,
        Guid trackId,
        string? name,
        bool? isDefault,
        CancellationToken cancellationToken)
    {
        Track? track = await _tracks.FindByIdAsync(userId, trackId, cancellationToken);
        if (track is null)
        {
            return Result<TrackDetails>.Failure(TrackErrors.NotFound);
        }

        if (isDefault == false)
        {
            return Result<TrackDetails>.Failure(TrackErrors.DefaultRequired);
        }

        if (name is not null)
        {
            Result renamed = track.Rename(name);
            if (renamed.IsFailure)
            {
                return Result<TrackDetails>.Failure(renamed.Error);
            }
        }

        if (isDefault == true)
        {
            IReadOnlyList<Track> tracks = await _tracks.ListByUserAsync(userId, cancellationToken);
            Result made = TrackCollection.MakeDefault(tracks, trackId);
            if (made.IsFailure)
            {
                return Result<TrackDetails>.Failure(made.Error);
            }
        }

        await _unitOfWork.SaveChangesAsync(cancellationToken);
        return Result<TrackDetails>.Success(await WithCountsAsync(userId, track, cancellationToken));
    }

    public async Task<Result> DeleteAsync(Guid userId, Guid trackId, CancellationToken cancellationToken)
    {
        IReadOnlyList<Track> tracks = await _tracks.ListByUserAsync(userId, cancellationToken);
        Result deleted = TrackCollection.Delete(tracks, trackId);
        if (deleted.IsFailure)
        {
            return deleted;
        }

        Track track = tracks.Single(item => item.Id == trackId);
        await _tracks.RemoveAsync(track, cancellationToken);
        await _unitOfWork.SaveChangesAsync(cancellationToken);
        return Result.Success();
    }

    public async Task<Result<IReadOnlyList<TrackDetails>>> ReorderAsync(
        Guid userId,
        IReadOnlyList<Guid>? trackIds,
        CancellationToken cancellationToken)
    {
        IReadOnlyList<Track> tracks = await _tracks.ListByUserAsync(userId, cancellationToken);
        Result reordered = TrackCollection.Reorder(tracks, trackIds);
        if (reordered.IsFailure)
        {
            return Result<IReadOnlyList<TrackDetails>>.Failure(reordered.Error);
        }

        await _unitOfWork.SaveChangesAsync(cancellationToken);
        IReadOnlyList<Track> ordered = await _tracks.ListByUserAsync(userId, cancellationToken);
        return Result<IReadOnlyList<TrackDetails>>.Success(await WithCountsAsync(userId, ordered, cancellationToken));
    }

    private async Task<TrackDetails> WithCountsAsync(Guid userId, Track track, CancellationToken cancellationToken)
    {
        IReadOnlyList<TrackDetails> details = await WithCountsAsync(userId, [track], cancellationToken);
        return details[0];
    }

    private async Task<IReadOnlyList<TrackDetails>> WithCountsAsync(
        Guid userId,
        IReadOnlyList<Track> tracks,
        CancellationToken cancellationToken)
    {
        Guid[] ids = tracks.Select(track => track.Id).ToArray();
        IReadOnlyDictionary<Guid, int> logTypes = await _logTypes.CountByTracksAsync(userId, ids, cancellationToken);
        IReadOnlyDictionary<Guid, int> entries = await _entries.CountForTracksAsync(userId, ids, cancellationToken);
        return tracks.Select(track => new TrackDetails(
            track.Id,
            track.Name,
            track.Position,
            track.IsDefault,
            CountOf(logTypes, track.Id),
            CountOf(entries, track.Id))).ToList();
    }

    private static int CountOf(IReadOnlyDictionary<Guid, int> counts, Guid id)
    {
        return counts.TryGetValue(id, out int count) ? count : 0;
    }
}

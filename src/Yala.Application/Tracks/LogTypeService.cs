using Yala.Application.Auth;
using Yala.Domain.Common;
using Yala.Domain.Tracks;

namespace Yala.Application.Tracks;

public sealed class LogTypeService : ILogTypeService
{
    private readonly ITrackRepository _tracks;
    private readonly ILogTypeRepository _logTypes;
    private readonly IEntryCounter _entries;
    private readonly IUnitOfWork _unitOfWork;

    public LogTypeService(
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

    public async Task<Result<IReadOnlyList<LogTypeDetails>>> ListAsync(
        Guid userId,
        Guid trackId,
        CancellationToken cancellationToken)
    {
        if (await _tracks.FindByIdAsync(userId, trackId, cancellationToken) is null)
        {
            return Result<IReadOnlyList<LogTypeDetails>>.Failure(TrackErrors.NotFound);
        }

        IReadOnlyList<LogType> logTypes = await _logTypes.ListByTrackAsync(userId, trackId, cancellationToken);
        return Result<IReadOnlyList<LogTypeDetails>>.Success(await WithCountsAsync(userId, logTypes, cancellationToken));
    }

    public async Task<Result<LogTypeDetails>> CreateAsync(
        Guid userId,
        Guid trackId,
        string? name,
        string? color,
        string? iconKind,
        string? iconValue,
        bool? trackStreaks,
        CancellationToken cancellationToken)
    {
        if (await _tracks.FindByIdAsync(userId, trackId, cancellationToken) is null)
        {
            return Result<LogTypeDetails>.Failure(TrackErrors.NotFound);
        }

        IReadOnlyList<LogType> existing = await _logTypes.ListByTrackAsync(userId, trackId, cancellationToken);
        Result<LogType> created = LogTypeCollection.Add(
            existing,
            trackId,
            name,
            color,
            iconKind,
            iconValue,
            trackStreaks ?? true);
        if (created.IsFailure)
        {
            return Result<LogTypeDetails>.Failure(created.Error);
        }

        LogType logType = created.GetValueOrThrow();
        await _logTypes.AddAsync(logType, cancellationToken);
        await _unitOfWork.SaveChangesAsync(cancellationToken);
        IReadOnlyList<LogTypeDetails> details = await WithCountsAsync(userId, [logType], cancellationToken);
        return Result<LogTypeDetails>.Success(details[0]);
    }

    public async Task<Result<LogTypeDetails>> UpdateAsync(
        Guid userId,
        Guid logTypeId,
        string? name,
        string? color,
        string? iconKind,
        string? iconValue,
        bool updateIcon,
        bool? trackStreaks,
        CancellationToken cancellationToken)
    {
        LogType? logType = await _logTypes.FindByIdAsync(userId, logTypeId, cancellationToken);
        if (logType is null)
        {
            return Result<LogTypeDetails>.Failure(LogTypeErrors.NotFound);
        }

        if (name is not null)
        {
            Result renamed = logType.Rename(name);
            if (renamed.IsFailure)
            {
                return Result<LogTypeDetails>.Failure(renamed.Error);
            }
        }

        if (color is not null)
        {
            Result recolored = logType.Recolor(color);
            if (recolored.IsFailure)
            {
                return Result<LogTypeDetails>.Failure(recolored.Error);
            }
        }

        if (updateIcon)
        {
            Result changed = logType.ChangeIcon(iconKind, iconValue);
            if (changed.IsFailure)
            {
                return Result<LogTypeDetails>.Failure(changed.Error);
            }
        }

        if (trackStreaks is bool enabled)
        {
            logType.SetTrackStreaks(enabled);
        }

        await _unitOfWork.SaveChangesAsync(cancellationToken);
        IReadOnlyList<LogTypeDetails> details = await WithCountsAsync(userId, [logType], cancellationToken);
        return Result<LogTypeDetails>.Success(details[0]);
    }

    public async Task<Result> DeleteAsync(Guid userId, Guid logTypeId, CancellationToken cancellationToken)
    {
        LogType? logType = await _logTypes.FindByIdAsync(userId, logTypeId, cancellationToken);
        if (logType is null)
        {
            return Result.Failure(LogTypeErrors.NotFound);
        }

        await _logTypes.RemoveAsync(logType, cancellationToken);
        await _unitOfWork.SaveChangesAsync(cancellationToken);
        return Result.Success();
    }

    public async Task<Result<IReadOnlyList<LogTypeDetails>>> ReorderAsync(
        Guid userId,
        Guid trackId,
        IReadOnlyList<Guid>? logTypeIds,
        CancellationToken cancellationToken)
    {
        if (await _tracks.FindByIdAsync(userId, trackId, cancellationToken) is null)
        {
            return Result<IReadOnlyList<LogTypeDetails>>.Failure(TrackErrors.NotFound);
        }

        IReadOnlyList<LogType> logTypes = await _logTypes.ListByTrackAsync(userId, trackId, cancellationToken);
        Result reordered = LogTypeCollection.Reorder(logTypes, logTypeIds);
        if (reordered.IsFailure)
        {
            return Result<IReadOnlyList<LogTypeDetails>>.Failure(reordered.Error);
        }

        await _unitOfWork.SaveChangesAsync(cancellationToken);
        IReadOnlyList<LogType> ordered = await _logTypes.ListByTrackAsync(userId, trackId, cancellationToken);
        return Result<IReadOnlyList<LogTypeDetails>>.Success(await WithCountsAsync(userId, ordered, cancellationToken));
    }

    private async Task<IReadOnlyList<LogTypeDetails>> WithCountsAsync(
        Guid userId,
        IReadOnlyList<LogType> logTypes,
        CancellationToken cancellationToken)
    {
        Guid[] ids = logTypes.Select(logType => logType.Id).ToArray();
        IReadOnlyDictionary<Guid, int> entries = await _entries.CountForLogTypesAsync(userId, ids, cancellationToken);
        return logTypes.Select(logType => new LogTypeDetails(
            logType.Id,
            logType.TrackId,
            logType.Name,
            logType.Color.Key,
            IconKindNames.ToWire(logType.IconKind),
            logType.IconValue,
            logType.Position,
            logType.TrackStreaks,
            entries.TryGetValue(logType.Id, out int count) ? count : 0)).ToList();
    }
}

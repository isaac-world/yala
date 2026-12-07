using Yala.Application.Auth;
using Yala.Application.Tracks;
using Yala.Domain.Common;
using Yala.Domain.Entries;
using Yala.Domain.Tracks;

namespace Yala.Application.Entries;

public sealed class EntryService : IEntryService
{
    private readonly ITrackRepository _tracks;
    private readonly ILogTypeRepository _logTypes;
    private readonly IEntryRepository _entries;
    private readonly IUnitOfWork _unitOfWork;
    private readonly TimeProvider _time;

    public EntryService(
        ITrackRepository tracks,
        ILogTypeRepository logTypes,
        IEntryRepository entries,
        IUnitOfWork unitOfWork,
        TimeProvider time)
    {
        _tracks = tracks;
        _logTypes = logTypes;
        _entries = entries;
        _unitOfWork = unitOfWork;
        _time = time;
    }

    public async Task<Result<IReadOnlyList<EntryDetails>>> ListAsync(
        Guid userId,
        IReadOnlyCollection<Guid>? trackIds,
        Guid? logTypeId,
        DateOnly from,
        DateOnly to,
        CancellationToken cancellationToken)
    {
        Result range = EntryRange.Validate(from, to);
        if (range.IsFailure)
        {
            return Result<IReadOnlyList<EntryDetails>>.Failure(range.Error);
        }

        Result<Selection> selection = await TrackSelection.ResolveAsync(_tracks, userId, trackIds, cancellationToken);
        if (selection.IsFailure)
        {
            return Result<IReadOnlyList<EntryDetails>>.Failure(selection.Error);
        }

        Selection chosen = selection.GetValueOrThrow();
        if (logTypeId is Guid filter)
        {
            LogType? logType = await _logTypes.FindByIdAsync(userId, filter, cancellationToken);
            if (logType is null)
            {
                return Result<IReadOnlyList<EntryDetails>>.Failure(LogTypeErrors.NotFound);
            }

            if (chosen.RestrictsTracks && chosen.Tracks.All(track => track.Id != logType.TrackId))
            {
                return Result<IReadOnlyList<EntryDetails>>.Failure(EntryErrors.DifferentTrack);
            }
        }

        IReadOnlyList<TrackedEntry> entries = await _entries.ListAsync(
            userId,
            chosen.FilterIds,
            logTypeId,
            from,
            to,
            cancellationToken);
        return Result<IReadOnlyList<EntryDetails>>.Success(
            entries.Select(entry => ToDetails(entry.Entry, entry.TrackId)).ToList());
    }

    public async Task<Result<EntryDetails>> GetAsync(Guid userId, Guid entryId, CancellationToken cancellationToken)
    {
        Entry? entry = await _entries.FindByIdAsync(userId, entryId, cancellationToken);
        if (entry is null)
        {
            return Result<EntryDetails>.Failure(EntryErrors.NotFound);
        }

        LogType? logType = await _logTypes.FindByIdAsync(userId, entry.LogTypeId, cancellationToken);
        if (logType is null)
        {
            return Result<EntryDetails>.Failure(EntryErrors.NotFound);
        }

        return Result<EntryDetails>.Success(ToDetails(entry, logType.TrackId));
    }

    public async Task<Result<EntryDetails>> CreateAsync(
        Guid userId,
        Guid logTypeId,
        DateOnly date,
        string? note,
        CancellationToken cancellationToken)
    {
        LogType? logType = await _logTypes.FindByIdAsync(userId, logTypeId, cancellationToken);
        if (logType is null)
        {
            return Result<EntryDetails>.Failure(LogTypeErrors.NotFound);
        }

        Result<Entry> created = Entry.Create(logType.Id, date, note, _time.GetUtcNow());
        if (created.IsFailure)
        {
            return Result<EntryDetails>.Failure(created.Error);
        }

        Entry entry = created.GetValueOrThrow();
        await _entries.AddAsync(entry, cancellationToken);
        await _unitOfWork.SaveChangesAsync(cancellationToken);
        return Result<EntryDetails>.Success(ToDetails(entry, logType.TrackId));
    }

    public async Task<Result<EntryDetails>> UpdateAsync(
        Guid userId,
        Guid entryId,
        DateOnly? date,
        bool updateNote,
        string? note,
        Guid? logTypeId,
        CancellationToken cancellationToken)
    {
        Entry? entry = await _entries.FindByIdAsync(userId, entryId, cancellationToken);
        if (entry is null)
        {
            return Result<EntryDetails>.Failure(EntryErrors.NotFound);
        }

        LogType? current = await _logTypes.FindByIdAsync(userId, entry.LogTypeId, cancellationToken);
        if (current is null)
        {
            return Result<EntryDetails>.Failure(EntryErrors.NotFound);
        }

        if (updateNote && EntryNote.Create(note).IsFailure)
        {
            return Result<EntryDetails>.Failure(EntryErrors.NoteTooLong);
        }

        LogType destination = current;
        if (logTypeId is Guid nextLogTypeId)
        {
            LogType? next = await _logTypes.FindByIdAsync(userId, nextLogTypeId, cancellationToken);
            if (next is null)
            {
                return Result<EntryDetails>.Failure(LogTypeErrors.NotFound);
            }

            if (next.TrackId != current.TrackId)
            {
                return Result<EntryDetails>.Failure(EntryErrors.DifferentTrack);
            }

            destination = next;
        }

        DateTimeOffset now = _time.GetUtcNow();
        if (date is DateOnly nextDate)
        {
            Result changed = entry.ChangeDate(nextDate, now);
            if (changed.IsFailure)
            {
                return Result<EntryDetails>.Failure(changed.Error);
            }
        }

        if (updateNote)
        {
            Result changed = entry.ChangeNote(note, now);
            if (changed.IsFailure)
            {
                return Result<EntryDetails>.Failure(changed.Error);
            }
        }

        if (logTypeId is not null)
        {
            Result changed = entry.ChangeLogType(destination.Id, current.TrackId, destination.TrackId, now);
            if (changed.IsFailure)
            {
                return Result<EntryDetails>.Failure(changed.Error);
            }
        }

        await _unitOfWork.SaveChangesAsync(cancellationToken);
        return Result<EntryDetails>.Success(ToDetails(entry, destination.TrackId));
    }

    public async Task<Result> DeleteAsync(Guid userId, Guid entryId, CancellationToken cancellationToken)
    {
        Entry? entry = await _entries.FindByIdAsync(userId, entryId, cancellationToken);
        if (entry is null)
        {
            return Result.Failure(EntryErrors.NotFound);
        }

        await _entries.RemoveAsync(entry, cancellationToken);
        await _unitOfWork.SaveChangesAsync(cancellationToken);
        return Result.Success();
    }

    private static EntryDetails ToDetails(Entry entry, Guid trackId)
    {
        return new EntryDetails(
            entry.Id,
            trackId,
            entry.LogTypeId,
            entry.Date,
            entry.Note?.Value,
            entry.CreatedAt,
            entry.UpdatedAt);
    }
}

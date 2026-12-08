using Yala.Application.Auth;
using Yala.Application.Entries;
using Yala.Application.Tracks;
using Yala.Domain.Common;
using Yala.Domain.Entries;
using Yala.Domain.Tracks;

namespace Yala.Application.Data;

public sealed class ExportService : IExportService
{
    private readonly ITrackRepository _tracks;
    private readonly ILogTypeRepository _logTypes;
    private readonly IEntryRepository _entries;
    private readonly IUnitOfWork _unitOfWork;
    private readonly TimeProvider _time;

    public ExportService(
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

    public async Task<ExportDocument> ExportAsync(Guid userId, CancellationToken cancellationToken)
    {
        IReadOnlyList<Track> tracks = await _tracks.ListByUserAsync(userId, cancellationToken);
        Dictionary<Guid, int> trackIndex = [];
        Dictionary<Guid, int> logTypeIndex = [];
        Dictionary<Guid, Guid> logTypeTrack = [];
        List<ExportTrack> exportedTracks = [];
        for (int index = 0; index < tracks.Count; index++)
        {
            Track track = tracks[index];
            trackIndex[track.Id] = index;
            IReadOnlyList<LogType> logTypes = await _logTypes.ListByTrackAsync(userId, track.Id, cancellationToken);
            List<ExportLogType> exportedLogTypes = [];
            for (int logIndex = 0; logIndex < logTypes.Count; logIndex++)
            {
                LogType logType = logTypes[logIndex];
                logTypeIndex[logType.Id] = logIndex;
                logTypeTrack[logType.Id] = track.Id;
                exportedLogTypes.Add(new ExportLogType(
                    logType.Name,
                    logType.Color.Key,
                    IconKindNames.ToWire(logType.IconKind),
                    logType.IconValue,
                    logType.TrackStreaks));
            }

            exportedTracks.Add(new ExportTrack(track.Name, track.IsDefault, exportedLogTypes));
        }

        IReadOnlyList<Entry> entries = await _entries.ListByUserAsync(userId, cancellationToken);
        List<Entry> ordered = entries
            .Where(entry => logTypeTrack.ContainsKey(entry.LogTypeId))
            .OrderBy(entry => trackIndex[logTypeTrack[entry.LogTypeId]])
            .ThenBy(entry => entry.Date)
            .ThenBy(entry => entry.CreatedAt)
            .ThenBy(entry => entry.Id)
            .ToList();
        Dictionary<Guid, int> rangeCounts = [];
        foreach (Entry entry in ordered)
        {
            if (entry.RangeId is Guid rangeId)
            {
                rangeCounts[rangeId] = rangeCounts.GetValueOrDefault(rangeId) + 1;
            }
        }

        Dictionary<Guid, int> rangeIndexes = [];
        int nextRange = 0;
        List<ExportEntry> exportedEntries = [];
        foreach (Entry entry in ordered)
        {
            int? range = null;
            if (entry.RangeId is Guid rangeId && rangeCounts[rangeId] >= 2)
            {
                if (!rangeIndexes.TryGetValue(rangeId, out int index))
                {
                    index = nextRange;
                    nextRange++;
                    rangeIndexes[rangeId] = index;
                }

                range = index;
            }

            exportedEntries.Add(new ExportEntry(
                trackIndex[logTypeTrack[entry.LogTypeId]],
                logTypeIndex[entry.LogTypeId],
                entry.Date,
                entry.Note?.Value,
                range));
        }

        return new ExportDocument(
            ExportDocument.CurrentVersion,
            _time.GetUtcNow(),
            exportedTracks,
            exportedEntries);
    }

    public async Task<Result> ImportAsync(Guid userId, ExportDocument? document, CancellationToken cancellationToken)
    {
        Result<NormalizedExport> normalized = ExportDocuments.Normalize(document);
        if (normalized.IsFailure)
        {
            return Result.Failure(normalized.Error);
        }

        Result<BuiltImport> built = Build(userId, normalized.GetValueOrThrow(), _time.GetUtcNow());
        if (built.IsFailure)
        {
            return Result.Failure(built.Error);
        }

        BuiltImport import = built.GetValueOrThrow();
        IReadOnlyList<Track> existing = await _tracks.ListByUserAsync(userId, cancellationToken);
        foreach (Track track in existing)
        {
            await _tracks.RemoveAsync(track, cancellationToken);
        }

        foreach (Track track in import.Tracks)
        {
            await _tracks.AddAsync(track, cancellationToken);
        }

        foreach (LogType logType in import.LogTypes)
        {
            await _logTypes.AddAsync(logType, cancellationToken);
        }

        foreach (Entry entry in import.Entries)
        {
            await _entries.AddAsync(entry, cancellationToken);
        }

        // One SaveChanges is one transaction. Tracks, log types, and entries are replaced together.
        await _unitOfWork.SaveChangesAsync(cancellationToken);
        return Result.Success();
    }

    private static Result<BuiltImport> Build(Guid userId, NormalizedExport document, DateTimeOffset now)
    {
        List<Track> tracks = [];
        foreach (NormalizedTrack spec in document.Tracks)
        {
            Result<Track> added = TrackCollection.Add(tracks, userId, spec.Name);
            if (added.IsFailure)
            {
                return Result<BuiltImport>.Failure(added.Error);
            }

            tracks.Add(added.GetValueOrThrow());
        }

        int defaultIndex = 0;
        for (int index = 0; index < document.Tracks.Count; index++)
        {
            if (document.Tracks[index].IsDefault)
            {
                defaultIndex = index;
            }
        }

        Result madeDefault = TrackCollection.MakeDefault(tracks, tracks[defaultIndex].Id);
        if (madeDefault.IsFailure)
        {
            return Result<BuiltImport>.Failure(madeDefault.Error);
        }

        List<LogType> logTypes = [];
        List<LogType>[] byTrack = new List<LogType>[tracks.Count];
        for (int index = 0; index < document.Tracks.Count; index++)
        {
            byTrack[index] = [];
            foreach (NormalizedLogType spec in document.Tracks[index].LogTypes)
            {
                Result<LogType> added = LogTypeCollection.Add(
                    byTrack[index],
                    tracks[index].Id,
                    spec.Name,
                    spec.Color,
                    spec.IconKind,
                    spec.IconValue,
                    spec.TrackStreaks);
                if (added.IsFailure)
                {
                    return Result<BuiltImport>.Failure(added.Error);
                }

                LogType logType = added.GetValueOrThrow();
                byTrack[index].Add(logType);
                logTypes.Add(logType);
            }
        }

        Dictionary<int, int> rangeCounts = [];
        foreach (NormalizedEntry spec in document.Entries)
        {
            if (spec.Range is int range)
            {
                rangeCounts[range] = rangeCounts.GetValueOrDefault(range) + 1;
            }
        }

        Dictionary<int, Guid> rangeIds = [];
        List<Entry> entries = [];
        for (int index = 0; index < document.Entries.Count; index++)
        {
            NormalizedEntry spec = document.Entries[index];
            LogType logType = byTrack[spec.Track][spec.LogType];
            Guid? rangeId = null;
            if (spec.Range is int range && rangeCounts[range] >= 2)
            {
                if (!rangeIds.TryGetValue(range, out Guid shared))
                {
                    shared = Guid.CreateVersion7();
                    rangeIds[range] = shared;
                }

                rangeId = shared;
            }

            Result<Entry> created = Entry.Create(logType.Id, spec.Date, spec.Note, now.AddTicks(index), rangeId);
            if (created.IsFailure)
            {
                return Result<BuiltImport>.Failure(created.Error);
            }

            entries.Add(created.GetValueOrThrow());
        }

        return Result<BuiltImport>.Success(new BuiltImport(tracks, logTypes, entries));
    }

    private sealed record BuiltImport(
        IReadOnlyList<Track> Tracks,
        IReadOnlyList<LogType> LogTypes,
        IReadOnlyList<Entry> Entries);
}

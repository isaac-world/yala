using System.Globalization;

using Yala.Domain.Common;
using Yala.Domain.Entries;
using Yala.Domain.Tracks;

namespace Yala.Application.Data;

public sealed record NormalizedExport(
    IReadOnlyList<NormalizedTrack> Tracks,
    IReadOnlyList<NormalizedEntry> Entries);

public sealed record NormalizedTrack(
    string Name,
    bool IsDefault,
    IReadOnlyList<NormalizedLogType> LogTypes);

public sealed record NormalizedLogType(
    string Name,
    string Color,
    string IconKind,
    string? IconValue,
    bool TrackStreaks);

public sealed record NormalizedEntry(
    int Track,
    int LogType,
    DateOnly Date,
    string? Note,
    int? Range);

public static class ExportDocuments
{
    public static string FileName(DateTimeOffset exportedAt)
    {
        string date = exportedAt.UtcDateTime.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture);
        return "yala-export-" + date + ".json";
    }

    public static Result<NormalizedExport> Normalize(ExportDocument? document)
    {
        if (document is null)
        {
            return Result<NormalizedExport>.Failure(ExportErrors.BodyRequired);
        }

        if (document.Version != ExportDocument.CurrentVersion)
        {
            return Result<NormalizedExport>.Failure(ExportErrors.UnknownVersion);
        }

        if (document.ExportedAt == default)
        {
            return Result<NormalizedExport>.Failure(ExportErrors.ExportedAtRequired);
        }

        if (document.Tracks is null)
        {
            return Result<NormalizedExport>.Failure(ExportErrors.TracksRequired);
        }

        if (document.Entries is null)
        {
            return Result<NormalizedExport>.Failure(ExportErrors.EntriesRequired);
        }

        List<NormalizedTrack> tracks = [];
        int defaults = 0;
        foreach (ExportTrack? track in document.Tracks)
        {
            if (track is null)
            {
                return Result<NormalizedExport>.Failure(ExportErrors.MissingItem);
            }

            Result<string> name = Track.NormalizeName(track.Name);
            if (name.IsFailure)
            {
                return Result<NormalizedExport>.Failure(name.Error);
            }

            if (track.LogTypes is null)
            {
                return Result<NormalizedExport>.Failure(ExportErrors.LogTypesRequired);
            }

            List<NormalizedLogType> logTypes = [];
            foreach (ExportLogType? logType in track.LogTypes)
            {
                if (logType is null)
                {
                    return Result<NormalizedExport>.Failure(ExportErrors.MissingItem);
                }

                Result<NormalizedLogType> normalized = NormalizeLogType(logType);
                if (normalized.IsFailure)
                {
                    return Result<NormalizedExport>.Failure(normalized.Error);
                }

                logTypes.Add(normalized.GetValueOrThrow());
            }

            if (track.IsDefault)
            {
                defaults++;
            }

            tracks.Add(new NormalizedTrack(name.GetValueOrThrow(), track.IsDefault, logTypes));
        }

        if (defaults != 1)
        {
            return Result<NormalizedExport>.Failure(ExportErrors.DefaultTrackRequired);
        }

        List<NormalizedEntry> entries = [];
        foreach (ExportEntry? entry in document.Entries)
        {
            if (entry is null)
            {
                return Result<NormalizedExport>.Failure(ExportErrors.MissingItem);
            }

            Result<NormalizedEntry> normalized = NormalizeEntry(entry, tracks);
            if (normalized.IsFailure)
            {
                return Result<NormalizedExport>.Failure(normalized.Error);
            }

            entries.Add(normalized.GetValueOrThrow());
        }

        return Result<NormalizedExport>.Success(new NormalizedExport(tracks, entries));
    }

    private static Result<NormalizedLogType> NormalizeLogType(ExportLogType logType)
    {
        Result<string> name = LogType.NormalizeName(logType.Name);
        if (name.IsFailure)
        {
            return Result<NormalizedLogType>.Failure(name.Error);
        }

        Result<LogTypeColor> color = LogTypeColor.Create(logType.Color);
        if (color.IsFailure)
        {
            return Result<NormalizedLogType>.Failure(color.Error);
        }

        Result<LogTypeIcon> icon = LogTypeIcon.Create(logType.IconKind, logType.IconValue);
        if (icon.IsFailure)
        {
            return Result<NormalizedLogType>.Failure(icon.Error);
        }

        LogTypeIcon parsed = icon.GetValueOrThrow();
        return Result<NormalizedLogType>.Success(new NormalizedLogType(
            name.GetValueOrThrow(),
            color.GetValueOrThrow().Key,
            IconKindNames.ToWire(parsed.Kind),
            parsed.Value,
            logType.TrackStreaks ?? true));
    }

    private static Result<NormalizedEntry> NormalizeEntry(ExportEntry entry, IReadOnlyList<NormalizedTrack> tracks)
    {
        if (entry.Track is not int trackIndex || trackIndex < 0 || trackIndex >= tracks.Count)
        {
            return Result<NormalizedEntry>.Failure(ExportErrors.UnknownReference);
        }

        IReadOnlyList<NormalizedLogType> logTypes = tracks[trackIndex].LogTypes;
        if (entry.LogType is not int logTypeIndex || logTypeIndex < 0 || logTypeIndex >= logTypes.Count)
        {
            return Result<NormalizedEntry>.Failure(ExportErrors.UnknownReference);
        }

        if (entry.Date is not DateOnly date)
        {
            return Result<NormalizedEntry>.Failure(ExportErrors.DateRequired);
        }

        Result<EntryNote?> note = EntryNote.Create(entry.Note);
        if (note.IsFailure)
        {
            return Result<NormalizedEntry>.Failure(note.Error);
        }

        return Result<NormalizedEntry>.Success(new NormalizedEntry(
            trackIndex,
            logTypeIndex,
            date,
            note.Value?.Value,
            entry.Range));
    }
}

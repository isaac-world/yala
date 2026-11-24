using Yala.Domain.Common;

namespace Yala.Application.Data;

public static class ExportErrors
{
    public static readonly Error BodyRequired = new(
        "invalid_export",
        "An export document is required.");

    public static readonly Error UnknownVersion = new(
        "unknown_version",
        "Yala reads export version 1.");

    public static readonly Error ExportedAtRequired = new(
        "exported_at_required",
        "The export needs an exportedAt time.");

    public static readonly Error TracksRequired = new(
        "tracks_required",
        "The export needs a list of tracks.");

    public static readonly Error EntriesRequired = new(
        "entries_required",
        "The export needs a list of entries.");

    public static readonly Error LogTypesRequired = new(
        "log_types_required",
        "Each track needs a list of log types.");

    public static readonly Error DefaultTrackRequired = new(
        "default_track_required",
        "The export needs exactly one default track.");

    public static readonly Error UnknownReference = new(
        "unknown_reference",
        "An entry refers to a track or log type that is not in the export.");

    public static readonly Error DateRequired = new(
        "entry_date_required",
        "An entry needs a date.");

    public static readonly Error MissingItem = new(
        "invalid_export",
        "A track, log type, or entry in the export is missing.");
}

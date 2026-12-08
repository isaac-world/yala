using System.ComponentModel;
using System.Text.Json.Serialization;

namespace Yala.Application.Data;

/// <summary>
/// Version 1 export. Tracks and log types are in position order. An entry refers to them by those
/// indexes, starting at 0. There are no database ids and no account fields.
/// </summary>
public sealed record ExportDocument(
    [property: Description("Document format. Yala reads version 1.")]
    int Version,
    [property: Description("UTC time the file was written.")]
    DateTimeOffset ExportedAt,
    [property: Description("Tracks in position order. Exactly one has isDefault true.")]
    IReadOnlyList<ExportTrack>? Tracks,
    [property: Description("Entries. track and logType are indexes, starting at 0.")]
    IReadOnlyList<ExportEntry>? Entries)
{
    public const int CurrentVersion = 1;
}

public sealed record ExportTrack(
    [property: Description("1 to 100 characters.")]
    string? Name,
    [property: Description("Exactly one track in the document is the default.")]
    bool IsDefault,
    [property: Description("Log types in position order.")]
    IReadOnlyList<ExportLogType>? LogTypes);

public sealed record ExportLogType(
    [property: Description("1 to 100 characters.")]
    string? Name,
    [property: Description("Palette key: sage, lilac, amber, slate, lake, clay, rose, or olive.")]
    string? Color,
    [property: Description("none, emoji, or text.")]
    string? IconKind,
    [property: Description("Null, one emoji, or one or two letters or digits.")]
    string? IconValue,
    [property: Description("When false, streak fields stay empty. Omitted means true.")]
    bool? TrackStreaks);

public sealed record ExportEntry(
    [property: Description("Index of the track in tracks, starting at 0.")]
    int? Track,
    [property: Description("Index of the log type in that track's logTypes, starting at 0.")]
    int? LogType,
    [property: Description("Calendar date, YYYY-MM-DD.")]
    DateOnly? Date,
    [property: Description("Optional note. Blank is no note. At most 280 characters.")]
    string? Note,
    [property: Description("Optional 0-based group index. Entries that share it were logged as one range. Omitted when the entry stands alone.")]
    [property: JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)]
    int? Range = null);

public static class ExportLimits
{
    public const int MaxImportBytes = 64 * 1024 * 1024;

    public static string TooLargeMessage =>
        $"An import must be {MaxImportBytes / (1024 * 1024)} MiB or smaller.";
}

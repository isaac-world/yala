namespace Yala.Api.Tracks;

public sealed record CreateTrackRequest(string? Name);

public sealed record UpdateTrackRequest(string? Name, bool? IsDefault);

public sealed record ReorderTracksRequest(IReadOnlyList<Guid>? TrackIds);

public sealed record CreateLogTypeRequest(
    string? Name,
    string? Color,
    string? IconKind,
    string? IconValue,
    bool? TrackStreaks);

public sealed record UpdateLogTypeRequest(
    string? Name,
    string? Color,
    string? IconKind,
    string? IconValue,
    bool? TrackStreaks);

public sealed record ReorderLogTypesRequest(IReadOnlyList<Guid>? LogTypeIds);

public sealed record TrackResponse(
    Guid Id,
    string Name,
    int Position,
    bool IsDefault,
    int LogTypeCount,
    int EntryCount);

public sealed record LogTypeResponse(
    Guid Id,
    Guid TrackId,
    string Name,
    string Color,
    string IconKind,
    string? IconValue,
    int Position,
    bool TrackStreaks,
    int EntryCount);

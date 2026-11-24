namespace Yala.Application.Entries;

public sealed record EntryDetails(
    Guid Id,
    Guid TrackId,
    Guid LogTypeId,
    DateOnly Date,
    string? Note,
    DateTimeOffset CreatedAt,
    DateTimeOffset UpdatedAt);

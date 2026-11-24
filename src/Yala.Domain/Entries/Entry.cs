using Yala.Domain.Common;

namespace Yala.Domain.Entries;

public sealed class Entry
{
    private Entry()
    {
    }

    private Entry(
        Guid id,
        Guid logTypeId,
        DateOnly date,
        string? note,
        DateTimeOffset createdAt,
        DateTimeOffset updatedAt)
    {
        Id = id;
        LogTypeId = logTypeId;
        Date = date;
        NoteValue = note;
        CreatedAt = createdAt;
        UpdatedAt = updatedAt;
    }

    public Guid Id { get; private set; }

    public Guid LogTypeId { get; private set; }

    public DateOnly Date { get; private set; }

    public EntryNote? Note => string.IsNullOrEmpty(NoteValue) ? null : EntryNote.FromPersisted(NoteValue);

    internal string? NoteValue { get; private set; }

    public DateTimeOffset CreatedAt { get; private set; }

    public DateTimeOffset UpdatedAt { get; private set; }

    public static Result<Entry> Create(Guid logTypeId, DateOnly date, string? note, DateTimeOffset createdAt)
    {
        if (logTypeId == Guid.Empty)
        {
            throw new ArgumentException("A log type id is required.", nameof(logTypeId));
        }

        DateTimeOffset utc = RequireUtc(createdAt, nameof(createdAt));
        Result<EntryNote?> parsed = EntryNote.Create(note);
        if (parsed.IsFailure)
        {
            return Result<Entry>.Failure(parsed.Error);
        }

        return Result<Entry>.Success(new Entry(
            Guid.CreateVersion7(),
            logTypeId,
            date,
            parsed.Value?.Value,
            utc,
            utc));
    }

    public Result ChangeDate(DateOnly date, DateTimeOffset updatedAt)
    {
        DateTimeOffset utc = RequireUtc(updatedAt, nameof(updatedAt));
        Date = date;
        UpdatedAt = utc;
        return Result.Success();
    }

    public Result ChangeNote(string? note, DateTimeOffset updatedAt)
    {
        DateTimeOffset utc = RequireUtc(updatedAt, nameof(updatedAt));
        Result<EntryNote?> parsed = EntryNote.Create(note);
        if (parsed.IsFailure)
        {
            return parsed;
        }

        NoteValue = parsed.Value?.Value;
        UpdatedAt = utc;
        return Result.Success();
    }

    public Result ChangeLogType(Guid logTypeId, Guid currentTrackId, Guid destinationTrackId, DateTimeOffset updatedAt)
    {
        if (logTypeId == Guid.Empty)
        {
            throw new ArgumentException("A log type id is required.", nameof(logTypeId));
        }

        if (currentTrackId == Guid.Empty)
        {
            throw new ArgumentException("A track id is required.", nameof(currentTrackId));
        }

        if (destinationTrackId == Guid.Empty)
        {
            throw new ArgumentException("A track id is required.", nameof(destinationTrackId));
        }

        DateTimeOffset utc = RequireUtc(updatedAt, nameof(updatedAt));
        if (currentTrackId != destinationTrackId)
        {
            return Result.Failure(EntryErrors.DifferentTrack);
        }

        LogTypeId = logTypeId;
        UpdatedAt = utc;
        return Result.Success();
    }

    private static DateTimeOffset RequireUtc(DateTimeOffset timestamp, string paramName)
    {
        if (timestamp == default)
        {
            throw new ArgumentException("A timestamp is required.", paramName);
        }

        return timestamp.ToUniversalTime();
    }
}

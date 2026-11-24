using Yala.Domain.Common;

namespace Yala.Domain.Entries;

/// <summary>
/// Optional text on an entry. Trimmed. Blank is no note. At most 280 characters.
/// </summary>
public sealed record EntryNote
{
    public const int MaxLength = 280;

    private EntryNote(string value)
    {
        Value = value;
    }

    public string Value { get; }

    public static Result<EntryNote?> Create(string? input)
    {
        if (string.IsNullOrWhiteSpace(input))
        {
            return Result<EntryNote?>.Success(null);
        }

        string trimmed = input.Trim();
        if (trimmed.Length > MaxLength)
        {
            return Result<EntryNote?>.Failure(EntryErrors.NoteTooLong);
        }

        return Result<EntryNote?>.Success(new EntryNote(trimmed));
    }

    internal static EntryNote FromPersisted(string value)
    {
        return new EntryNote(value);
    }
}

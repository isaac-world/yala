using System.Globalization;
using System.Text;

using Yala.Domain.Common;

namespace Yala.Domain.Tracks;

public sealed record LogTypeIcon
{
    public const int MaxValueLength = 32;

    public static LogTypeIcon None { get; } = new(IconKind.None, null);

    private LogTypeIcon(IconKind kind, string? value)
    {
        Kind = kind;
        Value = value;
    }

    public IconKind Kind { get; }

    public string? Value { get; }

    public static Result<LogTypeIcon> Create(string? kind, string? value)
    {
        if (value is not null && value.Trim().Length > MaxValueLength)
        {
            return Result<LogTypeIcon>.Failure(LogTypeErrors.InvalidIcon);
        }

        if (string.IsNullOrWhiteSpace(kind))
        {
            if (string.IsNullOrWhiteSpace(value))
            {
                return Result<LogTypeIcon>.Success(None);
            }

            return Result<LogTypeIcon>.Failure(LogTypeErrors.InvalidIcon);
        }

        if (!IconKindNames.TryParse(kind, out IconKind parsed))
        {
            return Result<LogTypeIcon>.Failure(LogTypeErrors.InvalidIcon);
        }

        string trimmed = value?.Trim() ?? string.Empty;
        if (parsed == IconKind.None)
        {
            if (trimmed.Length > 0)
            {
                return Result<LogTypeIcon>.Failure(LogTypeErrors.InvalidIcon);
            }

            return Result<LogTypeIcon>.Success(None);
        }

        if (parsed == IconKind.Text)
        {
            if (!IsText(trimmed))
            {
                return Result<LogTypeIcon>.Failure(LogTypeErrors.InvalidIcon);
            }

            return Result<LogTypeIcon>.Success(new LogTypeIcon(IconKind.Text, trimmed));
        }

        if (!IsSingleEmoji(trimmed))
        {
            return Result<LogTypeIcon>.Failure(LogTypeErrors.InvalidIcon);
        }

        return Result<LogTypeIcon>.Success(new LogTypeIcon(IconKind.Emoji, trimmed));
    }

    internal static LogTypeIcon FromPersisted(IconKind kind, string? value)
    {
        if (kind == IconKind.None)
        {
            return None;
        }

        return new LogTypeIcon(kind, value);
    }

    private static bool IsText(string value)
    {
        int count = 0;
        foreach (Rune rune in value.EnumerateRunes())
        {
            if (!Rune.IsLetter(rune) && !Rune.IsDigit(rune))
            {
                return false;
            }

            count++;
            if (count > 2)
            {
                return false;
            }
        }

        return count is 1 or 2;
    }

    private static bool IsSingleEmoji(string value)
    {
        if (value.Length == 0)
        {
            return false;
        }

        StringInfo info = new(value);
        if (info.LengthInTextElements != 1)
        {
            return false;
        }

        bool baseEmoji = false;
        bool letter = false;
        bool digit = false;
        bool keycap = false;
        foreach (Rune rune in value.EnumerateRunes())
        {
            if (Rune.IsLetter(rune))
            {
                letter = true;
                continue;
            }

            if (Rune.IsDigit(rune))
            {
                digit = true;
                continue;
            }

            if (rune.Value is 0xFE0F or 0x20E3)
            {
                keycap = true;
                continue;
            }

            if (IsEmojiBase(rune))
            {
                baseEmoji = true;
            }
        }

        if (letter)
        {
            return false;
        }

        if (baseEmoji)
        {
            return true;
        }

        return digit && keycap;
    }

    private static bool IsEmojiBase(Rune rune)
    {
        int value = rune.Value;
        if (value is >= 0x1F3FB and <= 0x1F3FF)
        {
            return false;
        }

        if (value is >= 0x1F1E6 and <= 0x1F1FF)
        {
            return true;
        }

        if (value is >= 0x1F300 and <= 0x1FAFF)
        {
            return true;
        }

        if (value is >= 0x2600 and <= 0x27BF)
        {
            return true;
        }

        if (value is >= 0x2300 and <= 0x23FF)
        {
            return true;
        }

        if (value is >= 0x2B00 and <= 0x2BFF)
        {
            return true;
        }

        return value is 0x00A9 or 0x00AE or 0x203C or 0x2049 or 0x2122 or 0x2139
            or 0x2194 or 0x21A9 or 0x21AA or 0x231A or 0x231B or 0x2328 or 0x23CF
            or 0x23E9 or 0x23EA or 0x23EB or 0x23EC or 0x23ED or 0x23EE or 0x23EF
            or 0x23F0 or 0x23F1 or 0x23F2 or 0x23F3 or 0x23F8 or 0x23F9 or 0x23FA
            or 0x24C2 or 0x25AA or 0x25AB or 0x25B6 or 0x25C0 or 0x25FB or 0x25FC
            or 0x25FD or 0x25FE or 0x2934 or 0x2935 or 0x2B05 or 0x2B06 or 0x2B07
            or 0x2B1B or 0x2B1C or 0x2B50 or 0x2B55 or 0x3030 or 0x303D or 0x3297
            or 0x3299;
    }
}

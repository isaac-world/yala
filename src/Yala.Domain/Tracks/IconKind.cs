namespace Yala.Domain.Tracks;

public enum IconKind
{
    None = 0,
    Emoji = 1,
    Text = 2,
}

public static class IconKindNames
{
    public const string None = "none";

    public const string Emoji = "emoji";

    public const string Text = "text";

    public static string ToWire(IconKind kind)
    {
        return kind switch
        {
            IconKind.None => None,
            IconKind.Emoji => Emoji,
            IconKind.Text => Text,
            _ => throw new ArgumentOutOfRangeException(nameof(kind), kind, "Icon kind is not recognized."),
        };
    }

    public static bool TryParse(string? text, out IconKind kind)
    {
        if (string.IsNullOrWhiteSpace(text))
        {
            kind = default;
            return false;
        }

        string normalized = text.Trim().ToLowerInvariant();
        if (normalized == None)
        {
            kind = IconKind.None;
            return true;
        }

        if (normalized == Emoji)
        {
            kind = IconKind.Emoji;
            return true;
        }

        if (normalized == Text)
        {
            kind = IconKind.Text;
            return true;
        }

        kind = default;
        return false;
    }
}

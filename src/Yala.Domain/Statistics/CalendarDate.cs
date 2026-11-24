using System.Globalization;

namespace Yala.Domain.Statistics;

/// <summary>
/// A calendar date with no time zone. The client sends it. The server does not apply a zone.
/// </summary>
public static class CalendarDate
{
    public const string Format = "yyyy-MM-dd";

    public static bool TryParse(string? text, out DateOnly date)
    {
        if (string.IsNullOrWhiteSpace(text))
        {
            date = default;
            return false;
        }

        return DateOnly.TryParseExact(
            text.Trim(),
            Format,
            CultureInfo.InvariantCulture,
            DateTimeStyles.None,
            out date);
    }
}

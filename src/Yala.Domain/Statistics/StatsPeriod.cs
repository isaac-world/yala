namespace Yala.Domain.Statistics;

public enum StatsPeriod
{
    Month = 0,
    Year = 1,
    All = 2,
}

public static class StatsPeriodNames
{
    public const string Month = "month";

    public const string Year = "year";

    public const string All = "all";

    public static string ToWire(StatsPeriod period)
    {
        return period switch
        {
            StatsPeriod.Month => Month,
            StatsPeriod.Year => Year,
            StatsPeriod.All => All,
            _ => throw new ArgumentOutOfRangeException(nameof(period), period, "Period is not recognized."),
        };
    }

    /// <summary>
    /// Blank means month, the default period. Any other unknown text is rejected.
    /// </summary>
    public static bool TryParse(string? text, out StatsPeriod period)
    {
        if (string.IsNullOrWhiteSpace(text))
        {
            period = StatsPeriod.Month;
            return true;
        }

        string normalized = text.Trim().ToLowerInvariant();
        if (normalized == Month)
        {
            period = StatsPeriod.Month;
            return true;
        }

        if (normalized == Year)
        {
            period = StatsPeriod.Year;
            return true;
        }

        if (normalized == All)
        {
            period = StatsPeriod.All;
            return true;
        }

        period = default;
        return false;
    }
}

namespace Yala.Domain.Statistics;

/// <summary>
/// The inclusive calendar window for a count. <see cref="StatsPeriod.All"/> has no bounds.
/// A missing bound is open on that side. Weeks are not used; a calendar week starts on Monday elsewhere.
/// </summary>
public sealed record StatsWindow(DateOnly? Start, DateOnly? End)
{
    public static StatsWindow For(StatsPeriod period, DateOnly reference)
    {
        switch (period)
        {
            case StatsPeriod.Month:
                int year = reference.Year;
                int month = reference.Month;
                DateOnly start = new(year, month, 1);
                DateOnly end = new(year, month, DateTime.DaysInMonth(year, month));
                return new StatsWindow(start, end);
            case StatsPeriod.Year:
                return new StatsWindow(new DateOnly(reference.Year, 1, 1), new DateOnly(reference.Year, 12, 31));
            case StatsPeriod.All:
                return new StatsWindow(null, null);
            default:
                throw new ArgumentOutOfRangeException(nameof(period), period, "Period is not recognized.");
        }
    }

    public bool Includes(DateOnly date)
    {
        if (Start is DateOnly start && date < start)
        {
            return false;
        }

        if (End is DateOnly end && date > end)
        {
            return false;
        }

        return true;
    }
}

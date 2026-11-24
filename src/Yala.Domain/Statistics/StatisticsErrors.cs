using Yala.Domain.Common;

namespace Yala.Domain.Statistics;

public static class StatisticsErrors
{
    public static readonly Error InvalidPeriod = new(
        "invalid_period",
        "Period must be month, year, or all.");

    public static readonly Error InvalidDate = new(
        "invalid_date",
        "today is required, and dates must be YYYY-MM-DD.");
}

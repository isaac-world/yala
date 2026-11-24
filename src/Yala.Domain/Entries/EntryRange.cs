using Yala.Domain.Common;

namespace Yala.Domain.Entries;

/// <summary>
/// The inclusive date window for a calendar query. A month fits. A longer window does not.
/// </summary>
public static class EntryRange
{
    public const int MaxInclusiveDays = 366;

    public static Result Validate(DateOnly from, DateOnly to)
    {
        if (from > to)
        {
            return Result.Failure(EntryErrors.InvalidDateRange);
        }

        int days = (to.DayNumber - from.DayNumber) + 1;
        if (days > MaxInclusiveDays)
        {
            return Result.Failure(EntryErrors.DateRangeTooLong);
        }

        return Result.Success();
    }
}

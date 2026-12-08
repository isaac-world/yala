using Yala.Domain.Common;

namespace Yala.Domain.Entries;

/// <summary>
/// Inclusive calendar days for logging a stretch at once.
/// The list-query window is <see cref="EntryRange"/>. This is a different check with the same cap.
/// </summary>
public static class LoggingSpan
{
    public static Result<IReadOnlyList<DateOnly>> Days(DateOnly start, DateOnly end)
    {
        if (start > end)
        {
            return Result<IReadOnlyList<DateOnly>>.Failure(EntryErrors.InvalidDateRange);
        }

        int count = (end.DayNumber - start.DayNumber) + 1;
        if (count > EntryRange.MaxInclusiveDays)
        {
            return Result<IReadOnlyList<DateOnly>>.Failure(EntryErrors.DateRangeTooLong);
        }

        DateOnly[] days = new DateOnly[count];
        for (int index = 0; index < count; index++)
        {
            days[index] = start.AddDays(index);
        }

        return Result<IReadOnlyList<DateOnly>>.Success(days);
    }
}

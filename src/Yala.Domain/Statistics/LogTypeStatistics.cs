namespace Yala.Domain.Statistics;

/// <summary>
/// Count, last date, days since, and streaks for one log type.
/// Dates after <c>today</c> never become the last date and never extend a streak.
/// Several entries on one day are one streak day. The count still counts every entry.
/// When streaks are not tracked, the streak fields are left empty.
/// </summary>
public static class LogTypeStatistics
{
    public static LogTypeSummary Calculate(
        IEnumerable<EntryDateCount> entries,
        StatsWindow period,
        DateOnly today,
        bool trackStreaks)
    {
        ArgumentNullException.ThrowIfNull(entries);
        ArgumentNullException.ThrowIfNull(period);

        Dictionary<DateOnly, int> byDay = [];
        foreach (EntryDateCount entry in entries)
        {
            if (entry.Count <= 0)
            {
                continue;
            }

            byDay[entry.Date] = byDay.TryGetValue(entry.Date, out int count) ? count + entry.Count : entry.Count;
        }

        int total = 0;
        foreach ((DateOnly date, int count) in byDay)
        {
            if (period.Includes(date))
            {
                total += count;
            }
        }

        List<DateOnly> days = byDay.Keys.Where(date => date <= today).OrderBy(date => date).ToList();
        DateOnly? last = days.Count == 0 ? null : days[^1];
        int? daysSince = last is DateOnly lastDate ? today.DayNumber - lastDate.DayNumber : null;
        if (!trackStreaks)
        {
            return new LogTypeSummary(total, last, daysSince, null, null);
        }

        (int current, int longest) = Streaks(days, today);
        return new LogTypeSummary(total, last, daysSince, current, longest);
    }

    private static (int Current, int Longest) Streaks(List<DateOnly> days, DateOnly today)
    {
        if (days.Count == 0)
        {
            return (0, 0);
        }

        int longest = 1;
        int run = 1;
        for (int index = 1; index < days.Count; index++)
        {
            if (days[index] == days[index - 1].AddDays(1))
            {
                run++;
                if (run > longest)
                {
                    longest = run;
                }
            }
            else
            {
                run = 1;
            }
        }

        DateOnly last = days[^1];
        int current = last == today || last == today.AddDays(-1) ? run : 0;
        return (current, longest);
    }
}

public sealed record LogTypeSummary(
    int Count,
    DateOnly? LastDate,
    int? DaysSinceLast,
    int? CurrentStreak,
    int? LongestStreak);

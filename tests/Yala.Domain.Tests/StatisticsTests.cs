using Yala.Domain.Statistics;

namespace Yala.Domain.Tests;

public sealed class StatsWindowTests
{
    [Fact]
    public void For_Month_IsThatCalendarMonth()
    {
        StatsWindow november = StatsWindow.For(StatsPeriod.Month, new DateOnly(2026, 11, 24));
        StatsWindow leapFebruary = StatsWindow.For(StatsPeriod.Month, new DateOnly(2024, 2, 10));
        StatsWindow february = StatsWindow.For(StatsPeriod.Month, new DateOnly(2025, 2, 10));
        StatsWindow december = StatsWindow.For(StatsPeriod.Month, new DateOnly(2026, 12, 1));

        november.Start.Should().Be(new DateOnly(2026, 11, 1));
        november.End.Should().Be(new DateOnly(2026, 11, 30));
        november.Includes(new DateOnly(2026, 11, 1)).Should().BeTrue();
        november.Includes(new DateOnly(2026, 11, 30)).Should().BeTrue();
        november.Includes(new DateOnly(2026, 10, 31)).Should().BeFalse();
        november.Includes(new DateOnly(2026, 12, 1)).Should().BeFalse();
        leapFebruary.End.Should().Be(new DateOnly(2024, 2, 29));
        february.End.Should().Be(new DateOnly(2025, 2, 28));
        december.Start.Should().Be(new DateOnly(2026, 12, 1));
        december.End.Should().Be(new DateOnly(2026, 12, 31));
    }

    [Fact]
    public void For_Year_IsThatCalendarYear()
    {
        StatsWindow year = StatsWindow.For(StatsPeriod.Year, new DateOnly(2026, 6, 15));

        year.Start.Should().Be(new DateOnly(2026, 1, 1));
        year.End.Should().Be(new DateOnly(2026, 12, 31));
        year.Includes(new DateOnly(2026, 1, 1)).Should().BeTrue();
        year.Includes(new DateOnly(2026, 12, 31)).Should().BeTrue();
        year.Includes(new DateOnly(2025, 12, 31)).Should().BeFalse();
        year.Includes(new DateOnly(2027, 1, 1)).Should().BeFalse();
    }

    [Fact]
    public void For_All_HasNoBounds()
    {
        StatsWindow all = StatsWindow.For(StatsPeriod.All, new DateOnly(2026, 11, 24));

        all.Start.Should().BeNull();
        all.End.Should().BeNull();
        all.Includes(new DateOnly(1, 1, 1)).Should().BeTrue();
        all.Includes(new DateOnly(9999, 12, 31)).Should().BeTrue();
    }

    [Fact]
    public void Includes_OpenBound_KeepsTheOtherSide()
    {
        StatsWindow from = new(new DateOnly(2026, 11, 10), null);
        StatsWindow until = new(null, new DateOnly(2026, 11, 10));
        DateOnly day = new(2026, 11, 10);

        from.Includes(day.AddDays(-1)).Should().BeFalse();
        from.Includes(day).Should().BeTrue();
        from.Includes(day.AddDays(1)).Should().BeTrue();
        until.Includes(day.AddDays(1)).Should().BeFalse();
        until.Includes(day).Should().BeTrue();
        until.Includes(day.AddDays(-1)).Should().BeTrue();
    }

    [Fact]
    public void For_UnknownPeriod_Throws()
    {
        Action act = () => StatsWindow.For((StatsPeriod)99, new DateOnly(2026, 11, 24));

        act.Should().Throw<ArgumentOutOfRangeException>();
    }
}

public sealed class StatsPeriodNamesTests
{
    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData("  ")]
    public void TryParse_Blank_IsMonth(string? text)
    {
        StatsPeriodNames.TryParse(text, out StatsPeriod period).Should().BeTrue();
        period.Should().Be(StatsPeriod.Month);
    }

    [Theory]
    [InlineData("month", StatsPeriod.Month)]
    [InlineData("YEAR", StatsPeriod.Year)]
    [InlineData(" All ", StatsPeriod.All)]
    public void TryParse_KnownName_AcceptsIt(string text, StatsPeriod expected)
    {
        StatsPeriodNames.TryParse(text, out StatsPeriod period).Should().BeTrue();
        period.Should().Be(expected);
        StatsPeriodNames.ToWire(period).Should().Be(text.Trim().ToLowerInvariant());
    }

    [Fact]
    public void TryParse_UnknownName_IsRejected()
    {
        StatsPeriodNames.TryParse("week", out StatsPeriod period).Should().BeFalse();
        period.Should().Be(default(StatsPeriod));
    }

    [Fact]
    public void ToWire_UnknownPeriod_Throws()
    {
        Action act = () => StatsPeriodNames.ToWire((StatsPeriod)99);

        act.Should().Throw<ArgumentOutOfRangeException>();
    }
}

public sealed class StatisticsErrorTests
{
    [Fact]
    public void InvalidPeriodAndDate_HaveStableCodes()
    {
        StatisticsErrors.InvalidPeriod.Code.Should().Be("invalid_period");
        StatisticsErrors.InvalidPeriod.Message.Should().Be("Period must be month, year, or all.");
        StatisticsErrors.InvalidDate.Code.Should().Be("invalid_date");
        StatisticsErrors.InvalidDate.Message.Should().Be("today is required, and dates must be YYYY-MM-DD.");
    }
}

public sealed class CalendarDateTests
{
    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData("  ")]
    [InlineData("2026-11-24T00:00:00")]
    [InlineData("11/24/2026")]
    [InlineData("2026-2-1")]
    [InlineData("2026-02-31")]
    [InlineData("2026-13-01")]
    public void TryParse_NotACalendarDate_IsRejected(string? text)
    {
        CalendarDate.TryParse(text, out DateOnly date).Should().BeFalse();
        date.Should().Be(default(DateOnly));
    }

    [Fact]
    public void TryParse_ExactDate_Trims()
    {
        CalendarDate.TryParse(" 2026-11-24 ", out DateOnly date).Should().BeTrue();
        date.Should().Be(new DateOnly(2026, 11, 24));
    }
}

public sealed class LogTypeStatisticsTests
{
    private static readonly DateOnly Today = new(2026, 11, 24);

    [Fact]
    public void Calculate_NoEntries_IsEmpty()
    {
        LogTypeSummary summary = Summarize(Month(2026, 11), true);

        summary.Count.Should().Be(0);
        summary.LastDate.Should().BeNull();
        summary.DaysSinceLast.Should().BeNull();
        summary.CurrentStreak.Should().Be(0);
        summary.LongestStreak.Should().Be(0);
    }

    [Fact]
    public void Calculate_MonthYearAndAll_CountOnlyThePeriod()
    {
        LogTypeSummary month = Summarize(
            Month(2026, 11),
            true,
            Day(2026, 10, 31, 1),
            Day(2026, 11, 1, 2),
            Day(2026, 11, 30, 1),
            Day(2026, 12, 1, 4));
        LogTypeSummary year = Summarize(
            StatsWindow.For(StatsPeriod.Year, Today),
            true,
            Day(2025, 12, 31, 1),
            Day(2026, 1, 1, 1),
            Day(2026, 11, 2, 1),
            Day(2027, 1, 1, 1));
        LogTypeSummary all = Summarize(
            StatsWindow.For(StatsPeriod.All, Today),
            true,
            Day(2025, 12, 31, 1),
            Day(2026, 11, 2, 1),
            Day(2027, 1, 1, 3));

        month.Count.Should().Be(3);
        year.Count.Should().Be(2);
        all.Count.Should().Be(5);
    }

    [Fact]
    public void Calculate_LastDateAndDaysSince_UseTheWholeHistory()
    {
        LogTypeSummary summary = Summarize(Month(2026, 10), true, Day(2026, 11, 20));

        summary.Count.Should().Be(0);
        summary.LastDate.Should().Be(new DateOnly(2026, 11, 20));
        summary.DaysSinceLast.Should().Be(4);
    }

    [Fact]
    public void Calculate_LastEntryTodayOrYesterday_KeepsTheCurrentStreak()
    {
        LogTypeSummary today = Summarize(Month(2026, 11), true, Day(2026, 11, 22), Day(2026, 11, 23), Day(2026, 11, 24));
        LogTypeSummary yesterday = Summarize(Month(2026, 11), true, Day(2026, 11, 22), Day(2026, 11, 23));

        today.CurrentStreak.Should().Be(3);
        today.LongestStreak.Should().Be(3);
        today.DaysSinceLast.Should().Be(0);
        yesterday.CurrentStreak.Should().Be(2);
        yesterday.DaysSinceLast.Should().Be(1);
        yesterday.LongestStreak.Should().Be(2);
    }

    [Fact]
    public void Calculate_LastEntryTwoDaysAgo_BreaksTheCurrentStreak()
    {
        LogTypeSummary summary = Summarize(Month(2026, 11), true, Day(2026, 11, 22));

        summary.CurrentStreak.Should().Be(0);
        summary.LongestStreak.Should().Be(1);
        summary.DaysSinceLast.Should().Be(2);
        summary.LastDate.Should().Be(new DateOnly(2026, 11, 22));
    }

    [Fact]
    public void Calculate_TwoEntriesOnOneDay_AreOneStreakDay()
    {
        LogTypeSummary summary = Summarize(
            Month(2026, 11),
            true,
            Day(2026, 11, 23, 1),
            Day(2026, 11, 24, 1),
            Day(2026, 11, 24, 1));

        summary.Count.Should().Be(3);
        summary.CurrentStreak.Should().Be(2);
        summary.LongestStreak.Should().Be(2);
    }

    [Fact]
    public void Calculate_LongestStreak_SurvivesAGap()
    {
        LogTypeSummary summary = Summarize(
            Month(2026, 11),
            true,
            Day(2026, 11, 1),
            Day(2026, 11, 2),
            Day(2026, 11, 3),
            Day(2026, 11, 4),
            Day(2026, 11, 5),
            Day(2026, 11, 23),
            Day(2026, 11, 24));

        summary.CurrentStreak.Should().Be(2);
        summary.LongestStreak.Should().Be(5);
    }

    [Fact]
    public void Calculate_ShorterRunAfterTheLongest_DoesNotReplaceIt()
    {
        LogTypeSummary summary = Summarize(
            Month(2026, 11),
            true,
            Day(2026, 11, 1),
            Day(2026, 11, 2),
            Day(2026, 11, 3),
            Day(2026, 11, 4),
            Day(2026, 11, 10),
            Day(2026, 11, 11));

        summary.CurrentStreak.Should().Be(0);
        summary.LongestStreak.Should().Be(4);
        summary.LastDate.Should().Be(new DateOnly(2026, 11, 11));
    }

    [Fact]
    public void Calculate_FutureEntry_DoesNotCountAsTheLastDate()
    {
        LogTypeSummary summary = Summarize(
            Month(2026, 11),
            true,
            Day(2026, 11, 20),
            Day(2026, 11, 30, 2));

        summary.Count.Should().Be(3);
        summary.LastDate.Should().Be(new DateOnly(2026, 11, 20));
        summary.DaysSinceLast.Should().Be(4);
        summary.CurrentStreak.Should().Be(0);
        summary.LongestStreak.Should().Be(1);
    }

    [Fact]
    public void Calculate_OnlyFutureEntries_HaveNoLastDate()
    {
        LogTypeSummary summary = Summarize(Month(2026, 11), true, Day(2026, 11, 30), Day(2026, 12, 1));

        summary.Count.Should().Be(1);
        summary.LastDate.Should().BeNull();
        summary.DaysSinceLast.Should().BeNull();
        summary.CurrentStreak.Should().Be(0);
        summary.LongestStreak.Should().Be(0);
    }

    [Fact]
    public void Calculate_FutureDay_DoesNotExtendTheStreak()
    {
        LogTypeSummary summary = Summarize(
            Month(2026, 11),
            true,
            Day(2026, 11, 23),
            Day(2026, 11, 24),
            Day(2026, 11, 25));

        summary.CurrentStreak.Should().Be(2);
        summary.LongestStreak.Should().Be(2);
        summary.LastDate.Should().Be(Today);
    }

    [Fact]
    public void Calculate_StreakCrossesMonthAndLeapDay()
    {
        DateOnly leapToday = new(2024, 3, 1);
        LogTypeSummary summary = LogTypeStatistics.Calculate(
            [
                new EntryDateCount(new DateOnly(2024, 2, 28), 1),
                new EntryDateCount(new DateOnly(2024, 2, 29), 1),
                new EntryDateCount(leapToday, 1),
            ],
            StatsWindow.For(StatsPeriod.Month, leapToday),
            leapToday,
            trackStreaks: true);

        summary.Count.Should().Be(1);
        summary.CurrentStreak.Should().Be(3);
        summary.LongestStreak.Should().Be(3);
        summary.LastDate.Should().Be(leapToday);
    }

    [Fact]
    public void Calculate_UnsortedDatesAndEmptyCounts_StillMerge()
    {
        LogTypeSummary summary = Summarize(
            Month(2026, 11),
            true,
            Day(2026, 11, 24, 1),
            Day(2026, 11, 22, 0),
            Day(2026, 11, 23, -2),
            Day(2026, 11, 22, 2),
            Day(2026, 11, 23, 3));

        summary.Count.Should().Be(6);
        summary.LastDate.Should().Be(Today);
        summary.CurrentStreak.Should().Be(3);
        summary.DaysSinceLast.Should().Be(0);
    }

    [Fact]
    public void Calculate_TrackStreaksOff_LeavesStreaksEmpty()
    {
        LogTypeSummary summary = Summarize(
            Month(2026, 11),
            false,
            Day(2026, 11, 22),
            Day(2026, 11, 23),
            Day(2026, 11, 24, 2));

        summary.Count.Should().Be(4);
        summary.LastDate.Should().Be(Today);
        summary.DaysSinceLast.Should().Be(0);
        summary.CurrentStreak.Should().BeNull();
        summary.LongestStreak.Should().BeNull();
    }

    [Fact]
    public void Calculate_TrackStreaksOffAndNothingLogged_LeavesDaysEmptyToo()
    {
        LogTypeSummary summary = Summarize(Month(2026, 11), false);

        summary.Count.Should().Be(0);
        summary.LastDate.Should().BeNull();
        summary.DaysSinceLast.Should().BeNull();
        summary.CurrentStreak.Should().BeNull();
        summary.LongestStreak.Should().BeNull();
    }

    [Fact]
    public void Calculate_NullEntriesOrPeriod_Throws()
    {
        StatsWindow period = Month(2026, 11);
        Action noEntries = () => LogTypeStatistics.Calculate(null!, period, Today, true);
        Action noPeriod = () => LogTypeStatistics.Calculate([], null!, Today, true);

        noEntries.Should().Throw<ArgumentNullException>();
        noPeriod.Should().Throw<ArgumentNullException>();
    }

    private static StatsWindow Month(int year, int month)
    {
        return StatsWindow.For(StatsPeriod.Month, new DateOnly(year, month, 1));
    }

    private static EntryDateCount Day(int year, int month, int day, int count = 1)
    {
        return new EntryDateCount(new DateOnly(year, month, day), count);
    }

    private static LogTypeSummary Summarize(StatsWindow period, bool trackStreaks, params EntryDateCount[] entries)
    {
        return LogTypeStatistics.Calculate(entries, period, Today, trackStreaks);
    }
}

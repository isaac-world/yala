using System.Globalization;

using Reqnroll;

using Yala.Application.Statistics;
using Yala.Application.Tests.Support;
using Yala.Domain.Tracks;
using Yala.Domain.Users;

namespace Yala.Application.Tests.Features.Statistics;

[Binding]
public sealed class StatisticsSteps
{
    private readonly AuthWorld _world;

    public StatisticsSteps(AuthWorld world)
    {
        _world = world;
    }

    [When("I stop tracking streaks for {string}")]
    public async Task StopTrackingStreaks(string logTypeName)
    {
        User user = CurrentUser();
        LogType logType = LogTypeNamed(user.Id, logTypeName);
        _world.LastLogTypeResult = await _world.LogTypes.UpdateAsync(
            user.Id,
            logType.Id,
            null,
            null,
            null,
            null,
            false,
            false,
            CancellationToken.None);
        _world.LastLogTypeResult.IsSuccess.Should().BeTrue(_world.LastLogTypeResult.Error.Message);
    }

    [When("I ask for statistics on {string}")]
    public Task AskForDefaultStatistics(string today)
    {
        return Ask(null, null, today);
    }

    [When("I ask for {string} statistics on {string}")]
    public Task AskForStatistics(string period, string today)
    {
        return Ask(period, null, today);
    }

    [When("I ask for {string} statistics on {string} for {string}")]
    public Task AskForStatisticsOnReference(string period, string today, string reference)
    {
        return Ask(period, reference, today);
    }

    [Then("the statistics period is {string} from {string} to {string}")]
    public void PeriodIs(string period, string start, string end)
    {
        TrackStats stats = Stats();
        stats.Period.Should().Be(period);
        stats.Start.Should().Be(ParseDate(start));
        stats.End.Should().Be(ParseDate(end));
    }

    [Then("the statistics period is {string} and open")]
    public void PeriodIsOpen(string period)
    {
        TrackStats stats = Stats();
        stats.Period.Should().Be(period);
        stats.Start.Should().BeNull();
        stats.End.Should().BeNull();
    }

    [Then("the statistics log types are:")]
    public void LogTypesAre(Table table)
    {
        TrackStats stats = Stats();
        stats.LogTypes.Select(item => item.Name).Should().Equal(table.Rows.Select(row => row["name"]));
    }

    [Then("{string} has a count of {int}")]
    public void CountIs(string logTypeName, int count)
    {
        Item(logTypeName).Count.Should().Be(count);
    }

    [Then("{string} has no last date")]
    public void NoLastDate(string logTypeName)
    {
        Item(logTypeName).LastDate.Should().BeNull();
    }

    [Then("{string} has no days since")]
    public void NoDaysSince(string logTypeName)
    {
        Item(logTypeName).DaysSinceLast.Should().BeNull();
    }

    [Then("{string} was last logged on {string}")]
    public void LastLoggedOn(string logTypeName, string date)
    {
        Item(logTypeName).LastDate.Should().Be(ParseDate(date));
    }

    [Then("{string} has days since {int}")]
    public void DaysSince(string logTypeName, int days)
    {
        Item(logTypeName).DaysSinceLast.Should().Be(days);
    }

    [Then("{string} has a current streak of {int}")]
    public void CurrentStreak(string logTypeName, int streak)
    {
        StatsItem item = Item(logTypeName);
        item.TrackStreaks.Should().BeTrue();
        item.CurrentStreak.Should().Be(streak);
    }

    [Then("{string} has a longest streak of {int}")]
    public void LongestStreak(string logTypeName, int streak)
    {
        StatsItem item = Item(logTypeName);
        item.TrackStreaks.Should().BeTrue();
        item.LongestStreak.Should().Be(streak);
    }

    [Then("{string} does not show streaks")]
    public void DoesNotShowStreaks(string logTypeName)
    {
        StatsItem item = Item(logTypeName);
        item.TrackStreaks.Should().BeFalse();
        item.CurrentStreak.Should().BeNull();
        item.LongestStreak.Should().BeNull();
    }

    private async Task Ask(string? period, string? reference, string today)
    {
        User user = CurrentUser();
        Track track = _world.Store.Tracks.Single(item => item.UserId == user.Id && item.IsDefault);
        _world.LastStats = await _world.Stats.GetAsync(
            user.Id,
            [track.Id],
            period,
            reference,
            today,
            CancellationToken.None);
        _world.LastStats.IsSuccess.Should().BeTrue(_world.LastStats.Error.Message);
    }

    private TrackStats Stats()
    {
        return _world.LastStats!.GetValueOrThrow();
    }

    private StatsItem Item(string logTypeName)
    {
        return Stats().LogTypes.Single(item => item.Name == logTypeName);
    }

    private User CurrentUser()
    {
        return _world.Store.Users.Should().ContainSingle().Subject;
    }

    private LogType LogTypeNamed(Guid userId, string name)
    {
        HashSet<Guid> trackIds = _world.Store.Tracks.Where(track => track.UserId == userId).Select(track => track.Id).ToHashSet();
        return _world.Store.LogTypes.Single(logType => trackIds.Contains(logType.TrackId) && logType.Name == name);
    }

    private static DateOnly ParseDate(string value)
    {
        return DateOnly.ParseExact(value, "yyyy-MM-dd", CultureInfo.InvariantCulture);
    }
}

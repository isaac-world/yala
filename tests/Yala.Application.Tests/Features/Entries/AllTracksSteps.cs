using System.Globalization;

using Reqnroll;

using Yala.Application.Entries;
using Yala.Application.Statistics;
using Yala.Application.Tests.Support;
using Yala.Domain.Entries;
using Yala.Domain.Tracks;
using Yala.Domain.Users;

namespace Yala.Application.Tests.Features.Entries;

[Binding]
public sealed class AllTracksSteps
{
    private readonly AuthWorld _world;

    public AllTracksSteps(AuthWorld world)
    {
        _world = world;
    }

    [When("I list entries from {string} to {string} across every track")]
    public Task ListAcrossTracks(string from, string to)
    {
        return List(CurrentUser(), null, null, from, to, expectSuccess: true);
    }

    [When("I list entries from {string} to {string} on track {string}")]
    public Task ListOnTrack(string from, string to, string trackName)
    {
        User user = CurrentUser();
        Track track = TrackNamed(user.Id, trackName);
        return List(user, [track.Id], null, from, to, expectSuccess: true);
    }

    [When("I list entries from {string} to {string} on tracks:")]
    public Task ListOnTracks(string from, string to, Table table)
    {
        return List(CurrentUser(), TrackIds(CurrentUser(), table), null, from, to, expectSuccess: true);
    }

    [When("I list entries of {string} from {string} to {string} on tracks:")]
    public Task ListLogTypeOnTracks(string logTypeName, string from, string to, Table table)
    {
        User user = CurrentUser();
        LogType logType = LogTypeNamed(user.Id, logTypeName);
        return List(user, TrackIds(user, table), logType.Id, from, to, expectSuccess: true);
    }

    [When("I try to list entries of {string} from {string} to {string} on tracks:")]
    public Task TryListLogTypeOnTracks(string logTypeName, string from, string to, Table table)
    {
        User user = CurrentUser();
        LogType logType = LogTypeNamed(user.Id, logTypeName);
        return List(user, TrackIds(user, table), logType.Id, from, to, expectSuccess: false);
    }

    [When("I list entries of {string} from {string} to {string} across every track")]
    public Task ListLogTypeAcrossTracks(string logTypeName, string from, string to)
    {
        User user = CurrentUser();
        LogType logType = LogTypeNamed(user.Id, logTypeName);
        return List(user, null, logType.Id, from, to, expectSuccess: true);
    }

    [When("I list every entry of {string} across every track")]
    public Task ListLogTypeHistoryAcrossTracks(string logTypeName)
    {
        User user = CurrentUser();
        LogType logType = LogTypeNamed(user.Id, logTypeName);
        return List(user, null, logType.Id, null, null, expectSuccess: true);
    }

    [When("I list entries from {string} to {string} across every track for {string}")]
    public Task ListAcrossTracksFor(string from, string to, string email)
    {
        return List(UserByEmail(email), null, null, from, to, expectSuccess: true);
    }

    [When("I try to list entries from {string} to {string} across every track")]
    public Task TryListAcrossTracks(string from, string to)
    {
        return List(CurrentUser(), null, null, from, to, expectSuccess: false);
    }

    [When("I ask for statistics on {string} across every track")]
    public Task AskAcrossTracks(string today)
    {
        return Ask(CurrentUser(), null, today, expectSuccess: true);
    }

    [When("I ask for statistics on {string} for track {string}")]
    public Task AskForTrack(string today, string trackName)
    {
        User user = CurrentUser();
        Track track = TrackNamed(user.Id, trackName);
        return Ask(user, [track.Id], today, expectSuccess: true);
    }

    [When("I ask for statistics on {string} for tracks:")]
    public Task AskForTracks(string today, Table table)
    {
        User user = CurrentUser();
        return Ask(user, TrackIds(user, table), today, expectSuccess: true);
    }

    [When("I ask for statistics on {string} across every track for {string}")]
    public Task AskAcrossTracksFor(string today, string email)
    {
        return Ask(UserByEmail(email), null, today, expectSuccess: true);
    }

    [Then("the listed entries for {string} are:")]
    public void ListedEntriesFor(string email, Table table)
    {
        User user = UserByEmail(email);
        IReadOnlyList<EntryDetails> listed = _world.LastEntryList!.GetValueOrThrow();
        listed.Should().HaveCount(table.RowCount);
        for (int index = 0; index < table.RowCount; index++)
        {
            DataTableRow row = table.Rows[index];
            EntryDetails entry = listed[index];
            entry.Date.Should().Be(ParseDate(row["date"]));
            LogTypeNamed(user.Id, row["logType"]).Id.Should().Be(entry.LogTypeId);
            entry.Note.Should().Be(row["note"]);
            TrackNamed(user.Id, row["track"]).Id.Should().Be(entry.TrackId);
        }
    }

    [Then("the listed entries are empty")]
    public void ListedEntriesAreEmpty()
    {
        _world.LastEntryList!.GetValueOrThrow().Should().BeEmpty();
    }

    [Then("the list is rejected because the date range is invalid")]
    public void DateRangeInvalid()
    {
        _world.LastEntryList!.Error.Should().Be(EntryErrors.InvalidDateRange);
    }

    [Then("the list is rejected because the date range is too long")]
    public void DateRangeTooLong()
    {
        _world.LastEntryList!.Error.Should().Be(EntryErrors.DateRangeTooLong);
    }

    [Then("the list is rejected because the log type is on another track")]
    public void LogTypeOnAnotherTrack()
    {
        _world.LastEntryList!.Error.Should().Be(EntryErrors.DifferentTrack);
    }

    [Then("the statistics have no track")]
    public void StatisticsHaveNoTrack()
    {
        Stats().TrackId.Should().BeNull();
    }

    [Then("the statistics track is {string}")]
    public void StatisticsTrackIs(string trackName)
    {
        User user = CurrentUser();
        Track track = TrackNamed(user.Id, trackName);
        TrackStats stats = Stats();
        stats.TrackId.Should().Be(track.Id);
        stats.LogTypes.Should().OnlyContain(item => item.TrackId == track.Id && item.TrackName == track.Name);
    }

    [Then("the statistics log types across tracks are:")]
    public void LogTypesAcrossTracks(Table table)
    {
        IReadOnlyList<StatsItem> items = Stats().LogTypes;
        items.Should().HaveCount(table.RowCount);
        for (int index = 0; index < table.RowCount; index++)
        {
            DataTableRow row = table.Rows[index];
            StatsItem item = items[index];
            item.Name.Should().Be(row["name"]);
            item.TrackName.Should().Be(row["track"]);
            TrackNamed(CurrentUser().Id, row["track"]).Id.Should().Be(item.TrackId);
        }
    }

    [Then("the statistics log types are empty")]
    public void LogTypesAreEmpty()
    {
        Stats().LogTypes.Should().BeEmpty();
    }

    [Then("{string} belongs to track {string}")]
    public void BelongsToTrack(string logTypeName, string trackName)
    {
        LogType logType = _world.Store.LogTypes.Single(item => item.Name == logTypeName);
        Track track = _world.Store.Tracks.Single(item => item.Id == logType.TrackId);
        track.Name.Should().Be(trackName);
        StatsItem item = Stats().LogTypes.Single(candidate => candidate.Name == logTypeName);
        item.TrackId.Should().Be(track.Id);
        item.TrackName.Should().Be(track.Name);
    }

    private async Task List(
        User user,
        IReadOnlyCollection<Guid>? trackIds,
        Guid? logTypeId,
        string? from,
        string? to,
        bool expectSuccess)
    {
        _world.LastEntryList = await _world.Entries.ListAsync(
            user.Id,
            trackIds,
            logTypeId,
            from is null ? null : ParseDate(from),
            to is null ? null : ParseDate(to),
            CancellationToken.None);
        if (expectSuccess)
        {
            _world.LastEntryList.IsSuccess.Should().BeTrue(_world.LastEntryList.Error.Message);
        }
    }

    private async Task Ask(User user, IReadOnlyCollection<Guid>? trackIds, string today, bool expectSuccess)
    {
        _world.LastStats = await _world.Stats.GetAsync(
            user.Id,
            trackIds,
            null,
            null,
            today,
            CancellationToken.None);
        if (expectSuccess)
        {
            _world.LastStats.IsSuccess.Should().BeTrue(_world.LastStats.Error.Message);
        }
    }

    private TrackStats Stats()
    {
        return _world.LastStats!.GetValueOrThrow();
    }

    private User CurrentUser()
    {
        return _world.Store.Users.Should().ContainSingle().Subject;
    }

    private User UserByEmail(string email)
    {
        string normalized = email.Trim().ToLowerInvariant();
        return _world.Store.Users.Single(user => user.Email.Value == normalized);
    }

    private Guid[] TrackIds(User user, Table table)
    {
        return table.Rows.Select(row => TrackNamed(user.Id, row["name"]).Id).ToArray();
    }

    private Track TrackNamed(Guid userId, string name)
    {
        return _world.Store.Tracks.Single(track => track.UserId == userId && track.Name == name);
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

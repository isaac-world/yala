using System.Globalization;

using Reqnroll;

using Yala.Application.Entries;
using Yala.Application.Tests.Support;
using Yala.Application.Tracks;
using Yala.Domain.Entries;
using Yala.Domain.Tracks;
using Yala.Domain.Users;

namespace Yala.Application.Tests.Features.Entries;

[Binding]
public sealed class EntrySteps
{
    private readonly AuthWorld _world;

    public EntrySteps(AuthWorld world)
    {
        _world = world;
    }

    [When("I add a log type named {string} on track {string}")]
    public async Task AddLogTypeOnTrack(string name, string trackName)
    {
        User user = CurrentUser();
        Track track = _world.Store.Tracks.Single(item => item.UserId == user.Id && item.Name == trackName);
        _world.LastLogTypeResult = await _world.LogTypes.CreateAsync(
            user.Id,
            track.Id,
            name,
            null,
            null,
            null,
            null,
            CancellationToken.None);
        _world.LastLogTypeResult.IsSuccess.Should().BeTrue(_world.LastLogTypeResult.Error.Message);
    }

    [When("I log {string} on {string} with note {string}")]
    public Task LogWithNote(string logTypeName, string date, string note)
    {
        return Log(logTypeName, date, note);
    }

    [When("I log {string} on {string} with no note")]
    public Task LogWithoutNote(string logTypeName, string date)
    {
        return Log(logTypeName, date, null);
    }

    [When("I log {string} on {string} with a note of {int} characters")]
    public Task LogLongNote(string logTypeName, string date, int length)
    {
        return Log(logTypeName, date, new string('a', length));
    }

    [When("I move the latest entry to {string}")]
    public async Task MoveLatest(string logTypeName)
    {
        User user = CurrentUser();
        Entry entry = LatestEntry();
        LogType logType = LogTypeNamed(user.Id, logTypeName);
        _world.LastEntryResult = await _world.Entries.UpdateAsync(
            user.Id,
            entry.Id,
            null,
            false,
            null,
            logType.Id,
            CancellationToken.None);
        if (_world.LastEntryResult.Error != EntryErrors.DifferentTrack)
        {
            _world.LastEntryResult.IsSuccess.Should().BeTrue(_world.LastEntryResult.Error.Message);
        }
    }

    [When("I list entries from {string} to {string}")]
    public async Task ListEntries(string from, string to)
    {
        User user = CurrentUser();
        Track track = DefaultTrack(user.Id);
        _world.LastEntryList = await _world.Entries.ListAsync(
            user.Id,
            [track.Id],
            null,
            ParseDate(from),
            ParseDate(to),
            CancellationToken.None);
        _world.LastEntryList.IsSuccess.Should().BeTrue(_world.LastEntryList.Error.Message);
    }

    [Then("the entry on {string} has note {string}")]
    public void EntryHasNote(string date, string note)
    {
        EntryOn(date).Note!.Value.Should().Be(note);
    }

    [Then("the entry on {string} has no note")]
    public void EntryHasNoNote(string date)
    {
        EntryOn(date).Note.Should().BeNull();
    }

    [Then("there are {int} entries of {string} on {string}")]
    public void EntriesOfTypeOnDate(int count, string logTypeName, string date)
    {
        LogType logType = LogTypeNamed(CurrentUser().Id, logTypeName);
        DateOnly parsed = ParseDate(date);
        _world.Store.Entries.Count(entry => entry.LogTypeId == logType.Id && entry.Date == parsed).Should().Be(count);
    }

    [Then("{string} has {int} entries")]
    public async Task LogTypeHasEntries(string logTypeName, int count)
    {
        User user = CurrentUser();
        LogType logType = LogTypeNamed(user.Id, logTypeName);
        IReadOnlyList<LogTypeDetails> list = (await _world.LogTypes.ListAsync(user.Id, logType.TrackId, CancellationToken.None)).GetValueOrThrow();
        list.Single(item => item.Id == logType.Id).EntryCount.Should().Be(count);
    }

    [Then("the default track has {int} entries")]
    public async Task TrackHasEntries(int count)
    {
        User user = CurrentUser();
        Track track = DefaultTrack(user.Id);
        TrackDetails details = (await _world.Tracks.GetAsync(user.Id, track.Id, CancellationToken.None)).GetValueOrThrow();
        details.EntryCount.Should().Be(count);
    }

    [Then("the entry is rejected because the note is too long")]
    public void NoteTooLong()
    {
        _world.LastEntryResult!.Error.Should().Be(EntryErrors.NoteTooLong);
    }

    [Then("there are no entries")]
    public void NoEntries()
    {
        _world.Store.Entries.Should().BeEmpty();
    }

    [Then("its entries are gone")]
    public async Task ItsEntriesAreGone()
    {
        _world.Store.Entries.Should().BeEmpty();
        User user = CurrentUser();
        Track track = DefaultTrack(user.Id);
        TrackDetails details = (await _world.Tracks.GetAsync(user.Id, track.Id, CancellationToken.None)).GetValueOrThrow();
        details.EntryCount.Should().Be(0);
    }

    [Then("the latest entry is a {string} entry")]
    public void LatestIs(string logTypeName)
    {
        LogType logType = LogTypeNamed(CurrentUser().Id, logTypeName);
        LatestEntry().LogTypeId.Should().Be(logType.Id);
    }

    [Then("the move is rejected because the log type is on another track")]
    public void MoveRejected()
    {
        _world.LastEntryResult!.Error.Should().Be(EntryErrors.DifferentTrack);
    }

    [Then("the listed entries are:")]
    public void ListedEntriesAre(Table table)
    {
        User user = CurrentUser();
        IReadOnlyList<EntryDetails> listed = _world.LastEntryList!.GetValueOrThrow();
        listed.Should().HaveCount(table.RowCount);
        bool hasTrack = table.ContainsColumn("track");
        for (int index = 0; index < table.RowCount; index++)
        {
            DataTableRow row = table.Rows[index];
            EntryDetails entry = listed[index];
            entry.Date.Should().Be(ParseDate(row["date"]));
            LogTypeNamed(user.Id, row["logType"]).Id.Should().Be(entry.LogTypeId);
            entry.Note.Should().Be(row["note"]);
            if (hasTrack)
            {
                TrackNamed(user.Id, row["track"]).Id.Should().Be(entry.TrackId);
            }
        }
    }

    private async Task Log(string logTypeName, string date, string? note)
    {
        User user = CurrentUser();
        LogType logType = LogTypeNamed(user.Id, logTypeName);
        _world.LastEntryResult = await _world.Entries.CreateAsync(
            user.Id,
            logType.Id,
            ParseDate(date),
            note,
            CancellationToken.None);
        if (_world.LastEntryResult.Error != EntryErrors.NoteTooLong)
        {
            _world.LastEntryResult.IsSuccess.Should().BeTrue(_world.LastEntryResult.Error.Message);
            _world.Time.UtcNow = _world.Time.UtcNow.AddSeconds(1);
        }
    }

    private Entry EntryOn(string date)
    {
        DateOnly parsed = ParseDate(date);
        return _world.Store.Entries.Single(entry => entry.Date == parsed);
    }

    private Entry LatestEntry()
    {
        return _world.Store.Entries
            .OrderBy(entry => entry.CreatedAt)
            .ThenBy(entry => entry.Id)
            .Last();
    }

    private User CurrentUser()
    {
        return _world.Store.Users.Should().ContainSingle().Subject;
    }

    private Track DefaultTrack(Guid userId)
    {
        return _world.Store.Tracks.Single(track => track.UserId == userId && track.IsDefault);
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

using System.Globalization;

using Reqnroll;

using Yala.Application.Data;
using Yala.Application.Entries;
using Yala.Application.Tests.Support;
using Yala.Domain.Common;
using Yala.Domain.Entries;
using Yala.Domain.Tracks;
using Yala.Domain.Users;

namespace Yala.Application.Tests.Features.Entries;

[Binding]
public sealed class LoggingDateRangeSteps
{
    private static readonly System.Text.Json.JsonSerializerOptions Json = new(System.Text.Json.JsonSerializerDefaults.Web);

    private readonly AuthWorld _world;

    public LoggingDateRangeSteps(AuthWorld world)
    {
        _world = world;
    }

    [When("I log {string} from {string} until {string} with note {string}")]
    public Task LogRangeWithNote(string logTypeName, string start, string end, string note)
    {
        return LogRange(logTypeName, start, end, note);
    }

    [When("I log {string} from {string} until {string} with no note")]
    public Task LogRangeWithoutNote(string logTypeName, string start, string end)
    {
        return LogRange(logTypeName, start, end, null);
    }

    [When("I log {string} from {string} until {string} with a note of {int} characters")]
    public Task LogRangeWithLongNote(string logTypeName, string start, string end, int length)
    {
        return LogRange(logTypeName, start, end, new string('a', length));
    }

    [When("I delete the {string} entry on {string}")]
    public async Task DeleteEntry(string logTypeName, string date)
    {
        User user = CurrentUser();
        Entry entry = EntryOf(user, logTypeName, date);
        Result result = await _world.Entries.DeleteAsync(user.Id, entry.Id, CancellationToken.None);
        result.IsSuccess.Should().BeTrue(result.Error.Message);
    }

    [When("I delete the range of the {string} entry on {string}")]
    public async Task DeleteRange(string logTypeName, string date)
    {
        User user = CurrentUser();
        Entry entry = EntryOf(user, logTypeName, date);
        _world.LastCommand = await _world.Entries.DeleteRangeAsync(user.Id, entry.Id, CancellationToken.None);
        if (_world.LastCommand.Error != EntryErrors.NotInRange)
        {
            _world.LastCommand.IsSuccess.Should().BeTrue(_world.LastCommand.Error.Message);
        }
    }

    [When("I move the {string} entry on {string} to date {string}")]
    public async Task MoveDate(string logTypeName, string date, string nextDate)
    {
        User user = CurrentUser();
        Entry entry = EntryOf(user, logTypeName, date);
        _world.LastEntryResult = await _world.Entries.UpdateAsync(
            user.Id,
            entry.Id,
            ParseDate(nextDate),
            false,
            null,
            null,
            CancellationToken.None);
        _world.LastEntryResult.IsSuccess.Should().BeTrue(_world.LastEntryResult.Error.Message);
    }

    [When("I move the {string} entry on {string} to log type {string}")]
    public async Task MoveLogType(string logTypeName, string date, string nextLogTypeName)
    {
        User user = CurrentUser();
        Entry entry = EntryOf(user, logTypeName, date);
        LogType next = LogTypeNamed(user.Id, nextLogTypeName);
        _world.LastEntryResult = await _world.Entries.UpdateAsync(
            user.Id,
            entry.Id,
            null,
            false,
            null,
            next.Id,
            CancellationToken.None);
        _world.LastEntryResult.IsSuccess.Should().BeTrue(_world.LastEntryResult.Error.Message);
    }

    [When("I set the note on {string} to {string}")]
    public async Task SetNote(string date, string note)
    {
        User user = CurrentUser();
        Entry entry = EntriesFor(user).Single(item => item.Date == ParseDate(date));
        _world.LastEntryResult = await _world.Entries.UpdateAsync(
            user.Id,
            entry.Id,
            null,
            true,
            note,
            null,
            CancellationToken.None);
        _world.LastEntryResult.IsSuccess.Should().BeTrue(_world.LastEntryResult.Error.Message);
    }

    [When("I import the export into {string} without range indexes")]
    public async Task ImportWithoutRangeIndexes(string email)
    {
        User user = UserByEmail(email);
        ExportDocument source = _world.LastExport!;
        source.Should().NotBeNull();
        List<ExportEntry> stripped = source.Entries!.Select(entry => entry with { Range = null }).ToList();
        _world.LastImport = await _world.Exports.ImportAsync(
            user.Id,
            source with { Entries = stripped },
            CancellationToken.None);
        _world.LastImport.IsSuccess.Should().BeTrue(_world.LastImport.Error.Message);
    }

    [Then("the range result created {int} and skipped {int}")]
    public void RangeResult(int createdCount, int skippedCount)
    {
        CreatedEntryRange created = _world.LastRangeResult!.GetValueOrThrow();
        created.CreatedCount.Should().Be(createdCount);
        created.SkippedCount.Should().Be(skippedCount);
        created.Created.Should().HaveCount(createdCount);
        if (createdCount == 0)
        {
            created.RangeId.Should().BeNull();
        }
    }

    [Then("those created entries share one range id")]
    public void CreatedEntriesShareRangeId()
    {
        CreatedEntryRange created = _world.LastRangeResult!.GetValueOrThrow();
        created.Created.Count.Should().BeGreaterThan(1);
        created.RangeId.Should().NotBeNull();
        Guid rangeId = created.RangeId!.Value;
        rangeId.Version.Should().Be(7);
        created.Created.Should().OnlyContain(entry => entry.RangeId == rangeId);
        foreach (EntryDetails details in created.Created)
        {
            _world.Store.Entries.Single(entry => entry.Id == details.Id).RangeId.Should().Be(rangeId);
        }
    }

    [Then("the created entry has no range id")]
    public void CreatedEntryHasNoRangeId()
    {
        CreatedEntryRange created = _world.LastRangeResult!.GetValueOrThrow();
        created.RangeId.Should().BeNull();
        EntryDetails details = created.Created.Should().ContainSingle().Subject;
        details.RangeId.Should().BeNull();
        _world.Store.Entries.Single(entry => entry.Id == details.Id).RangeId.Should().BeNull();
    }

    [Then("the range is rejected because {string}")]
    public void RangeRejected(string code)
    {
        _world.LastRangeResult.Should().NotBeNull();
        _world.LastRangeResult!.IsFailure.Should().BeTrue();
        _world.LastRangeResult.Error.Code.Should().Be(code);
    }

    [Then("the range delete is rejected because {string}")]
    public void RangeDeleteRejected(string code)
    {
        _world.LastCommand.Should().NotBeNull();
        _world.LastCommand!.IsFailure.Should().BeTrue();
        _world.LastCommand.Error.Code.Should().Be(code);
    }

    [Then("there is a {string} entry on every day from {string} to {string}")]
    public void EntryOnEveryDay(string logTypeName, string start, string end)
    {
        User user = CurrentUser();
        DateOnly from = ParseDate(start);
        DateOnly to = ParseDate(end);
        for (DateOnly day = from; day <= to; day = day.AddDays(1))
        {
            EntryOf(user, logTypeName, day).Should().NotBeNull();
        }
    }

    [Then("the {string} entry on {string} has note {string}")]
    public void EntryHasNote(string logTypeName, string date, string note)
    {
        EntryOf(CurrentUser(), logTypeName, date).Note!.Value.Should().Be(note);
    }

    [Then("the {string} entry on {string} has no note")]
    public void EntryHasNoNote(string logTypeName, string date)
    {
        EntryOf(CurrentUser(), logTypeName, date).Note.Should().BeNull();
    }

    [Then("the {string} entry on {string} has no range id")]
    public void EntryHasNoRangeId(string logTypeName, string date)
    {
        EntryOf(CurrentUser(), logTypeName, date).RangeId.Should().BeNull();
    }

    [Then("there is no {string} entry on {string}")]
    public void NoEntry(string logTypeName, string date)
    {
        EntriesOf(CurrentUser(), logTypeName, ParseDate(date)).Should().BeEmpty();
    }

    [Then("the {string} entries on {string} and {string} share a range id")]
    public void TwoEntriesShareRangeId(string logTypeName, string first, string second)
    {
        User user = CurrentUser();
        Guid? left = EntryOf(user, logTypeName, first).RangeId;
        Guid? right = EntryOf(user, logTypeName, second).RangeId;
        left.Should().NotBeNull();
        left.Should().Be(right);
        left!.Value.Version.Should().Be(7);
    }

    [Then("the export groups {string} through {string} under one range index and omits {string}")]
    public void ExportGroups(string start, string end, string omitted)
    {
        ExportDocument document = _world.LastExport!;
        document.Should().NotBeNull();
        document.Version.Should().Be(ExportDocument.CurrentVersion);
        DateOnly from = ParseDate(start);
        DateOnly to = ParseDate(end);
        List<ExportEntry> grouped = document.Entries!
            .Where(entry => entry.Date >= from && entry.Date <= to)
            .ToList();
        grouped.Should().NotBeEmpty();
        int index = grouped[0].Range!.Value;
        grouped[0].Range.Should().NotBeNull();
        grouped.Should().OnlyContain(entry => entry.Range == index);
        document.Entries.Should().Contain(entry => entry.Date == from && entry.Range == index);
        document.Entries.Should().Contain(entry => entry.Date == to && entry.Range == index);
        document.Entries.Single(entry => entry.Date == ParseDate(omitted)).Range.Should().BeNull();
        string json = System.Text.Json.JsonSerializer.Serialize(document, Json);
        json.Should().NotContain("\"range\":null");
    }

    [Then("{string} has one shared range from {string} through {string}")]
    public void UserHasSharedRange(string email, string start, string end)
    {
        User user = UserByEmail(email);
        DateOnly from = ParseDate(start);
        DateOnly to = ParseDate(end);
        List<Entry> entries = EntriesFor(user)
            .Where(entry => entry.Date >= from && entry.Date <= to)
            .ToList();
        entries.Should().NotBeEmpty();
        entries[0].RangeId.Should().NotBeNull();
        Guid rangeId = entries[0].RangeId!.Value;
        entries.Should().OnlyContain(entry => entry.RangeId == rangeId);
        entries.Should().Contain(entry => entry.Date == from);
        entries.Should().Contain(entry => entry.Date == to);
    }

    [Then("{string} has no range id on {string}")]
    public void UserHasNoRangeOn(string email, string date)
    {
        User user = UserByEmail(email);
        EntriesFor(user).Single(entry => entry.Date == ParseDate(date)).RangeId.Should().BeNull();
    }

    [Then("the shared range id differs between {string} and {string}")]
    public void RangeIdsDiffer(string leftEmail, string rightEmail)
    {
        Guid left = SharedRangeIdFor(UserByEmail(leftEmail));
        Guid right = SharedRangeIdFor(UserByEmail(rightEmail));
        left.Should().NotBe(right);
    }

    [Then("every entry owned by {string} has no range id")]
    public void NoRangeIds(string email)
    {
        List<Entry> entries = EntriesFor(UserByEmail(email)).ToList();
        entries.Should().NotBeEmpty();
        entries.Should().OnlyContain(entry => entry.RangeId == null);
    }

    private async Task LogRange(string logTypeName, string start, string end, string? note)
    {
        User user = CurrentUser();
        LogType logType = LogTypeNamed(user.Id, logTypeName);
        _world.LastRangeResult = await _world.Entries.CreateRangeAsync(
            user.Id,
            logType.Id,
            ParseDate(start),
            ParseDate(end),
            note,
            CancellationToken.None);
    }

    private Guid SharedRangeIdFor(User user)
    {
        return EntriesFor(user).Select(entry => entry.RangeId).Distinct().Single(rangeId => rangeId is not null)!.Value;
    }

    private Entry EntryOf(User user, string logTypeName, string date)
    {
        return EntryOf(user, logTypeName, ParseDate(date));
    }

    private Entry EntryOf(User user, string logTypeName, DateOnly date)
    {
        return EntriesOf(user, logTypeName, date).Should().ContainSingle().Subject;
    }

    private List<Entry> EntriesOf(User user, string logTypeName, DateOnly date)
    {
        LogType logType = LogTypeNamed(user.Id, logTypeName);
        return EntriesFor(user).Where(entry => entry.LogTypeId == logType.Id && entry.Date == date).ToList();
    }

    private List<Entry> EntriesFor(User user)
    {
        HashSet<Guid> trackIds = _world.Store.Tracks
            .Where(track => track.UserId == user.Id)
            .Select(track => track.Id)
            .ToHashSet();
        HashSet<Guid> logTypeIds = _world.Store.LogTypes
            .Where(logType => trackIds.Contains(logType.TrackId))
            .Select(logType => logType.Id)
            .ToHashSet();
        return _world.Store.Entries.Where(entry => logTypeIds.Contains(entry.LogTypeId)).ToList();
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

    private LogType LogTypeNamed(Guid userId, string name)
    {
        HashSet<Guid> trackIds = _world.Store.Tracks
            .Where(track => track.UserId == userId)
            .Select(track => track.Id)
            .ToHashSet();
        return _world.Store.LogTypes.Single(logType => trackIds.Contains(logType.TrackId) && logType.Name == name);
    }

    private static DateOnly ParseDate(string value)
    {
        return DateOnly.ParseExact(value, "yyyy-MM-dd", CultureInfo.InvariantCulture);
    }
}

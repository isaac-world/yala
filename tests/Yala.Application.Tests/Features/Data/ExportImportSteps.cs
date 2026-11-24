using System.Globalization;

using Reqnroll;

using Yala.Application.Data;
using Yala.Application.Tests.Support;
using Yala.Domain.Entries;
using Yala.Domain.Tracks;
using Yala.Domain.Users;

namespace Yala.Application.Tests.Features.Data;

[Binding]
public sealed class ExportImportSteps
{
    private readonly AuthWorld _world;

    public ExportImportSteps(AuthWorld world)
    {
        _world = world;
    }

    [When("I export the signed-in user's data")]
    public async Task ExportSignedInUser()
    {
        User user = OnlyUser();
        _world.LastExport = await _world.Exports.ExportAsync(user.Id, CancellationToken.None);
    }

    [When("I import the export into {string}")]
    public async Task ImportExport(string email)
    {
        User user = UserByEmail(email);
        _world.LastImport = await _world.Exports.ImportAsync(user.Id, _world.LastExport, CancellationToken.None);
        _world.LastImport.IsSuccess.Should().BeTrue(_world.LastImport.Error.Message);
    }

    [When("I import an export that is {string}")]
    public async Task ImportInvalid(string problem)
    {
        User user = OnlyUser();
        _world.LastExport = await _world.Exports.ExportAsync(user.Id, CancellationToken.None);
        _world.LastImport = await _world.Exports.ImportAsync(user.Id, InvalidDocument(problem), CancellationToken.None);
    }

    [Then("{string} has the exported tracks, log types, and entries")]
    [Then("{string} still has the exported tracks, log types, and entries")]
    public async Task HasExportedData(string email)
    {
        User user = UserByEmail(email);
        ExportDocument again = await _world.Exports.ExportAsync(user.Id, CancellationToken.None);
        SameData(again, _world.LastExport!);
    }

    [Then("{string} has no track named {string}")]
    public void HasNoTrack(string email, string name)
    {
        User user = UserByEmail(email);
        _world.Store.Tracks.Where(track => track.UserId == user.Id).Select(track => track.Name).Should().NotContain(name);
    }

    [Then("the import is rejected because {string}")]
    public void ImportRejected(string code)
    {
        _world.LastImport.Should().NotBeNull();
        _world.LastImport!.IsFailure.Should().BeTrue();
        _world.LastImport.Error.Code.Should().Be(code);
    }

    [Then("{string} still has the log type {string} and the note {string} on {string}")]
    public async Task StillHasEntry(string email, string logTypeName, string note, string date)
    {
        User user = UserByEmail(email);
        ExportDocument again = await _world.Exports.ExportAsync(user.Id, CancellationToken.None);
        SameData(again, _world.LastExport!);
        LogType logType = LogTypeNamed(user.Id, logTypeName);
        DateOnly parsed = DateOnly.ParseExact(date, "yyyy-MM-dd", CultureInfo.InvariantCulture);
        Entry entry = _world.Store.Entries.Single(item => item.LogTypeId == logType.Id && item.Date == parsed);
        entry.Note!.Value.Should().Be(note);
    }

    private static void SameData(ExportDocument actual, ExportDocument expected)
    {
        actual.Should().BeEquivalentTo(
            expected,
            options => options.WithStrictOrdering().Excluding(document => document.ExportedAt));
    }

    private static ExportDocument InvalidDocument(string problem)
    {
        ExportLogType run = new("Run", "sage", "none", null, true);
        if (problem == "using a bad color")
        {
            run = run with { Color = "#4A8560" };
        }

        ExportTrack track = new("Health", problem != "missing a default track", [run]);
        List<ExportTrack> tracks = [track];
        if (problem == "missing a default track")
        {
            tracks = [track with { IsDefault = false }];
        }

        string? note = problem == "using a note that is too long" ? new string('n', EntryNote.MaxLength + 1) : "keep";
        int logType = problem == "referring to a missing log type" ? 4 : 0;
        return new ExportDocument(
            problem == "using an unknown version" ? 2 : ExportDocument.CurrentVersion,
            new DateTimeOffset(2026, 11, 24, 0, 0, 0, TimeSpan.Zero),
            tracks,
            [new ExportEntry(0, logType, new DateOnly(2026, 11, 2), note)]);
    }

    private User OnlyUser()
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
}

using Reqnroll;

using Yala.Application.Tests.Support;
using Yala.Application.Tracks;
using Yala.Domain.Common;
using Yala.Domain.Tracks;
using Yala.Domain.Users;

namespace Yala.Application.Tests.Features.Tracks;

[Binding]
public sealed class TrackSteps
{
    private readonly AuthWorld _world;

    public TrackSteps(AuthWorld world)
    {
        _world = world;
    }

    [When("I create a track named {string}")]
    public async Task CreateTrack(string name)
    {
        User user = CurrentUser();
        _world.LastTrackResult = await _world.Tracks.CreateAsync(user.Id, name, CancellationToken.None);
    }

    [When("I reorder the tracks to:")]
    public async Task ReorderTracks(Table table)
    {
        User user = CurrentUser();
        List<Guid> ids = [];
        foreach (DataTableRow row in table.Rows)
        {
            string name = row["name"];
            ids.Add(TrackNamed(user.Id, name).Id);
        }

        _world.LastTrackResult = await _world.Tracks.ReorderAsync(user.Id, ids, CancellationToken.None);
    }

    [When("I make {string} the default track")]
    public async Task MakeDefault(string name)
    {
        User user = CurrentUser();
        Track track = TrackNamed(user.Id, name);
        _world.LastTrackResult = await _world.Tracks.UpdateAsync(user.Id, track.Id, null, true, CancellationToken.None);
    }

    [When("I delete the track {string}")]
    public async Task DeleteTrack(string name)
    {
        User user = CurrentUser();
        Track track = TrackNamed(user.Id, name);
        _world.LastTrackResult = await _world.Tracks.DeleteAsync(user.Id, track.Id, CancellationToken.None);
    }

    [When("I add a log type named {string} with color {string} and emoji icon {string}")]
    public Task AddEmoji(string name, string color, string icon)
    {
        return AddLogType(name, color, "emoji", icon);
    }

    [When("I add a log type named {string} with color {string} and text icon {string}")]
    public Task AddText(string name, string color, string icon)
    {
        return AddLogType(name, color, "text", icon);
    }

    [When("I add a log type named {string} with color {string} and no icon")]
    public Task AddColor(string name, string color)
    {
        return AddLogType(name, color, null, null);
    }

    [When("I add a log type named {string} with no icon")]
    public Task AddPlain(string name)
    {
        return AddLogType(name, null, null, null);
    }

    [When("I delete the log type {string}")]
    public async Task DeleteLogType(string name)
    {
        User user = CurrentUser();
        LogType logType = LogTypeNamed(user.Id, name);
        Result result = await _world.LogTypes.DeleteAsync(user.Id, logType.Id, CancellationToken.None);
        result.IsSuccess.Should().BeTrue(result.Error.Message);
    }

    [Then("the tracks in order are {string}, {string}, {string}")]
    public void TracksInOrderThree(string first, string second, string third)
    {
        NamesInOrder().Should().Equal(first, second, third);
    }

    [Then("the tracks in order are {string}, {string}")]
    public void TracksInOrderTwo(string first, string second)
    {
        NamesInOrder().Should().Equal(first, second);
    }

    [Then("{string} is the only default track")]
    public void OnlyDefault(string name)
    {
        User user = CurrentUser();
        List<Track> defaults = _world.Store.Tracks.Where(track => track.UserId == user.Id && track.IsDefault).ToList();
        defaults.Should().ContainSingle().Which.Name.Should().Be(name);
    }

    [Then("the deletion is rejected because it is the only track")]
    public void OnlyTrackRejected()
    {
        _world.LastTrackResult!.Error.Should().Be(TrackErrors.OnlyTrack);
    }

    [Then("the log types in order are {string}, {string}, {string}")]
    public void LogTypesInOrder(string first, string second, string third)
    {
        User user = CurrentUser();
        Track track = DefaultTrack(user.Id);
        _world.Store.LogTypes
            .Where(logType => logType.TrackId == track.Id)
            .OrderBy(logType => logType.Position)
            .Select(logType => logType.Name)
            .Should()
            .Equal(first, second, third);
    }

    [Then("{string} has an emoji icon {string}")]
    public void EmojiIcon(string name, string icon)
    {
        LogType logType = LogTypeNamed(CurrentUser().Id, name);
        logType.IconKind.Should().Be(IconKind.Emoji);
        logType.IconValue.Should().Be(icon);
    }

    [Then("{string} has a text icon {string}")]
    public void TextIcon(string name, string icon)
    {
        LogType logType = LogTypeNamed(CurrentUser().Id, name);
        logType.IconKind.Should().Be(IconKind.Text);
        logType.IconValue.Should().Be(icon);
    }

    [Then("{string} has no icon")]
    public void NoIcon(string name)
    {
        LogType logType = LogTypeNamed(CurrentUser().Id, name);
        logType.IconKind.Should().Be(IconKind.None);
        logType.IconValue.Should().BeNull();
    }

    [Then("{string} uses the palette color {string}")]
    public void PaletteColor(string name, string color)
    {
        LogTypeNamed(CurrentUser().Id, name).Color.Key.Should().Be(color);
    }

    [Then("the log type is rejected because the color is invalid")]
    public void InvalidColor()
    {
        _world.LastLogTypeResult!.Error.Should().Be(LogTypeErrors.InvalidColor);
    }

    [Then("the log type is rejected because the icon is invalid")]
    public void InvalidIcon()
    {
        _world.LastLogTypeResult!.Error.Should().Be(LogTypeErrors.InvalidIcon);
    }

    [Then("the default track has no log types")]
    public void NoLogTypes()
    {
        Track track = DefaultTrack(CurrentUser().Id);
        _world.Store.LogTypes.Where(logType => logType.TrackId == track.Id).Should().BeEmpty();
    }

    private async Task AddLogType(string name, string? color, string? iconKind, string? iconValue)
    {
        User user = CurrentUser();
        Track track = DefaultTrack(user.Id);
        _world.LastLogTypeResult = await _world.LogTypes.CreateAsync(
            user.Id,
            track.Id,
            name,
            color,
            iconKind,
            iconValue,
            null,
            CancellationToken.None);
        _world.LastLogTypeResult.IsSuccess.Should().Be(_world.LastLogTypeResult.Error != LogTypeErrors.InvalidColor
            && _world.LastLogTypeResult.Error != LogTypeErrors.InvalidIcon, _world.LastLogTypeResult.Error.Message);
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

    private List<string> NamesInOrder()
    {
        User user = CurrentUser();
        _world.LastTrackResult!.IsSuccess.Should().BeTrue(_world.LastTrackResult.Error.Message);
        return _world.Store.Tracks
            .Where(track => track.UserId == user.Id)
            .OrderBy(track => track.Position)
            .Select(track => track.Name)
            .ToList();
    }
}

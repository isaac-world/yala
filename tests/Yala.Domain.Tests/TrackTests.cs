using Yala.Domain.Tracks;

namespace Yala.Domain.Tests;

public sealed class TrackTests
{
    [Fact]
    public void CreateDefault_User_IsTheDefaultTrackNamedMyTrack()
    {
        Guid userId = Guid.CreateVersion7();

        Track track = Track.CreateDefault(userId);

        track.Id.Version.Should().Be(7);
        track.UserId.Should().Be(userId);
        track.Name.Should().Be(Track.DefaultName);
        track.Name.Should().Be("My Track");
        track.Position.Should().Be(Track.DefaultPosition);
        track.IsDefault.Should().BeTrue();
    }

    [Fact]
    public void CreateDefault_EmptyUser_Throws()
    {
        Action act = () => Track.CreateDefault(Guid.Empty);

        act.Should().Throw<ArgumentException>();
    }
}

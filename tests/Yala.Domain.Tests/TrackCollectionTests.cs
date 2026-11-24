using Yala.Domain.Tracks;

namespace Yala.Domain.Tests;

public sealed class TrackCollectionTests
{
    [Fact]
    public void Add_AfterTheDefault_AppendsANonDefaultTrack()
    {
        Guid userId = Guid.CreateVersion7();
        List<Track> tracks = [Track.CreateDefault(userId)];

        Track health = TrackCollection.Add(tracks, userId, "  Health  ").GetValueOrThrow();

        health.Name.Should().Be("Health");
        health.Position.Should().Be(1);
        health.IsDefault.Should().BeFalse();
        health.UserId.Should().Be(userId);
        health.Id.Version.Should().Be(7);
    }

    [Fact]
    public void Add_EmptyCollection_BecomesTheDefault()
    {
        Guid userId = Guid.CreateVersion7();

        Track track = TrackCollection.Add([], userId, "Health").GetValueOrThrow();

        track.IsDefault.Should().BeTrue();
        track.Position.Should().Be(Track.DefaultPosition);
    }

    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData("   ")]
    public void Add_BlankName_IsRejected(string? name)
    {
        Guid userId = Guid.CreateVersion7();

        TrackCollection.Add([Track.CreateDefault(userId)], userId, name).Error.Should().Be(TrackErrors.InvalidName);
    }

    [Fact]
    public void Add_NameLongerThan100_IsRejected()
    {
        Guid userId = Guid.CreateVersion7();
        string name = new('a', 101);

        TrackCollection.Add([], userId, name).Error.Should().Be(TrackErrors.InvalidName);
    }

    [Fact]
    public void Add_NameOf100_IsAccepted()
    {
        string name = new('a', 100);

        Track track = TrackCollection.Add([], Guid.CreateVersion7(), name).GetValueOrThrow();

        track.Name.Should().Be(name);
    }

    [Fact]
    public void Add_EmptyUser_Throws()
    {
        Action act = () => TrackCollection.Add([], Guid.Empty, "Health");

        act.Should().Throw<ArgumentException>();
    }

    [Fact]
    public void Rename_TrimsAndRejectsABlankName()
    {
        Track track = Track.CreateDefault(Guid.CreateVersion7());

        track.Rename("  Workout  ").IsSuccess.Should().BeTrue();
        track.Name.Should().Be("Workout");
        track.Rename(" ").Error.Should().Be(TrackErrors.InvalidName);
        track.Name.Should().Be("Workout");
    }

    [Fact]
    public void MakeDefault_UnsetsThePreviousOne()
    {
        Guid userId = Guid.CreateVersion7();
        List<Track> tracks = [Track.CreateDefault(userId)];
        Track health = TrackCollection.Add(tracks, userId, "Health").GetValueOrThrow();
        tracks.Add(health);

        TrackCollection.MakeDefault(tracks, health.Id).IsSuccess.Should().BeTrue();

        tracks.Count(track => track.IsDefault).Should().Be(1);
        health.IsDefault.Should().BeTrue();
        tracks[0].IsDefault.Should().BeFalse();
    }

    [Fact]
    public void MakeDefault_AlreadyDefault_StaysTheOnlyDefault()
    {
        Track track = Track.CreateDefault(Guid.CreateVersion7());

        TrackCollection.MakeDefault([track], track.Id).IsSuccess.Should().BeTrue();

        track.IsDefault.Should().BeTrue();
    }

    [Fact]
    public void MakeDefault_MissingTrack_IsNotFound()
    {
        Track track = Track.CreateDefault(Guid.CreateVersion7());

        TrackCollection.MakeDefault([track], Guid.CreateVersion7()).Error.Should().Be(TrackErrors.NotFound);
    }

    [Fact]
    public void Delete_OnlyTrack_IsRejectedAndStaysTheDefault()
    {
        Track track = Track.CreateDefault(Guid.CreateVersion7());

        TrackCollection.Delete([track], track.Id).Error.Should().Be(TrackErrors.OnlyTrack);

        track.IsDefault.Should().BeTrue();
    }

    [Fact]
    public void Delete_MissingTrack_IsNotFound()
    {
        Track track = Track.CreateDefault(Guid.CreateVersion7());

        TrackCollection.Delete([track], Guid.CreateVersion7()).Error.Should().Be(TrackErrors.NotFound);
    }

    [Fact]
    public void Delete_DefaultInTheMiddle_PromotesTheNextByPosition()
    {
        Guid userId = Guid.CreateVersion7();
        Track first = Track.CreateDefault(userId);
        List<Track> tracks = [first];
        Track health = Add(tracks, userId, "Health");
        Track workout = Add(tracks, userId, "Workout");
        TrackCollection.MakeDefault(tracks, health.Id);

        TrackCollection.Delete(tracks, health.Id).IsSuccess.Should().BeTrue();

        workout.IsDefault.Should().BeTrue();
        first.IsDefault.Should().BeFalse();
        tracks.Count(track => track.IsDefault).Should().Be(1);
    }

    [Fact]
    public void Delete_DefaultAtTheEnd_PromotesTheFirstRemainingByPosition()
    {
        Guid userId = Guid.CreateVersion7();
        Track first = Track.CreateDefault(userId);
        List<Track> tracks = [first];
        Track health = Add(tracks, userId, "Health");
        TrackCollection.MakeDefault(tracks, health.Id);

        TrackCollection.Delete(tracks, health.Id).IsSuccess.Should().BeTrue();

        first.IsDefault.Should().BeTrue();
        health.IsDefault.Should().BeFalse();
    }

    [Fact]
    public void Delete_NonDefault_LeavesTheDefaultAlone()
    {
        Guid userId = Guid.CreateVersion7();
        Track first = Track.CreateDefault(userId);
        List<Track> tracks = [first];
        Track health = Add(tracks, userId, "Health");

        TrackCollection.Delete(tracks, health.Id).IsSuccess.Should().BeTrue();

        first.IsDefault.Should().BeTrue();
    }

    [Fact]
    public void Reorder_ExactPermutation_AssignsPositionsInThatOrder()
    {
        Guid userId = Guid.CreateVersion7();
        Track first = Track.CreateDefault(userId);
        List<Track> tracks = [first];
        Track health = Add(tracks, userId, "Health");
        Track workout = Add(tracks, userId, "Workout");

        TrackCollection.Reorder(tracks, [workout.Id, first.Id, health.Id]).IsSuccess.Should().BeTrue();

        workout.Position.Should().Be(0);
        first.Position.Should().Be(1);
        health.Position.Should().Be(2);
    }

    [Fact]
    public void Reorder_MissingDuplicateOrForeignId_IsRejected()
    {
        Guid userId = Guid.CreateVersion7();
        Track first = Track.CreateDefault(userId);
        List<Track> tracks = [first];
        Track health = Add(tracks, userId, "Health");

        TrackCollection.Reorder(tracks, [first.Id]).Error.Should().Be(TrackErrors.InvalidOrder);
        TrackCollection.Reorder(tracks, [first.Id, first.Id]).Error.Should().Be(TrackErrors.InvalidOrder);
        TrackCollection.Reorder(tracks, [first.Id, Guid.CreateVersion7()]).Error.Should().Be(TrackErrors.InvalidOrder);
        TrackCollection.Reorder(tracks, null).Error.Should().Be(TrackErrors.InvalidOrder);
        first.Position.Should().Be(0);
        health.Position.Should().Be(1);
    }

    [Fact]
    public void Create_InvalidNameOrPosition_Throws()
    {
        Guid userId = Guid.CreateVersion7();

        Action blank = () => Track.Create(userId, "", 0, false);
        Action negative = () => Track.Create(userId, "Health", -1, false);
        Action noUser = () => Track.Create(Guid.Empty, "Health", 0, false);
        Action move = () => firstTrack().MoveTo(-1);

        blank.Should().Throw<ArgumentException>();
        negative.Should().Throw<ArgumentOutOfRangeException>();
        noUser.Should().Throw<ArgumentException>();
        move.Should().Throw<ArgumentOutOfRangeException>();

        Track firstTrack()
        {
            return Track.CreateDefault(userId);
        }
    }

    private static Track Add(List<Track> tracks, Guid userId, string name)
    {
        Track track = TrackCollection.Add(tracks, userId, name).GetValueOrThrow();
        tracks.Add(track);
        return track;
    }
}

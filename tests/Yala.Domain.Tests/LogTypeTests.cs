using System.Text.Json;

using Yala.Domain.Tracks;

namespace Yala.Domain.Tests;

public sealed class LogTypeColorTests
{
    [Fact]
    public void Create_KnownKey_StoresItLowercase()
    {
        LogTypeColor color = LogTypeColor.Create(" Sage ").GetValueOrThrow();

        color.Key.Should().Be("sage");
    }

    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData("puce")]
    [InlineData("#4A8560")]
    public void Create_UnknownKey_IsRejected(string? key)
    {
        LogTypeColor.Create(key).Error.Should().Be(LogTypeErrors.InvalidColor);
    }

    [Fact]
    public void Next_WalksThePaletteThenStartsAgain()
    {
        LogTypeColor.Next([]).Key.Should().Be("sage");
        LogTypeColor.Next(["sage", "lilac"]).Key.Should().Be("amber");
        LogTypeColor.Next(LogTypeColor.Keys).Key.Should().Be("sage");
        LogTypeColor.Next(["sage", "sage", "lilac", "amber", "slate", "lake", "clay", "rose", "olive"]).Key.Should().Be("lilac");
    }

    [Fact]
    public void FromPersisted_UnknownKey_Throws()
    {
        Action act = () => LogTypeColor.FromPersisted("puce");

        act.Should().Throw<InvalidOperationException>();
    }

    [Fact]
    public void Palette_MatchesDesignTokens()
    {
        using JsonDocument document = JsonDocument.Parse(File.ReadAllText(FindTokensFile()));
        JsonElement themes = document.RootElement.GetProperty("themes");
        foreach (string theme in new[] { "quiet-iris", "dusk-plum" })
        {
            foreach (string mode in new[] { "light", "dark" })
            {
                List<string> keys = [];
                foreach (JsonProperty property in themes.GetProperty(theme).GetProperty(mode).GetProperty("color").GetProperty("logType").EnumerateObject())
                {
                    keys.Add(property.Name);
                }

                keys.Should().Equal(LogTypeColor.Keys, $"{theme} {mode} log type keys drifted from LogTypeColor");
            }
        }
    }

    private static string FindTokensFile()
    {
        DirectoryInfo? directory = new(AppContext.BaseDirectory);
        while (directory is not null)
        {
            string candidate = Path.Combine(directory.FullName, "design", "tokens.json");
            if (File.Exists(candidate))
            {
                return candidate;
            }

            directory = directory.Parent;
        }

        throw new InvalidOperationException("design/tokens.json was not found.");
    }
}

public sealed class LogTypeIconTests
{
    [Fact]
    public void Create_NoneEmojiAndText_AreAccepted()
    {
        LogTypeIcon none = LogTypeIcon.Create(null, null).GetValueOrThrow();
        LogTypeIcon explicitNone = LogTypeIcon.Create("NONE", "  ").GetValueOrThrow();
        LogTypeIcon emoji = LogTypeIcon.Create("emoji", " 🏃 ").GetValueOrThrow();
        LogTypeIcon family = LogTypeIcon.Create("emoji", "👨‍👩‍👧‍👦").GetValueOrThrow();
        LogTypeIcon flag = LogTypeIcon.Create("emoji", "🇺🇸").GetValueOrThrow();
        LogTypeIcon tone = LogTypeIcon.Create("emoji", "👍🏻").GetValueOrThrow();
        LogTypeIcon heart = LogTypeIcon.Create("emoji", "❤️").GetValueOrThrow();
        LogTypeIcon keycap = LogTypeIcon.Create("emoji", "1️⃣").GetValueOrThrow();
        LogTypeIcon watch = LogTypeIcon.Create("emoji", "\u231A").GetValueOrThrow();
        LogTypeIcon copyright = LogTypeIcon.Create("emoji", "\u00A9").GetValueOrThrow();
        LogTypeIcon text = LogTypeIcon.Create("Text", " Rx ").GetValueOrThrow();
        LogTypeIcon digit = LogTypeIcon.Create("text", "A1").GetValueOrThrow();

        none.Kind.Should().Be(IconKind.None);
        none.Value.Should().BeNull();
        explicitNone.Should().Be(LogTypeIcon.None);
        emoji.Kind.Should().Be(IconKind.Emoji);
        emoji.Value.Should().Be("🏃");
        LogTypeIcon.FromPersisted(IconKind.Emoji, "🏃").Should().Be(emoji);
        IconKindNames.ToWire(IconKind.None).Should().Be("none");
        IconKindNames.ToWire(IconKind.Emoji).Should().Be("emoji");
        family.Kind.Should().Be(IconKind.Emoji);
        flag.Kind.Should().Be(IconKind.Emoji);
        tone.Kind.Should().Be(IconKind.Emoji);
        heart.Kind.Should().Be(IconKind.Emoji);
        keycap.Kind.Should().Be(IconKind.Emoji);
        watch.Kind.Should().Be(IconKind.Emoji);
        copyright.Value.Should().Be("\u00A9");
        text.Value.Should().Be("Rx");
        digit.Value.Should().Be("A1");
        IconKindNames.ToWire(text.Kind).Should().Be("text");
    }

    [Theory]
    [InlineData("emoji", "")]
    [InlineData("emoji", "🏃🏃")]
    [InlineData("emoji", "A")]
    [InlineData("emoji", "Rx")]
    [InlineData("emoji", "!")]
    [InlineData("emoji", "\U0001F3FB")]
    [InlineData("text", "ABC")]
    [InlineData("text", "R!")]
    [InlineData("text", "")]
    [InlineData("text", "🏃")]
    [InlineData("none", "🏃")]
    [InlineData(null, "🏃")]
    [InlineData("image", "🏃")]
    public void Create_InvalidIcon_IsRejected(string? kind, string? value)
    {
        LogTypeIcon.Create(kind, value).Error.Should().Be(LogTypeErrors.InvalidIcon);
    }

    [Fact]
    public void Create_ValueLongerThanTheLimit_IsRejected()
    {
        LogTypeIcon.Create("text", new string('a', LogTypeIcon.MaxValueLength + 1)).Error.Should().Be(LogTypeErrors.InvalidIcon);
    }

    [Fact]
    public void ToWire_UnknownKind_Throws()
    {
        Action act = () => IconKindNames.ToWire((IconKind)99);

        act.Should().Throw<ArgumentOutOfRangeException>();
    }

    [Fact]
    public void TryParse_Blank_IsFalse()
    {
        IconKindNames.TryParse("  ", out IconKind kind).Should().BeFalse();
        kind.Should().Be(default(IconKind));
    }
}

public sealed class LogTypeCollectionTests
{
    [Fact]
    public void Add_OmittedColor_PicksTheNextPaletteKey()
    {
        Guid trackId = Guid.CreateVersion7();
        LogType first = LogTypeCollection.Add([], trackId, "Run", null, "emoji", "🏃").GetValueOrThrow();
        LogType second = LogTypeCollection.Add([first], trackId, "Meds", null, "text", "Rx").GetValueOrThrow();
        LogType third = LogTypeCollection.Add([first, second], trackId, "Rest", null, null, null, false).GetValueOrThrow();

        first.Color.Key.Should().Be("sage");
        first.IconKind.Should().Be(IconKind.Emoji);
        first.Position.Should().Be(0);
        second.Color.Key.Should().Be("lilac");
        second.IconValue.Should().Be("Rx");
        second.Position.Should().Be(1);
        third.Color.Key.Should().Be("amber");
        third.IconKind.Should().Be(IconKind.None);
        third.Icon.Kind.Should().Be(IconKind.None);
        third.Id.Version.Should().Be(7);
        first.TrackStreaks.Should().BeTrue();
        third.TrackStreaks.Should().BeFalse();
    }

    [Fact]
    public void Add_ExplicitColor_KeepsThatKey()
    {
        LogType logType = LogTypeCollection.Add([], Guid.CreateVersion7(), "  Run  ", "ROSE", "none", null).GetValueOrThrow();

        logType.Name.Should().Be("Run");
        logType.Color.Key.Should().Be("rose");
    }

    [Fact]
    public void Add_InvalidNameColorOrIcon_IsRejected()
    {
        Guid trackId = Guid.CreateVersion7();

        LogTypeCollection.Add([], trackId, " ", "sage", null, null).Error.Should().Be(LogTypeErrors.InvalidName);
        LogTypeCollection.Add([], trackId, "Run", "puce", null, null).Error.Should().Be(LogTypeErrors.InvalidColor);
        LogTypeCollection.Add([], trackId, "Run", "sage", "text", "ABC").Error.Should().Be(LogTypeErrors.InvalidIcon);
    }

    [Fact]
    public void Add_EmptyTrack_Throws()
    {
        Action act = () => LogTypeCollection.Add([], Guid.Empty, "Run", null, null, null);

        act.Should().Throw<ArgumentException>();
    }

    [Fact]
    public void Update_RenamesRecolorsAndChangesTheIcon()
    {
        LogType logType = LogTypeCollection.Add([], Guid.CreateVersion7(), "Run", "sage", "emoji", "🏃").GetValueOrThrow();

        logType.Rename("  Walk  ").IsSuccess.Should().BeTrue();
        logType.Recolor("Lake").IsSuccess.Should().BeTrue();
        logType.ChangeIcon("text", "W").IsSuccess.Should().BeTrue();

        logType.Name.Should().Be("Walk");
        logType.Color.Key.Should().Be("lake");
        logType.IconKind.Should().Be(IconKind.Text);
        logType.IconValue.Should().Be("W");
        logType.TrackStreaks.Should().BeTrue();
        logType.SetTrackStreaks(false);
        logType.TrackStreaks.Should().BeFalse();
        logType.SetTrackStreaks(true);
        logType.TrackStreaks.Should().BeTrue();
        logType.Rename(new string('a', 101)).Error.Should().Be(LogTypeErrors.InvalidName);
        logType.Name.Should().Be("Walk");
        logType.Recolor("nope").Error.Should().Be(LogTypeErrors.InvalidColor);
        logType.ChangeIcon("emoji", "!!").Error.Should().Be(LogTypeErrors.InvalidIcon);
    }

    [Fact]
    public void Reorder_ExactList_AssignsPositions()
    {
        Guid trackId = Guid.CreateVersion7();
        LogType run = LogTypeCollection.Add([], trackId, "Run", "sage", null, null).GetValueOrThrow();
        LogType meds = LogTypeCollection.Add([run], trackId, "Meds", "lilac", null, null).GetValueOrThrow();

        LogTypeCollection.Reorder([run, meds], [meds.Id, run.Id]).IsSuccess.Should().BeTrue();

        meds.Position.Should().Be(0);
        run.Position.Should().Be(1);
    }

    [Fact]
    public void Reorder_NotAnExactList_IsRejected()
    {
        Guid trackId = Guid.CreateVersion7();
        LogType run = LogTypeCollection.Add([], trackId, "Run", null, null, null).GetValueOrThrow();

        LogType meds = LogTypeCollection.Add([run], trackId, "Meds", null, null, null).GetValueOrThrow();
        LogTypeCollection.Reorder([run], [run.Id, run.Id]).Error.Should().Be(LogTypeErrors.InvalidOrder);
        LogTypeCollection.Reorder([run, meds], [run.Id, Guid.CreateVersion7()]).Error.Should().Be(LogTypeErrors.InvalidOrder);
        LogTypeCollection.Reorder([run], null).Error.Should().Be(LogTypeErrors.InvalidOrder);
        run.Position.Should().Be(0);
    }

    [Fact]
    public void Create_InvalidArguments_Throw()
    {
        LogTypeColor color = LogTypeColor.Create("sage").GetValueOrThrow();
        Action noTrack = () => LogType.Create(Guid.Empty, "Run", color, LogTypeIcon.None, 0);
        Action blank = () => LogType.Create(Guid.CreateVersion7(), "", color, LogTypeIcon.None, 0);
        Action negative = () => LogType.Create(Guid.CreateVersion7(), "Run", color, LogTypeIcon.None, -1);

        noTrack.Should().Throw<ArgumentException>();
        blank.Should().Throw<ArgumentException>();
        negative.Should().Throw<ArgumentOutOfRangeException>();
    }

    [Fact]
    public void MoveTo_NegativePosition_Throws()
    {
        LogType logType = LogTypeCollection.Add([], Guid.CreateVersion7(), "Run", null, null, null).GetValueOrThrow();

        Action act = () => logType.MoveTo(-1);

        act.Should().Throw<ArgumentOutOfRangeException>();
    }
}

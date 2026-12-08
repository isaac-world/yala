using Yala.Domain.Common;
using Yala.Domain.Entries;

namespace Yala.Domain.Tests;

public sealed class EntryNoteTests
{
    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData(" ")]
    [InlineData("\n")]
    [InlineData("\t")]
    public void Create_Blank_IsNoNote(string? input)
    {
        Result<EntryNote?> result = EntryNote.Create(input);

        result.IsSuccess.Should().BeTrue();
        result.Value.Should().BeNull();
    }

    [Fact]
    public void Create_SurroundingSpace_Trims()
    {
        EntryNote note = EntryNote.Create("  easy pace  ").GetValueOrThrow()!;

        note.Value.Should().Be("easy pace");
        note.Should().Be(EntryNote.FromPersisted("easy pace"));
    }

    [Fact]
    public void Create_Exactly280Characters_IsAccepted()
    {
        string text = new('a', EntryNote.MaxLength);

        EntryNote note = EntryNote.Create(" " + text + " ").GetValueOrThrow()!;

        note.Value.Should().Be(text);
        note.Value.Length.Should().Be(EntryNote.MaxLength);
    }

    [Fact]
    public void Create_LongerThan280_IsRejected()
    {
        string text = new('a', EntryNote.MaxLength + 1);

        EntryNote.Create(text).Error.Should().Be(EntryErrors.NoteTooLong);
        EntryNote.Create(" " + text).Error.Should().Be(EntryErrors.NoteTooLong);
    }
}

public sealed class EntryRangeTests
{
    [Fact]
    public void Validate_OneDayAndALeapYear_AreAccepted()
    {
        DateOnly day = new(2026, 11, 2);
        DateOnly leapStart = new(2024, 1, 1);
        DateOnly leapEnd = new(2024, 12, 31);

        EntryRange.Validate(day, day).IsSuccess.Should().BeTrue();
        (leapEnd.DayNumber - leapStart.DayNumber + 1).Should().Be(EntryRange.MaxInclusiveDays);
        EntryRange.Validate(leapStart, leapEnd).IsSuccess.Should().BeTrue();
    }

    [Fact]
    public void Validate_Reversed_IsRejected()
    {
        EntryRange.Validate(new DateOnly(2026, 11, 30), new DateOnly(2026, 11, 1)).Error
            .Should().Be(EntryErrors.InvalidDateRange);
    }

    [Fact]
    public void Validate_LongerThan366Days_IsRejected()
    {
        DateOnly start = new(2024, 1, 1);

        EntryRange.Validate(start, start.AddDays(EntryRange.MaxInclusiveDays)).Error
            .Should().Be(EntryErrors.DateRangeTooLong);
    }
}

public sealed class EntryTests
{
    private static readonly DateTimeOffset CreatedAt = new(2026, 11, 2, 15, 0, 0, TimeSpan.FromHours(2));

    private static readonly Guid LogTypeId = Guid.CreateVersion7();

    private static readonly Guid TrackId = Guid.CreateVersion7();

    [Fact]
    public void Create_Note_TrimsAndStoresUtc()
    {
        Entry entry = Entry.Create(LogTypeId, new DateOnly(2026, 11, 2), "  easy  ", CreatedAt).GetValueOrThrow();

        entry.Id.Version.Should().Be(7);
        entry.LogTypeId.Should().Be(LogTypeId);
        entry.Date.Should().Be(new DateOnly(2026, 11, 2));
        entry.Note!.Value.Should().Be("easy");
        entry.CreatedAt.Should().Be(CreatedAt.ToUniversalTime());
        entry.UpdatedAt.Should().Be(entry.CreatedAt);
        entry.CreatedAt.Offset.Should().Be(TimeSpan.Zero);
        entry.RangeId.Should().BeNull();
    }

    [Theory]
    [InlineData("2020-01-01")]
    [InlineData("2030-12-31")]
    public void Create_PastAndFutureDatesWithoutANote_AreAccepted(string date)
    {
        Entry entry = Entry.Create(LogTypeId, DateOnly.Parse(date), "  ", CreatedAt).GetValueOrThrow();

        entry.Date.Should().Be(DateOnly.Parse(date));
        entry.Note.Should().BeNull();
    }

    [Fact]
    public void Create_SameDayTwice_BothSucceed()
    {
        DateOnly date = new(2026, 11, 2);

        Entry first = Entry.Create(LogTypeId, date, "morning", CreatedAt).GetValueOrThrow();
        Entry second = Entry.Create(LogTypeId, date, "evening", CreatedAt).GetValueOrThrow();

        first.Id.Should().NotBe(second.Id);
        first.Date.Should().Be(second.Date);
        first.LogTypeId.Should().Be(second.LogTypeId);
    }

    [Fact]
    public void Create_NoteTooLong_IsRejected()
    {
        Entry.Create(LogTypeId, new DateOnly(2026, 11, 2), new string('a', 281), CreatedAt).Error
            .Should().Be(EntryErrors.NoteTooLong);
    }

    [Fact]
    public void Create_EmptyLogType_Throws()
    {
        Action act = () => Entry.Create(Guid.Empty, new DateOnly(2026, 11, 2), null, CreatedAt);

        act.Should().Throw<ArgumentException>();
    }

    [Fact]
    public void Create_DefaultTime_Throws()
    {
        Action act = () => Entry.Create(LogTypeId, new DateOnly(2026, 11, 2), null, default);

        act.Should().Throw<ArgumentException>();
    }

    [Fact]
    public void ChangeDate_NewDate_UpdatesTheTimestamp()
    {
        Entry entry = Create();
        DateTimeOffset updatedAt = CreatedAt.AddHours(3);

        Result result = entry.ChangeDate(new DateOnly(2026, 11, 4), updatedAt);

        result.IsSuccess.Should().BeTrue();
        entry.Date.Should().Be(new DateOnly(2026, 11, 4));
        entry.UpdatedAt.Should().Be(updatedAt.ToUniversalTime());
        entry.Note!.Value.Should().Be("easy");
    }

    [Fact]
    public void ChangeDate_DefaultTime_Throws()
    {
        Entry entry = Create();

        Action act = () => entry.ChangeDate(new DateOnly(2026, 11, 4), default);

        act.Should().Throw<ArgumentException>();
        entry.Date.Should().Be(new DateOnly(2026, 11, 2));
    }

    [Fact]
    public void ChangeNote_Blank_ClearsIt()
    {
        Entry entry = Create();

        entry.ChangeNote("  ", CreatedAt.AddMinutes(1)).IsSuccess.Should().BeTrue();

        entry.Note.Should().BeNull();
        entry.UpdatedAt.Should().Be(CreatedAt.AddMinutes(1).ToUniversalTime());
    }

    [Fact]
    public void ChangeNote_TooLong_LeavesThePreviousNote()
    {
        Entry entry = Create();
        DateTimeOffset original = entry.UpdatedAt;

        entry.ChangeNote(new string('a', 281), CreatedAt.AddMinutes(1)).Error.Should().Be(EntryErrors.NoteTooLong);

        entry.Note!.Value.Should().Be("easy");
        entry.UpdatedAt.Should().Be(original);
    }

    [Fact]
    public void ChangeNote_DefaultTime_Throws()
    {
        Entry entry = Create();

        Action act = () => entry.ChangeNote("later", default);

        act.Should().Throw<ArgumentException>();
        entry.Note!.Value.Should().Be("easy");
    }

    [Fact]
    public void ChangeLogType_SameTrack_MovesIt()
    {
        Entry entry = Create();
        Guid next = Guid.CreateVersion7();

        Result result = entry.ChangeLogType(next, TrackId, TrackId, CreatedAt.AddMinutes(1));

        result.IsSuccess.Should().BeTrue();
        entry.LogTypeId.Should().Be(next);
        entry.UpdatedAt.Should().Be(CreatedAt.AddMinutes(1).ToUniversalTime());
    }

    [Fact]
    public void ChangeLogType_OtherTrack_IsRejected()
    {
        Entry entry = Create();
        Guid next = Guid.CreateVersion7();

        entry.ChangeLogType(next, TrackId, Guid.CreateVersion7(), CreatedAt.AddMinutes(1)).Error
            .Should().Be(EntryErrors.DifferentTrack);

        entry.LogTypeId.Should().Be(LogTypeId);
        entry.UpdatedAt.Should().Be(CreatedAt.ToUniversalTime());
    }

    [Fact]
    public void ChangeLogType_EmptyLogType_Throws()
    {
        Entry entry = Create();

        Action act = () => entry.ChangeLogType(Guid.Empty, TrackId, TrackId, CreatedAt);

        act.Should().Throw<ArgumentException>();
        entry.LogTypeId.Should().Be(LogTypeId);
    }

    [Theory]
    [InlineData(true)]
    [InlineData(false)]
    public void ChangeLogType_EmptyTrack_Throws(bool currentIsEmpty)
    {
        Entry entry = Create();
        Guid current = currentIsEmpty ? Guid.Empty : TrackId;
        Guid destination = currentIsEmpty ? TrackId : Guid.Empty;

        Action act = () => entry.ChangeLogType(Guid.CreateVersion7(), current, destination, CreatedAt);

        act.Should().Throw<ArgumentException>();
        entry.LogTypeId.Should().Be(LogTypeId);
    }

    [Fact]
    public void ChangeLogType_DefaultTime_Throws()
    {
        Entry entry = Create();

        Action act = () => entry.ChangeLogType(Guid.CreateVersion7(), TrackId, TrackId, default);

        act.Should().Throw<ArgumentException>();
    }

    [Fact]
    public void Create_RangeId_IsStored()
    {
        Guid rangeId = Guid.CreateVersion7();

        Entry entry = Entry.Create(LogTypeId, new DateOnly(2026, 11, 2), "easy", CreatedAt, rangeId).GetValueOrThrow();

        entry.RangeId.Should().Be(rangeId);
        entry.Id.Should().NotBe(rangeId);
    }

    [Fact]
    public void Create_EmptyRangeId_Throws()
    {
        Action act = () => Entry.Create(LogTypeId, new DateOnly(2026, 11, 2), null, CreatedAt, Guid.Empty);

        act.Should().Throw<ArgumentException>();
    }

    [Fact]
    public void ChangeDate_ClearsRangeId()
    {
        Entry entry = CreateInRange();
        Guid rangeId = entry.RangeId!.Value;

        entry.ChangeDate(new DateOnly(2026, 11, 4), CreatedAt.AddHours(1)).IsSuccess.Should().BeTrue();

        entry.Date.Should().Be(new DateOnly(2026, 11, 4));
        entry.RangeId.Should().BeNull();
        rangeId.Should().NotBe(Guid.Empty);
    }

    [Fact]
    public void ChangeNote_KeepsRangeId()
    {
        Entry entry = CreateInRange();
        Guid rangeId = entry.RangeId!.Value;

        entry.ChangeNote("later", CreatedAt.AddMinutes(1)).IsSuccess.Should().BeTrue();

        entry.RangeId.Should().Be(rangeId);
        entry.Note!.Value.Should().Be("later");
    }

    [Fact]
    public void ChangeLogType_SameTrack_ClearsRangeId()
    {
        Entry entry = CreateInRange();

        entry.ChangeLogType(Guid.CreateVersion7(), TrackId, TrackId, CreatedAt.AddMinutes(1)).IsSuccess.Should().BeTrue();

        entry.RangeId.Should().BeNull();
    }

    [Fact]
    public void ChangeLogType_OtherTrack_KeepsRangeId()
    {
        Entry entry = CreateInRange();
        Guid rangeId = entry.RangeId!.Value;

        entry.ChangeLogType(Guid.CreateVersion7(), TrackId, Guid.CreateVersion7(), CreatedAt.AddMinutes(1)).Error
            .Should().Be(EntryErrors.DifferentTrack);

        entry.RangeId.Should().Be(rangeId);
    }

    [Fact]
    public void ClearRange_ClearsItAndUpdatesTheTimestamp()
    {
        Entry entry = CreateInRange();
        DateTimeOffset updatedAt = CreatedAt.AddHours(2);

        entry.ClearRange(updatedAt).IsSuccess.Should().BeTrue();

        entry.RangeId.Should().BeNull();
        entry.UpdatedAt.Should().Be(updatedAt.ToUniversalTime());
        entry.Note!.Value.Should().Be("easy");
    }

    [Fact]
    public void ClearRange_DefaultTime_Throws()
    {
        Entry entry = CreateInRange();
        Guid rangeId = entry.RangeId!.Value;

        Action act = () => entry.ClearRange(default);

        act.Should().Throw<ArgumentException>();
        entry.RangeId.Should().Be(rangeId);
    }

    private static Entry Create()
    {
        return Entry.Create(LogTypeId, new DateOnly(2026, 11, 2), "easy", CreatedAt).GetValueOrThrow();
    }

    private static Entry CreateInRange()
    {
        return Entry.Create(LogTypeId, new DateOnly(2026, 11, 2), "easy", CreatedAt, Guid.CreateVersion7()).GetValueOrThrow();
    }
}

public sealed class LoggingSpanTests
{
    [Fact]
    public void Days_InclusiveStretch_IncludesWeekends()
    {
        IReadOnlyList<DateOnly> days = LoggingSpan.Days(new DateOnly(2026, 1, 1), new DateOnly(2026, 1, 20)).GetValueOrThrow();

        days.Should().HaveCount(20);
        days[0].Should().Be(new DateOnly(2026, 1, 1));
        days[^1].Should().Be(new DateOnly(2026, 1, 20));
        days.Should().Contain(new DateOnly(2026, 1, 3));
        days.Should().Contain(new DateOnly(2026, 1, 4));
    }

    [Fact]
    public void Days_OneDay_IsAccepted()
    {
        DateOnly day = new(2026, 1, 1);

        LoggingSpan.Days(day, day).GetValueOrThrow().Should().Equal(day);
    }

    [Fact]
    public void Days_LeapYear_IsAccepted()
    {
        DateOnly start = new(2024, 1, 1);
        DateOnly end = new(2024, 12, 31);

        LoggingSpan.Days(start, end).GetValueOrThrow().Should().HaveCount(EntryRange.MaxInclusiveDays);
    }

    [Fact]
    public void Days_Reversed_IsRejected()
    {
        LoggingSpan.Days(new DateOnly(2026, 1, 20), new DateOnly(2026, 1, 1)).Error
            .Should().Be(EntryErrors.InvalidDateRange);
    }

    [Fact]
    public void Days_LongerThan366Days_IsRejected()
    {
        DateOnly start = new(2024, 1, 1);

        LoggingSpan.Days(start, start.AddDays(EntryRange.MaxInclusiveDays)).Error
            .Should().Be(EntryErrors.DateRangeTooLong);
    }
}

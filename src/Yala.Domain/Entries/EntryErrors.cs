using Yala.Domain.Common;

namespace Yala.Domain.Entries;

public static class EntryErrors
{
    public static readonly Error NoteTooLong = new(
        "note_too_long",
        "A note must be at most 280 characters.");

    public static readonly Error NotFound = new(
        "entry_not_found",
        "Entry not found.");

    public static readonly Error DifferentTrack = new(
        "different_track",
        "The log type must belong to this track.");

    public static readonly Error InvalidDateRange = new(
        "invalid_date_range",
        "The start date must be on or before the end date.");

    public static readonly Error DateRangeTooLong = new(
        "date_range_too_long",
        "The date range must be 366 days or fewer.");

    public static readonly Error NotInRange = new(
        "not_in_range",
        "This entry is not part of a range.");
}

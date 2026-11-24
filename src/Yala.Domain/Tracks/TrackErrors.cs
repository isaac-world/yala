using Yala.Domain.Common;

namespace Yala.Domain.Tracks;

public static class TrackErrors
{
    public static readonly Error InvalidName = new(
        "invalid_track_name",
        "A track name must be 1 to 100 characters.");

    public static readonly Error NotFound = new(
        "track_not_found",
        "Track not found.");

    public static readonly Error OnlyTrack = new(
        "only_track",
        "The only track cannot be deleted.");

    public static readonly Error DefaultRequired = new(
        "default_required",
        "Choose another track as the default. The default cannot be turned off.");

    public static readonly Error InvalidOrder = new(
        "invalid_track_order",
        "List every track exactly once.");
}

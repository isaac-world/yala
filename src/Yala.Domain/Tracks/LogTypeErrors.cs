using Yala.Domain.Common;

namespace Yala.Domain.Tracks;

public static class LogTypeErrors
{
    public static readonly Error InvalidName = new(
        "invalid_log_type_name",
        "A log type name must be 1 to 100 characters.");

    public static readonly Error InvalidColor = new(
        "invalid_log_type_color",
        "Color must be one of: sage, lilac, amber, slate, lake, clay, rose, olive.");

    public static readonly Error InvalidIcon = new(
        "invalid_log_type_icon",
        "Use no icon, one emoji, or one or two letters or digits.");

    public static readonly Error NotFound = new(
        "log_type_not_found",
        "Log type not found.");

    public static readonly Error InvalidOrder = new(
        "invalid_log_type_order",
        "List every log type of this track exactly once.");
}

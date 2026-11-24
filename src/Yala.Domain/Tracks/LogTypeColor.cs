using Yala.Domain.Common;

namespace Yala.Domain.Tracks;

/// <summary>
/// A log type color is a palette key. Each theme and mode maps the key to its own hex.
/// The keys and their order match <c>design/tokens.json</c> (<c>color.logType</c>).
/// </summary>
public sealed record LogTypeColor
{
    public const int MaxLength = 32;

    public static readonly IReadOnlyList<string> Keys =
    [
        "sage",
        "lilac",
        "amber",
        "slate",
        "lake",
        "clay",
        "rose",
        "olive",
    ];

    private LogTypeColor(string key)
    {
        Key = key;
    }

    public string Key { get; }

    public static Result<LogTypeColor> Create(string? key)
    {
        if (string.IsNullOrWhiteSpace(key))
        {
            return Result<LogTypeColor>.Failure(LogTypeErrors.InvalidColor);
        }

        string normalized = key.Trim().ToLowerInvariant();
        if (!Keys.Contains(normalized, StringComparer.Ordinal))
        {
            return Result<LogTypeColor>.Failure(LogTypeErrors.InvalidColor);
        }

        return Result<LogTypeColor>.Success(new LogTypeColor(normalized));
    }

    /// <summary>
    /// The next palette key: the least-used key, ties broken by palette order.
    /// An empty track starts at sage. When every key has been used, the order starts again.
    /// </summary>
    public static LogTypeColor Next(IEnumerable<string> usedKeys)
    {
        ArgumentNullException.ThrowIfNull(usedKeys);
        Dictionary<string, int> counts = [];
        foreach (string key in Keys)
        {
            counts[key] = 0;
        }

        foreach (string used in usedKeys)
        {
            string normalized = used.Trim().ToLowerInvariant();
            if (counts.ContainsKey(normalized))
            {
                counts[normalized]++;
            }
        }

        int least = counts.Values.Min();
        string next = Keys.First(key => counts[key] == least);
        return new LogTypeColor(next);
    }

    internal static LogTypeColor FromPersisted(string key)
    {
        Result<LogTypeColor> parsed = Create(key);
        if (parsed.IsFailure)
        {
            throw new InvalidOperationException("Stored log type color is not a palette key.");
        }

        return parsed.GetValueOrThrow();
    }
}

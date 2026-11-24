namespace Yala.Domain.Statistics;

/// <summary>
/// How many entries of one log type fall on one calendar date.
/// </summary>
public readonly record struct EntryDateCount(DateOnly Date, int Count);

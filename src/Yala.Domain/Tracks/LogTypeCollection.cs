using Yala.Domain.Common;

namespace Yala.Domain.Tracks;

public static class LogTypeCollection
{
    public static Result<LogType> Add(
        IReadOnlyCollection<LogType> logTypes,
        Guid trackId,
        string? name,
        string? color,
        string? iconKind,
        string? iconValue,
        bool trackStreaks = true)
    {
        ArgumentNullException.ThrowIfNull(logTypes);
        if (trackId == Guid.Empty)
        {
            throw new ArgumentException("A track id is required.", nameof(trackId));
        }

        Result<string> normalized = LogType.NormalizeName(name);
        if (normalized.IsFailure)
        {
            return Result<LogType>.Failure(normalized.Error);
        }

        LogTypeColor chosen;
        if (color is null)
        {
            chosen = LogTypeColor.Next(logTypes.Select(logType => logType.Color.Key));
        }
        else
        {
            Result<LogTypeColor> parsed = LogTypeColor.Create(color);
            if (parsed.IsFailure)
            {
                return Result<LogType>.Failure(parsed.Error);
            }

            chosen = parsed.GetValueOrThrow();
        }

        Result<LogTypeIcon> icon = LogTypeIcon.Create(iconKind, iconValue);
        if (icon.IsFailure)
        {
            return Result<LogType>.Failure(icon.Error);
        }

        int position = logTypes.Count == 0 ? 0 : logTypes.Max(logType => logType.Position) + 1;
        LogType created = LogType.Create(
            trackId,
            normalized.GetValueOrThrow(),
            chosen,
            icon.GetValueOrThrow(),
            position,
            trackStreaks);
        return Result<LogType>.Success(created);
    }

    public static Result Reorder(IReadOnlyList<LogType> logTypes, IReadOnlyList<Guid>? orderedIds)
    {
        ArgumentNullException.ThrowIfNull(logTypes);
        if (!IsExactOrder(logTypes, orderedIds))
        {
            return Result.Failure(LogTypeErrors.InvalidOrder);
        }

        Dictionary<Guid, LogType> byId = logTypes.ToDictionary(logType => logType.Id);
        for (int index = 0; index < orderedIds!.Count; index++)
        {
            byId[orderedIds[index]].MoveTo(index);
        }

        return Result.Success();
    }

    private static bool IsExactOrder(IReadOnlyList<LogType> logTypes, IReadOnlyList<Guid>? orderedIds)
    {
        if (orderedIds is null || orderedIds.Count != logTypes.Count)
        {
            return false;
        }

        HashSet<Guid> known = logTypes.Select(logType => logType.Id).ToHashSet();
        HashSet<Guid> seen = [];
        foreach (Guid id in orderedIds)
        {
            if (!known.Contains(id) || !seen.Add(id))
            {
                return false;
            }
        }

        return seen.Count == logTypes.Count;
    }
}

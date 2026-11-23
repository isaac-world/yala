using Yala.Domain.Common;

namespace Yala.Domain.Users;

public sealed record EmailAddress
{
    public const int MaxLength = 254;

    private EmailAddress(string value)
    {
        Value = value;
    }

    public string Value { get; }

    public static Result<EmailAddress> Create(string? input)
    {
        if (string.IsNullOrWhiteSpace(input))
        {
            return Result<EmailAddress>.Failure(DomainErrors.InvalidEmail);
        }

        string normalized = input.Trim().ToLowerInvariant();
        if (!IsValid(normalized))
        {
            return Result<EmailAddress>.Failure(DomainErrors.InvalidEmail);
        }

        return Result<EmailAddress>.Success(new EmailAddress(normalized));
    }

    /// <summary>
    /// Rebuilds an address that was already stored in the normalized form.
    /// </summary>
    internal static EmailAddress FromPersisted(string value)
    {
        return new EmailAddress(value);
    }

    private static bool IsValid(string value)
    {
        if (value.Length is < 3 or > MaxLength)
        {
            return false;
        }

        int at = value.IndexOf('@', StringComparison.Ordinal);
        if (at <= 0 || at != value.LastIndexOf('@') || at >= value.Length - 1)
        {
            return false;
        }

        string local = value[..at];
        string domain = value[(at + 1)..];
        if (local.Length > 64 || domain.Length is < 3 or > 253)
        {
            return false;
        }

        if (!domain.Contains('.', StringComparison.Ordinal)
            || domain.StartsWith('.')
            || domain.EndsWith('.')
            || domain.Contains("..", StringComparison.Ordinal)
            || local.StartsWith('.')
            || local.EndsWith('.'))
        {
            return false;
        }

        foreach (char character in value)
        {
            if (char.IsWhiteSpace(character) || character is '<' or '>' or '(' or ')' or ',' or ';' or ':' or '\\' or '"' or '[' or ']')
            {
                return false;
            }
        }

        return true;
    }
}

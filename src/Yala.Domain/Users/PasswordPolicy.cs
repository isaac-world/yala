using Yala.Domain.Common;

namespace Yala.Domain.Users;

public static class PasswordPolicy
{
    public const int MinimumLength = 8;

    public const int MaximumLength = 128;

    public static Result Validate(string? password)
    {
        if (password is null || password.Length < MinimumLength || password.Length > MaximumLength)
        {
            return Result.Failure(DomainErrors.InvalidPassword);
        }

        return Result.Success();
    }
}

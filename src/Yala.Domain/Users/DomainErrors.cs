using Yala.Domain.Common;

namespace Yala.Domain.Users;

public static class DomainErrors
{
    public static readonly Error InvalidEmail = new(
        "invalid_email",
        "Enter a valid email address.");

    public static readonly Error InvalidPassword = new(
        "invalid_password",
        "Password must be 8 to 128 characters.");
}

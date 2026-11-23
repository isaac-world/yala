using Microsoft.AspNetCore.Identity;

using Yala.Application.Auth;

namespace Yala.Infrastructure.Auth;

public sealed class AspNetPasswordHasher : IPasswordHasher
{
    private readonly PasswordHasher<object> _hasher = new();
    private readonly object _user = new();

    public string Hash(string password)
    {
        ArgumentException.ThrowIfNullOrEmpty(password);
        return _hasher.HashPassword(_user, password);
    }

    public bool Verify(string password, string passwordHash)
    {
        if (string.IsNullOrEmpty(password) || string.IsNullOrEmpty(passwordHash))
        {
            return false;
        }

        PasswordVerificationResult result = _hasher.VerifyHashedPassword(_user, passwordHash, password);
        return result != PasswordVerificationResult.Failed;
    }
}

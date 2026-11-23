using Yala.Application.Auth;

namespace Yala.Application.Tests.Support;

public sealed class FakePasswordHasher : IPasswordHasher
{
    public string Hash(string password)
    {
        return "hash:" + password;
    }

    public bool Verify(string password, string passwordHash)
    {
        return passwordHash == Hash(password);
    }
}

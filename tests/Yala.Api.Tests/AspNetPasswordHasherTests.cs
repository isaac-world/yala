using Yala.Infrastructure.Auth;

namespace Yala.Api.Tests;

public sealed class AspNetPasswordHasherTests
{
    private readonly AspNetPasswordHasher _hasher = new();

    [Fact]
    public void Hash_Password_StoresAVerifierThatDoesNotContainThePassword()
    {
        const string password = "correct-horse";

        string hash = _hasher.Hash(password);

        hash.Should().NotContain(password);
        _hasher.Verify(password, hash).Should().BeTrue();
        _hasher.Verify("wrong-password", hash).Should().BeFalse();
        _hasher.Verify(string.Empty, hash).Should().BeFalse();
    }
}

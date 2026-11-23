using Yala.Domain;

namespace Yala.Domain.Tests;

public sealed class DomainAssemblyTests
{
    [Fact]
    public void Instance_DomainAssembly_IsYalaDomain()
    {
        DomainAssembly.Instance.GetName().Name.Should().Be("Yala.Domain");
    }
}

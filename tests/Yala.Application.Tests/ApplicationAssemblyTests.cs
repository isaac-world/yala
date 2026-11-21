using Yala.Application;
using Yala.Domain;

namespace Yala.Application.Tests;

public sealed class ApplicationAssemblyTests
{
    [Fact]
    public void Instance_ApplicationAssembly_IsYalaApplication()
    {
        ApplicationAssembly.Instance.GetName().Name.Should().Be("Yala.Application");
        DomainAssembly.Instance.GetName().Name.Should().Be("Yala.Domain");
    }
}

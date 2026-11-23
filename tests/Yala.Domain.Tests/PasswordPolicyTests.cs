using Yala.Domain.Users;

namespace Yala.Domain.Tests;

public sealed class PasswordPolicyTests
{
    [Theory]
    [InlineData("12345678")]
    [InlineData("correct-horse")]
    public void Validate_LengthInRange_Succeeds(string password)
    {
        string boundary = new('p', PasswordPolicy.MaximumLength);

        PasswordPolicy.Validate(password).IsSuccess.Should().BeTrue();
        PasswordPolicy.Validate(boundary).IsSuccess.Should().BeTrue();
    }

    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData("short")]
    public void Validate_TooShort_Fails(string? password)
    {
        PasswordPolicy.Validate(password).Error.Should().Be(DomainErrors.InvalidPassword);
    }

    [Fact]
    public void Validate_LongerThan128Characters_Fails()
    {
        string password = new('p', PasswordPolicy.MaximumLength + 1);

        PasswordPolicy.Validate(password).Error.Should().Be(DomainErrors.InvalidPassword);
    }
}

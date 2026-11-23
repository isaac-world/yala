using Yala.Domain.Common;
using Yala.Domain.Users;

namespace Yala.Domain.Tests;

public sealed class EmailAddressTests
{
    [Theory]
    [InlineData(" Ada@Example.com ", "ada@example.com")]
    [InlineData("ada@example.com", "ada@example.com")]
    [InlineData("  first.last+tag@example.co.uk", "first.last+tag@example.co.uk")]
    public void Create_ValidAddress_TrimsAndLowercases(string input, string expected)
    {
        Result<EmailAddress> result = EmailAddress.Create(input);

        result.IsSuccess.Should().BeTrue();
        result.GetValueOrThrow().Value.Should().Be(expected);
    }

    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData("   ")]
    [InlineData("not-an-email")]
    [InlineData("ada@localhost")]
    [InlineData("@example.com")]
    [InlineData("ada@")]
    [InlineData("ada@@example.com")]
    [InlineData("ada @example.com")]
    [InlineData("ada<ada@example.com>")]
    [InlineData("ada@example..com")]
    [InlineData(".ada@example.com")]
    [InlineData("ada.@example.com")]
    public void Create_InvalidAddress_Fails(string? input)
    {
        Result<EmailAddress> result = EmailAddress.Create(input);

        result.IsFailure.Should().BeTrue();
        result.Error.Should().Be(DomainErrors.InvalidEmail);
    }

    [Fact]
    public void Create_AddressLongerThan254Characters_Fails()
    {
        string local = new string('a', 64);
        string domain = new string('b', 190) + ".com";
        string input = local + "@" + domain;

        input.Length.Should().BeGreaterThan(EmailAddress.MaxLength);
        EmailAddress.Create(input).IsFailure.Should().BeTrue();
    }

    [Fact]
    public void Create_SameNormalizedValue_ComparesEqual()
    {
        EmailAddress left = EmailAddress.Create("Ada@Example.com").GetValueOrThrow();
        EmailAddress right = EmailAddress.Create("ada@example.com").GetValueOrThrow();

        left.Should().Be(right);
    }

    [Fact]
    public void FromPersisted_StoredValue_ReturnsThatValue()
    {
        EmailAddress email = EmailAddress.FromPersisted("ada@example.com");

        email.Value.Should().Be("ada@example.com");
    }
}

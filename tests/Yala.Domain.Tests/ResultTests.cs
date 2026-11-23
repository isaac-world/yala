using Yala.Domain.Common;
using Yala.Domain.Users;

namespace Yala.Domain.Tests;

public sealed class ResultTests
{
    [Fact]
    public void Success_NoError_IsSuccess()
    {
        Result result = Result.Success();

        result.IsSuccess.Should().BeTrue();
        result.IsFailure.Should().BeFalse();
        result.Error.Should().Be(Error.None);
    }

    [Fact]
    public void Failure_Error_IsFailure()
    {
        Result result = Result.Failure(DomainErrors.InvalidEmail);

        result.IsFailure.Should().BeTrue();
        result.Error.Should().Be(DomainErrors.InvalidEmail);
    }

    [Fact]
    public void Success_Value_ReturnsThatValue()
    {
        Result<string> result = Result<string>.Success("ok");

        result.GetValueOrThrow().Should().Be("ok");
    }

    [Fact]
    public void Failure_Value_ThrowsWhenRead()
    {
        Result<string> result = Result<string>.Failure(DomainErrors.InvalidPassword);

        Action act = () => result.GetValueOrThrow();

        act.Should().Throw<InvalidOperationException>().WithMessage(DomainErrors.InvalidPassword.Message);
    }

    [Fact]
    public void Failure_NullError_Throws()
    {
        Action act = () => Result.Failure(null!);
        Action generic = () => Result<string>.Failure(null!);

        act.Should().Throw<ArgumentNullException>();
        generic.Should().Throw<ArgumentNullException>();
    }

    [Fact]
    public void Constructor_SuccessWithAnError_Throws()
    {
        Action act = () => new Probe(true, DomainErrors.InvalidEmail);

        act.Should().Throw<ArgumentException>();
    }

    [Fact]
    public void Constructor_FailureWithoutAnError_Throws()
    {
        Action act = () => new Probe(false, Error.None);

        act.Should().Throw<ArgumentException>();
    }

    private sealed class Probe : Result
    {
        public Probe(bool isSuccess, Error error)
            : base(isSuccess, error)
        {
        }
    }
}

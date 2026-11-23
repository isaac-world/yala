using FluentValidation;

using Yala.Domain.Users;

namespace Yala.Api.Auth;

public sealed class RegisterRequestValidator : AbstractValidator<RegisterRequest>
{
    public RegisterRequestValidator()
    {
        RuleFor(request => request.Email)
            .NotEmpty()
            .WithMessage("Email is required.")
            .Must(email => EmailAddress.Create(email).IsSuccess)
            .WithMessage("Enter a valid email address.");
        RuleFor(request => request.Password)
            .NotEmpty()
            .WithMessage("Password is required.")
            .Length(PasswordPolicy.MinimumLength, PasswordPolicy.MaximumLength)
            .WithMessage("Password must be 8 to 128 characters.");
    }
}

public sealed class LoginRequestValidator : AbstractValidator<LoginRequest>
{
    public LoginRequestValidator()
    {
        RuleFor(request => request.Email).NotEmpty().WithMessage("Email is required.");
        RuleFor(request => request.Password).NotEmpty().WithMessage("Password is required.");
    }
}

public sealed class RefreshRequestValidator : AbstractValidator<RefreshRequest>
{
    public RefreshRequestValidator()
    {
        RuleFor(request => request.RefreshToken).NotEmpty().WithMessage("A refresh token is required.");
    }
}

public sealed class LogoutRequestValidator : AbstractValidator<LogoutRequest>
{
    public LogoutRequestValidator()
    {
        RuleFor(request => request.RefreshToken).NotEmpty().WithMessage("A refresh token is required.");
    }
}

public sealed class ChangePasswordRequestValidator : AbstractValidator<ChangePasswordRequest>
{
    public ChangePasswordRequestValidator()
    {
        RuleFor(request => request.CurrentPassword).NotEmpty().WithMessage("The current password is required.");
        RuleFor(request => request.NewPassword)
            .NotEmpty()
            .WithMessage("A new password is required.")
            .Length(PasswordPolicy.MinimumLength, PasswordPolicy.MaximumLength)
            .WithMessage("Password must be 8 to 128 characters.");
    }
}

public sealed class ForgotPasswordRequestValidator : AbstractValidator<ForgotPasswordRequest>
{
    public ForgotPasswordRequestValidator()
    {
        RuleFor(request => request.Email).NotEmpty().WithMessage("Email is required.");
    }
}

public sealed class ResetPasswordRequestValidator : AbstractValidator<ResetPasswordRequest>
{
    public ResetPasswordRequestValidator()
    {
        RuleFor(request => request.Token).NotEmpty().WithMessage("A reset token is required.");
        RuleFor(request => request.NewPassword)
            .NotEmpty()
            .WithMessage("A new password is required.")
            .Length(PasswordPolicy.MinimumLength, PasswordPolicy.MaximumLength)
            .WithMessage("Password must be 8 to 128 characters.");
    }
}

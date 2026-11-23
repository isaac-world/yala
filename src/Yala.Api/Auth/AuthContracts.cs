namespace Yala.Api.Auth;

public sealed record RegisterRequest(string? Email, string? Password);

public sealed record LoginRequest(string? Email, string? Password);

public sealed record RefreshRequest(string? RefreshToken);

public sealed record LogoutRequest(string? RefreshToken);

public sealed record ChangePasswordRequest(string? CurrentPassword, string? NewPassword);

public sealed record ForgotPasswordRequest(string? Email);

public sealed record ResetPasswordRequest(string? Token, string? NewPassword);

public sealed record TokenResponse(string AccessToken, string RefreshToken, int ExpiresIn);

public sealed record AuthStatusResponse(bool Authenticated, string? Email, bool RegistrationOpen);

public sealed record ApiErrorResponse(string Error, string Message);

using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;

using Yala.Application.Auth;
using Yala.Domain.Common;

namespace Yala.Api.Auth;

public static class AuthEndpoints
{
    public static RouteGroupBuilder MapAuthEndpoints(this RouteGroupBuilder api)
    {
        RouteGroupBuilder auth = api.MapGroup("/auth").WithTags("Auth");

        auth.MapGet("/status", GetStatus)
            .AllowAnonymous()
            .WithName("GetAuthStatus")
            .Produces<AuthStatusResponse>();

        auth.MapPost("/register", Register)
            .AllowAnonymous()
            .RequireRateLimiting("auth")
            .AddEndpointFilter<ValidationFilter<RegisterRequest>>()
            .WithName("Register")
            .Produces<TokenResponse>(StatusCodes.Status201Created)
            .Produces<ApiErrorResponse>(StatusCodes.Status400BadRequest)
            .Produces<ApiErrorResponse>(StatusCodes.Status403Forbidden)
            .Produces<ApiErrorResponse>(StatusCodes.Status409Conflict)
            .Produces<ApiErrorResponse>(StatusCodes.Status429TooManyRequests);

        auth.MapPost("/login", Login)
            .AllowAnonymous()
            .RequireRateLimiting("auth")
            .AddEndpointFilter<ValidationFilter<LoginRequest>>()
            .WithName("Login")
            .Produces<TokenResponse>()
            .Produces<ApiErrorResponse>(StatusCodes.Status400BadRequest)
            .Produces<ApiErrorResponse>(StatusCodes.Status401Unauthorized)
            .Produces<ApiErrorResponse>(StatusCodes.Status429TooManyRequests);

        auth.MapPost("/refresh", Refresh)
            .AllowAnonymous()
            .AddEndpointFilter<ValidationFilter<RefreshRequest>>()
            .WithName("Refresh")
            .Produces<TokenResponse>()
            .Produces<ApiErrorResponse>(StatusCodes.Status401Unauthorized);

        auth.MapPost("/logout", Logout)
            .AllowAnonymous()
            .AddEndpointFilter<ValidationFilter<LogoutRequest>>()
            .WithName("Logout")
            .Produces(StatusCodes.Status204NoContent)
            .Produces<ApiErrorResponse>(StatusCodes.Status400BadRequest);

        auth.MapPost("/password", ChangePassword)
            .RequireAuthorization()
            .AddEndpointFilter<ValidationFilter<ChangePasswordRequest>>()
            .WithName("ChangePassword")
            .Produces<TokenResponse>()
            .Produces<ApiErrorResponse>(StatusCodes.Status401Unauthorized)
            .Produces<ApiErrorResponse>(StatusCodes.Status403Forbidden)
            .Produces<ApiErrorResponse>(StatusCodes.Status422UnprocessableEntity);

        auth.MapPost("/password/forgot", ForgotPassword)
            .AllowAnonymous()
            .RequireRateLimiting("auth")
            .AddEndpointFilter<ValidationFilter<ForgotPasswordRequest>>()
            .WithName("ForgotPassword")
            .Produces(StatusCodes.Status204NoContent)
            .Produces<ApiErrorResponse>(StatusCodes.Status400BadRequest)
            .Produces<ApiErrorResponse>(StatusCodes.Status429TooManyRequests)
            .Produces<ApiErrorResponse>(StatusCodes.Status503ServiceUnavailable);

        auth.MapPost("/password/reset", ResetPassword)
            .AllowAnonymous()
            .AddEndpointFilter<ValidationFilter<ResetPasswordRequest>>()
            .WithName("ResetPassword")
            .Produces(StatusCodes.Status204NoContent)
            .Produces<ApiErrorResponse>(StatusCodes.Status422UnprocessableEntity);

        return api;
    }

    private static async Task<IResult> GetStatus(ClaimsPrincipal principal, IAuthService auth, CancellationToken cancellationToken)
    {
        Guid? userId = ReadUserId(principal);
        AuthStatus status = await auth.GetStatusAsync(userId, cancellationToken);
        return Results.Ok(new AuthStatusResponse(status.Authenticated, status.Email, status.RegistrationOpen));
    }

    private static async Task<IResult> Register(RegisterRequest request, IAuthService auth, CancellationToken cancellationToken)
    {
        Result<AuthTokens> result = await auth.RegisterAsync(request.Email, request.Password, cancellationToken);
        return AuthResults.Tokens(result, StatusCodes.Status201Created);
    }

    private static async Task<IResult> Login(LoginRequest request, IAuthService auth, CancellationToken cancellationToken)
    {
        Result<AuthTokens> result = await auth.LoginAsync(request.Email, request.Password, cancellationToken);
        return AuthResults.Tokens(result, StatusCodes.Status200OK);
    }

    private static async Task<IResult> Refresh(RefreshRequest request, IAuthService auth, CancellationToken cancellationToken)
    {
        Result<AuthTokens> result = await auth.RefreshAsync(request.RefreshToken, cancellationToken);
        return AuthResults.Tokens(result, StatusCodes.Status200OK);
    }

    private static async Task<IResult> Logout(LogoutRequest request, IAuthService auth, CancellationToken cancellationToken)
    {
        await auth.LogoutAsync(request.RefreshToken, cancellationToken);
        return Results.NoContent();
    }

    private static async Task<IResult> ChangePassword(
        ChangePasswordRequest request,
        ClaimsPrincipal principal,
        IAuthService auth,
        CancellationToken cancellationToken)
    {
        Guid? userId = ReadUserId(principal);
        if (userId is null)
        {
            return AuthResults.Problem(AuthErrors.InvalidCredentials);
        }

        Result<AuthTokens> result = await auth.ChangePasswordAsync(
            userId.Value,
            request.CurrentPassword,
            request.NewPassword,
            cancellationToken);
        return AuthResults.Tokens(result, StatusCodes.Status200OK);
    }

    private static async Task<IResult> ForgotPassword(
        ForgotPasswordRequest request,
        IAuthService auth,
        CancellationToken cancellationToken)
    {
        Result result = await auth.ForgotPasswordAsync(request.Email, cancellationToken);
        return AuthResults.Completed(result);
    }

    private static async Task<IResult> ResetPassword(
        ResetPasswordRequest request,
        IAuthService auth,
        CancellationToken cancellationToken)
    {
        Result result = await auth.ResetPasswordAsync(request.Token, request.NewPassword, cancellationToken);
        return AuthResults.Completed(result);
    }

    private static Guid? ReadUserId(ClaimsPrincipal principal)
    {
        string? sub = principal.FindFirstValue(JwtRegisteredClaimNames.Sub);
        if (Guid.TryParse(sub, out Guid userId))
        {
            return userId;
        }

        return null;
    }
}

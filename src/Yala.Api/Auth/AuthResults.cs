using Yala.Application.Auth;
using Yala.Domain.Common;

namespace Yala.Api.Auth;

public static class AuthResults
{
    public static IResult Tokens(Result<AuthTokens> result, int successStatus)
    {
        if (result.IsFailure)
        {
            return Problem(result.Error);
        }

        AuthTokens tokens = result.GetValueOrThrow();
        return Results.Json(new TokenResponse(tokens.AccessToken, tokens.RefreshToken, tokens.ExpiresIn), statusCode: successStatus);
    }

    public static IResult Completed(Result result)
    {
        if (result.IsFailure)
        {
            return Problem(result.Error);
        }

        return Results.NoContent();
    }

    public static IResult Problem(Error error)
    {
        int status = error.Code switch
        {
            "invalid_credentials" or "invalid_refresh_token" => StatusCodes.Status401Unauthorized,
            "registration_closed" or "wrong_password" => StatusCodes.Status403Forbidden,
            "track_not_found" or "log_type_not_found" or "entry_not_found" => StatusCodes.Status404NotFound,
            "email_taken" or "only_track" => StatusCodes.Status409Conflict,
            "email_not_configured" or "public_url_missing" or "email_failed" => StatusCodes.Status503ServiceUnavailable,
            _ => StatusCodes.Status422UnprocessableEntity,
        };
        return Results.Json(new ApiErrorResponse(error.Code, error.Message), statusCode: status);
    }
}

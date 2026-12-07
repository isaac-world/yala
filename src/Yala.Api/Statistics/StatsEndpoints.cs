using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;

using Yala.Api.Auth;
using Yala.Application.Auth;
using Yala.Application.Statistics;
using Yala.Domain.Common;

namespace Yala.Api.Statistics;

public static class StatsEndpoints
{
    public static RouteGroupBuilder MapStatsEndpoints(this RouteGroupBuilder api)
    {
        RouteGroupBuilder stats = api.MapGroup("/stats").WithTags("Statistics");

        stats.MapGet("/", GetStats)
            .AddEndpointFilter<ValidationFilter<GetStatsRequest>>()
            .WithName("GetStats")
            .WithSummary("Statistics for each log type")
            .WithDescription(
                "today is the client's calendar date. The server does not apply a time zone. "
                + "ref defaults to today and selects the month or year. period defaults to month. "
                + "Omit trackId to include every log type the signed-in user owns. "
                + "Repeat trackId to combine those checked tracks. The top-level trackId is null unless exactly one trackId was sent. "
                + "Each log type includes trackId and trackName. Order is track position, then log type position. "
                + "Types with zero entries are included. Tracks with no log types add no rows. There are no combined totals. "
                + "For period all, start and end are null. "
                + "A log type with trackStreaks false returns null currentStreak and longestStreak.")
            .Produces<StatsResponse>()
            .Produces<HttpValidationProblemDetails>(StatusCodes.Status400BadRequest)
            .Produces(StatusCodes.Status401Unauthorized)
            .Produces<ApiErrorResponse>(StatusCodes.Status404NotFound)
            .Produces<ApiErrorResponse>(StatusCodes.Status422UnprocessableEntity);

        return api;
    }

    private static async Task<IResult> GetStats(
        [AsParameters] GetStatsRequest request,
        ClaimsPrincipal principal,
        IStatsService stats,
        CancellationToken cancellationToken)
    {
        Guid? userId = ReadUserId(principal);
        if (userId is null)
        {
            return Unauthorized();
        }

        Result<TrackStats> result = await stats.GetAsync(
            userId.Value,
            request.TrackIds,
            request.Period,
            request.Reference,
            request.Today,
            cancellationToken);
        if (result.IsFailure)
        {
            return AuthResults.Problem(result.Error);
        }

        return Results.Ok(ToResponse(result.GetValueOrThrow()));
    }

    private static StatsResponse ToResponse(TrackStats stats)
    {
        return new StatsResponse(
            stats.TrackId,
            stats.Period,
            stats.Start,
            stats.End,
            stats.LogTypes.Select(item => new StatsLogTypeResponse(
                item.Id,
                item.Name,
                item.Color,
                item.IconKind,
                item.IconValue,
                item.TrackStreaks,
                item.Count,
                item.LastDate,
                item.DaysSinceLast,
                item.CurrentStreak,
                item.LongestStreak,
                item.TrackId,
                item.TrackName)).ToArray());
    }

    private static Guid? ReadUserId(ClaimsPrincipal principal)
    {
        string? subject = principal.FindFirstValue(JwtRegisteredClaimNames.Sub);
        if (Guid.TryParse(subject, out Guid userId))
        {
            return userId;
        }

        return null;
    }

    private static IResult Unauthorized()
    {
        return AuthResults.Problem(AuthErrors.InvalidCredentials);
    }
}

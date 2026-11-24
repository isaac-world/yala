using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;

using Yala.Api.Auth;
using Yala.Application.Auth;
using Yala.Application.Tracks;
using Yala.Domain.Common;

namespace Yala.Api.Tracks;

public static class TrackEndpoints
{
    public static RouteGroupBuilder MapTrackEndpoints(this RouteGroupBuilder api)
    {
        RouteGroupBuilder tracks = api.MapGroup("/tracks").WithTags("Tracks");

        tracks.MapGet("/", ListTracks)
            .WithName("ListTracks")
            .Produces<IReadOnlyList<TrackResponse>>()
            .Produces(StatusCodes.Status401Unauthorized);

        tracks.MapPost("/", CreateTrack)
            .AddEndpointFilter<ValidationFilter<CreateTrackRequest>>()
            .WithName("CreateTrack")
            .Produces<TrackResponse>(StatusCodes.Status201Created)
            .Produces<ApiErrorResponse>(StatusCodes.Status400BadRequest)
            .Produces(StatusCodes.Status401Unauthorized)
            .Produces<ApiErrorResponse>(StatusCodes.Status422UnprocessableEntity);

        tracks.MapPut("/order", ReorderTracks)
            .AddEndpointFilter<ValidationFilter<ReorderTracksRequest>>()
            .WithName("ReorderTracks")
            .Produces<IReadOnlyList<TrackResponse>>()
            .Produces<ApiErrorResponse>(StatusCodes.Status400BadRequest)
            .Produces(StatusCodes.Status401Unauthorized)
            .Produces<ApiErrorResponse>(StatusCodes.Status422UnprocessableEntity);

        tracks.MapGet("/{id:guid}", GetTrack)
            .WithName("GetTrack")
            .Produces<TrackResponse>()
            .Produces(StatusCodes.Status401Unauthorized)
            .Produces<ApiErrorResponse>(StatusCodes.Status404NotFound);

        tracks.MapPatch("/{id:guid}", UpdateTrack)
            .AddEndpointFilter<ValidationFilter<UpdateTrackRequest>>()
            .WithName("UpdateTrack")
            .Produces<TrackResponse>()
            .Produces<ApiErrorResponse>(StatusCodes.Status400BadRequest)
            .Produces(StatusCodes.Status401Unauthorized)
            .Produces<ApiErrorResponse>(StatusCodes.Status404NotFound)
            .Produces<ApiErrorResponse>(StatusCodes.Status422UnprocessableEntity);

        tracks.MapDelete("/{id:guid}", DeleteTrack)
            .WithName("DeleteTrack")
            .Produces(StatusCodes.Status204NoContent)
            .Produces(StatusCodes.Status401Unauthorized)
            .Produces<ApiErrorResponse>(StatusCodes.Status404NotFound)
            .Produces<ApiErrorResponse>(StatusCodes.Status409Conflict);

        tracks.MapGet("/{id:guid}/log-types", ListLogTypes)
            .WithName("ListLogTypes")
            .Produces<IReadOnlyList<LogTypeResponse>>()
            .Produces(StatusCodes.Status401Unauthorized)
            .Produces<ApiErrorResponse>(StatusCodes.Status404NotFound);

        tracks.MapPost("/{id:guid}/log-types", CreateLogType)
            .AddEndpointFilter<ValidationFilter<CreateLogTypeRequest>>()
            .WithName("CreateLogType")
            .Produces<LogTypeResponse>(StatusCodes.Status201Created)
            .Produces<ApiErrorResponse>(StatusCodes.Status400BadRequest)
            .Produces(StatusCodes.Status401Unauthorized)
            .Produces<ApiErrorResponse>(StatusCodes.Status404NotFound)
            .Produces<ApiErrorResponse>(StatusCodes.Status422UnprocessableEntity);

        tracks.MapPut("/{id:guid}/log-types/order", ReorderLogTypes)
            .AddEndpointFilter<ValidationFilter<ReorderLogTypesRequest>>()
            .WithName("ReorderLogTypes")
            .Produces<IReadOnlyList<LogTypeResponse>>()
            .Produces<ApiErrorResponse>(StatusCodes.Status400BadRequest)
            .Produces(StatusCodes.Status401Unauthorized)
            .Produces<ApiErrorResponse>(StatusCodes.Status404NotFound)
            .Produces<ApiErrorResponse>(StatusCodes.Status422UnprocessableEntity);

        RouteGroupBuilder logTypes = api.MapGroup("/log-types").WithTags("Log types");

        logTypes.MapPatch("/{id:guid}", UpdateLogType)
            .AddEndpointFilter<ValidationFilter<UpdateLogTypeRequest>>()
            .WithName("UpdateLogType")
            .Produces<LogTypeResponse>()
            .Produces<ApiErrorResponse>(StatusCodes.Status400BadRequest)
            .Produces(StatusCodes.Status401Unauthorized)
            .Produces<ApiErrorResponse>(StatusCodes.Status404NotFound)
            .Produces<ApiErrorResponse>(StatusCodes.Status422UnprocessableEntity);

        logTypes.MapDelete("/{id:guid}", DeleteLogType)
            .WithName("DeleteLogType")
            .Produces(StatusCodes.Status204NoContent)
            .Produces(StatusCodes.Status401Unauthorized)
            .Produces<ApiErrorResponse>(StatusCodes.Status404NotFound);

        return api;
    }

    private static async Task<IResult> ListTracks(
        ClaimsPrincipal principal,
        ITrackService tracks,
        CancellationToken cancellationToken)
    {
        Guid? userId = ReadUserId(principal);
        if (userId is null)
        {
            return Unauthorized();
        }

        IReadOnlyList<TrackDetails> list = await tracks.ListAsync(userId.Value, cancellationToken);
        return Results.Ok(list.Select(ToResponse).ToArray());
    }

    private static async Task<IResult> CreateTrack(
        CreateTrackRequest request,
        ClaimsPrincipal principal,
        ITrackService tracks,
        CancellationToken cancellationToken)
    {
        Guid? userId = ReadUserId(principal);
        if (userId is null)
        {
            return Unauthorized();
        }

        Result<TrackDetails> result = await tracks.CreateAsync(userId.Value, request.Name, cancellationToken);
        if (result.IsFailure)
        {
            return AuthResults.Problem(result.Error);
        }

        TrackResponse body = ToResponse(result.GetValueOrThrow());
        return Results.Created($"/api/v1/tracks/{body.Id}", body);
    }

    private static async Task<IResult> ReorderTracks(
        ReorderTracksRequest request,
        ClaimsPrincipal principal,
        ITrackService tracks,
        CancellationToken cancellationToken)
    {
        Guid? userId = ReadUserId(principal);
        if (userId is null)
        {
            return Unauthorized();
        }

        Result<IReadOnlyList<TrackDetails>> result = await tracks.ReorderAsync(
            userId.Value,
            request.TrackIds,
            cancellationToken);
        if (result.IsFailure)
        {
            return AuthResults.Problem(result.Error);
        }

        return Results.Ok(result.GetValueOrThrow().Select(ToResponse).ToArray());
    }

    private static async Task<IResult> GetTrack(
        Guid id,
        ClaimsPrincipal principal,
        ITrackService tracks,
        CancellationToken cancellationToken)
    {
        Guid? userId = ReadUserId(principal);
        if (userId is null)
        {
            return Unauthorized();
        }

        Result<TrackDetails> result = await tracks.GetAsync(userId.Value, id, cancellationToken);
        if (result.IsFailure)
        {
            return AuthResults.Problem(result.Error);
        }

        return Results.Ok(ToResponse(result.GetValueOrThrow()));
    }

    private static async Task<IResult> UpdateTrack(
        Guid id,
        UpdateTrackRequest request,
        ClaimsPrincipal principal,
        ITrackService tracks,
        CancellationToken cancellationToken)
    {
        Guid? userId = ReadUserId(principal);
        if (userId is null)
        {
            return Unauthorized();
        }

        Result<TrackDetails> result = await tracks.UpdateAsync(
            userId.Value,
            id,
            request.Name,
            request.IsDefault,
            cancellationToken);
        if (result.IsFailure)
        {
            return AuthResults.Problem(result.Error);
        }

        return Results.Ok(ToResponse(result.GetValueOrThrow()));
    }

    private static async Task<IResult> DeleteTrack(
        Guid id,
        ClaimsPrincipal principal,
        ITrackService tracks,
        CancellationToken cancellationToken)
    {
        Guid? userId = ReadUserId(principal);
        if (userId is null)
        {
            return Unauthorized();
        }

        Result result = await tracks.DeleteAsync(userId.Value, id, cancellationToken);
        return result.IsFailure ? AuthResults.Problem(result.Error) : Results.NoContent();
    }

    private static async Task<IResult> ListLogTypes(
        Guid id,
        ClaimsPrincipal principal,
        ILogTypeService logTypes,
        CancellationToken cancellationToken)
    {
        Guid? userId = ReadUserId(principal);
        if (userId is null)
        {
            return Unauthorized();
        }

        Result<IReadOnlyList<LogTypeDetails>> result = await logTypes.ListAsync(userId.Value, id, cancellationToken);
        if (result.IsFailure)
        {
            return AuthResults.Problem(result.Error);
        }

        return Results.Ok(result.GetValueOrThrow().Select(ToResponse).ToArray());
    }

    private static async Task<IResult> CreateLogType(
        Guid id,
        CreateLogTypeRequest request,
        ClaimsPrincipal principal,
        ILogTypeService logTypes,
        CancellationToken cancellationToken)
    {
        Guid? userId = ReadUserId(principal);
        if (userId is null)
        {
            return Unauthorized();
        }

        Result<LogTypeDetails> result = await logTypes.CreateAsync(
            userId.Value,
            id,
            request.Name,
            request.Color,
            request.IconKind,
            request.IconValue,
            request.TrackStreaks,
            cancellationToken);
        if (result.IsFailure)
        {
            return AuthResults.Problem(result.Error);
        }

        LogTypeResponse body = ToResponse(result.GetValueOrThrow());
        return Results.Created($"/api/v1/log-types/{body.Id}", body);
    }

    private static async Task<IResult> ReorderLogTypes(
        Guid id,
        ReorderLogTypesRequest request,
        ClaimsPrincipal principal,
        ILogTypeService logTypes,
        CancellationToken cancellationToken)
    {
        Guid? userId = ReadUserId(principal);
        if (userId is null)
        {
            return Unauthorized();
        }

        Result<IReadOnlyList<LogTypeDetails>> result = await logTypes.ReorderAsync(
            userId.Value,
            id,
            request.LogTypeIds,
            cancellationToken);
        if (result.IsFailure)
        {
            return AuthResults.Problem(result.Error);
        }

        return Results.Ok(result.GetValueOrThrow().Select(ToResponse).ToArray());
    }

    private static async Task<IResult> UpdateLogType(
        Guid id,
        UpdateLogTypeRequest request,
        ClaimsPrincipal principal,
        ILogTypeService logTypes,
        CancellationToken cancellationToken)
    {
        Guid? userId = ReadUserId(principal);
        if (userId is null)
        {
            return Unauthorized();
        }

        Result<LogTypeDetails> result = await logTypes.UpdateAsync(
            userId.Value,
            id,
            request.Name,
            request.Color,
            request.IconKind,
            request.IconValue,
            updateIcon: request.IconKind is not null,
            request.TrackStreaks,
            cancellationToken);
        if (result.IsFailure)
        {
            return AuthResults.Problem(result.Error);
        }

        return Results.Ok(ToResponse(result.GetValueOrThrow()));
    }

    private static async Task<IResult> DeleteLogType(
        Guid id,
        ClaimsPrincipal principal,
        ILogTypeService logTypes,
        CancellationToken cancellationToken)
    {
        Guid? userId = ReadUserId(principal);
        if (userId is null)
        {
            return Unauthorized();
        }

        Result result = await logTypes.DeleteAsync(userId.Value, id, cancellationToken);
        return result.IsFailure ? AuthResults.Problem(result.Error) : Results.NoContent();
    }

    private static TrackResponse ToResponse(TrackDetails track)
    {
        return new TrackResponse(
            track.Id,
            track.Name,
            track.Position,
            track.IsDefault,
            track.LogTypeCount,
            track.EntryCount);
    }

    private static LogTypeResponse ToResponse(LogTypeDetails logType)
    {
        return new LogTypeResponse(
            logType.Id,
            logType.TrackId,
            logType.Name,
            logType.Color,
            logType.IconKind,
            logType.IconValue,
            logType.Position,
            logType.TrackStreaks,
            logType.EntryCount);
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

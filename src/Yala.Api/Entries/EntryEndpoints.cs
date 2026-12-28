using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;

using Yala.Api.Auth;
using Yala.Application.Auth;
using Yala.Application.Entries;
using Yala.Domain.Common;

namespace Yala.Api.Entries;

public static class EntryEndpoints
{
    public static RouteGroupBuilder MapEntryEndpoints(this RouteGroupBuilder api)
    {
        RouteGroupBuilder entries = api.MapGroup("/entries").WithTags("Entries");

        entries.MapGet("/", ListEntries)
            .AddEndpointFilter<ValidationFilter<ListEntriesRequest>>()
            .WithName("ListEntries")
            .WithSummary("Entries in an inclusive date range, or every entry of one log type")
            .WithDescription(
                "from and to select an inclusive range of at most 366 days. "
                + "Omit from and to with logTypeId to list that log type's full history. "
                + "Omit trackId to list every track of the signed-in user. "
                + "Repeat trackId to combine those checked tracks. One trackId keeps that track. "
                + "logTypeId is an optional filter when a date range is set. "
                + "Entries are sorted by date, then by creation time. Each entry includes its trackId.")
            .Produces<IReadOnlyList<EntryResponse>>()
            .Produces<HttpValidationProblemDetails>(StatusCodes.Status400BadRequest)
            .Produces(StatusCodes.Status401Unauthorized)
            .Produces<ApiErrorResponse>(StatusCodes.Status404NotFound)
            .Produces<ApiErrorResponse>(StatusCodes.Status422UnprocessableEntity);

        entries.MapPost("/", CreateEntry)
            .AddEndpointFilter<ValidationFilter<CreateEntryRequest>>()
            .WithName("CreateEntry")
            .Produces<EntryResponse>(StatusCodes.Status201Created)
            .Produces<HttpValidationProblemDetails>(StatusCodes.Status400BadRequest)
            .Produces(StatusCodes.Status401Unauthorized)
            .Produces<ApiErrorResponse>(StatusCodes.Status404NotFound)
            .Produces<ApiErrorResponse>(StatusCodes.Status422UnprocessableEntity);

        entries.MapPost("/range", CreateEntryRange)
            .AddEndpointFilter<ValidationFilter<CreateEntryRangeRequest>>()
            .WithName("CreateEntryRange")
            .WithSummary("Log one entry per day in an inclusive date range")
            .WithDescription(
                "date is the start and endDate is the last day. Both ends are included, including weekends. "
                + "The same note is applied to every created day. "
                + "A day that already has an entry of that log type is skipped. "
                + "Two or more created entries share a rangeId. One created day has no rangeId. "
                + "201 when at least one entry is created. 200 when every day was skipped. "
                + "endDate before date is 422 invalid_date_range. "
                + "More than 366 inclusive days is 422 date_range_too_long.")
            .Produces<CreateEntryRangeResponse>(StatusCodes.Status201Created)
            .Produces<CreateEntryRangeResponse>(StatusCodes.Status200OK)
            .Produces<HttpValidationProblemDetails>(StatusCodes.Status400BadRequest)
            .Produces(StatusCodes.Status401Unauthorized)
            .Produces<ApiErrorResponse>(StatusCodes.Status404NotFound)
            .Produces<ApiErrorResponse>(StatusCodes.Status422UnprocessableEntity);

        entries.MapGet("/{id:guid}", GetEntry)
            .WithName("GetEntry")
            .Produces<EntryResponse>()
            .Produces(StatusCodes.Status401Unauthorized)
            .Produces<ApiErrorResponse>(StatusCodes.Status404NotFound);

        entries.MapPatch("/{id:guid}", UpdateEntry)
            .AddEndpointFilter<ValidationFilter<UpdateEntryRequest>>()
            .WithName("UpdateEntry")
            .Produces<EntryResponse>()
            .Produces<HttpValidationProblemDetails>(StatusCodes.Status400BadRequest)
            .Produces(StatusCodes.Status401Unauthorized)
            .Produces<ApiErrorResponse>(StatusCodes.Status404NotFound)
            .Produces<ApiErrorResponse>(StatusCodes.Status422UnprocessableEntity);

        entries.MapDelete("/{id:guid}", DeleteEntry)
            .WithName("DeleteEntry")
            .WithDescription(
                "Deletes that day only. If one entry would remain in its range, that entry's rangeId is cleared.")
            .Produces(StatusCodes.Status204NoContent)
            .Produces(StatusCodes.Status401Unauthorized)
            .Produces<ApiErrorResponse>(StatusCodes.Status404NotFound);

        entries.MapDelete("/{id:guid}/range", DeleteEntryRange)
            .WithName("DeleteEntryRange")
            .WithSummary("Delete every entry in this entry's range")
            .WithDescription(
                "Deletes every entry that shares this entry's rangeId, in one transaction. "
                + "An entry with no rangeId is 422 not_in_range. "
                + "A missing id, or another user's id, is 404.")
            .Produces(StatusCodes.Status204NoContent)
            .Produces(StatusCodes.Status401Unauthorized)
            .Produces<ApiErrorResponse>(StatusCodes.Status404NotFound)
            .Produces<ApiErrorResponse>(StatusCodes.Status422UnprocessableEntity);

        return api;
    }

    private static async Task<IResult> ListEntries(
        [AsParameters] ListEntriesRequest request,
        ClaimsPrincipal principal,
        IEntryService entries,
        CancellationToken cancellationToken)
    {
        Guid? userId = ReadUserId(principal);
        if (userId is null)
        {
            return Unauthorized();
        }

        Result<IReadOnlyList<EntryDetails>> result = await entries.ListAsync(
            userId.Value,
            request.TrackIds,
            request.LogTypeId,
            request.From,
            request.To,
            cancellationToken);
        if (result.IsFailure)
        {
            return AuthResults.Problem(result.Error);
        }

        return Results.Ok(result.GetValueOrThrow().Select(ToResponse).ToArray());
    }

    private static async Task<IResult> CreateEntry(
        CreateEntryRequest request,
        ClaimsPrincipal principal,
        IEntryService entries,
        CancellationToken cancellationToken)
    {
        Guid? userId = ReadUserId(principal);
        if (userId is null)
        {
            return Unauthorized();
        }

        Result<EntryDetails> result = await entries.CreateAsync(
            userId.Value,
            request.LogTypeId!.Value,
            request.Date!.Value,
            request.Note,
            cancellationToken);
        if (result.IsFailure)
        {
            return AuthResults.Problem(result.Error);
        }

        EntryResponse body = ToResponse(result.GetValueOrThrow());
        return Results.Created($"/api/v1/entries/{body.Id}", body);
    }

    private static async Task<IResult> CreateEntryRange(
        CreateEntryRangeRequest request,
        ClaimsPrincipal principal,
        IEntryService entries,
        CancellationToken cancellationToken)
    {
        Guid? userId = ReadUserId(principal);
        if (userId is null)
        {
            return Unauthorized();
        }

        Result<CreatedEntryRange> result = await entries.CreateRangeAsync(
            userId.Value,
            request.LogTypeId!.Value,
            request.Date!.Value,
            request.EndDate!.Value,
            request.Note,
            cancellationToken);
        if (result.IsFailure)
        {
            return AuthResults.Problem(result.Error);
        }

        CreatedEntryRange created = result.GetValueOrThrow();
        CreateEntryRangeResponse body = new(
            created.RangeId,
            created.Created.Select(ToResponse).ToArray(),
            created.CreatedCount,
            created.SkippedCount);
        if (created.CreatedCount == 0)
        {
            return Results.Ok(body);
        }

        return Results.Json(body, statusCode: StatusCodes.Status201Created);
    }

    private static async Task<IResult> GetEntry(
        Guid id,
        ClaimsPrincipal principal,
        IEntryService entries,
        CancellationToken cancellationToken)
    {
        Guid? userId = ReadUserId(principal);
        if (userId is null)
        {
            return Unauthorized();
        }

        Result<EntryDetails> result = await entries.GetAsync(userId.Value, id, cancellationToken);
        if (result.IsFailure)
        {
            return AuthResults.Problem(result.Error);
        }

        return Results.Ok(ToResponse(result.GetValueOrThrow()));
    }

    private static async Task<IResult> UpdateEntry(
        Guid id,
        UpdateEntryRequest request,
        ClaimsPrincipal principal,
        IEntryService entries,
        CancellationToken cancellationToken)
    {
        Guid? userId = ReadUserId(principal);
        if (userId is null)
        {
            return Unauthorized();
        }

        Result<EntryDetails> result = await entries.UpdateAsync(
            userId.Value,
            id,
            request.HasDate ? request.Date : null,
            request.HasNote,
            request.Note,
            request.HasLogTypeId ? request.LogTypeId : null,
            cancellationToken);
        if (result.IsFailure)
        {
            return AuthResults.Problem(result.Error);
        }

        return Results.Ok(ToResponse(result.GetValueOrThrow()));
    }

    private static async Task<IResult> DeleteEntry(
        Guid id,
        ClaimsPrincipal principal,
        IEntryService entries,
        CancellationToken cancellationToken)
    {
        Guid? userId = ReadUserId(principal);
        if (userId is null)
        {
            return Unauthorized();
        }

        Result result = await entries.DeleteAsync(userId.Value, id, cancellationToken);
        return result.IsFailure ? AuthResults.Problem(result.Error) : Results.NoContent();
    }

    private static async Task<IResult> DeleteEntryRange(
        Guid id,
        ClaimsPrincipal principal,
        IEntryService entries,
        CancellationToken cancellationToken)
    {
        Guid? userId = ReadUserId(principal);
        if (userId is null)
        {
            return Unauthorized();
        }

        Result result = await entries.DeleteRangeAsync(userId.Value, id, cancellationToken);
        return result.IsFailure ? AuthResults.Problem(result.Error) : Results.NoContent();
    }

    private static EntryResponse ToResponse(EntryDetails entry)
    {
        return new EntryResponse(
            entry.Id,
            entry.TrackId,
            entry.LogTypeId,
            entry.Date,
            entry.Note,
            entry.CreatedAt,
            entry.UpdatedAt,
            entry.RangeId);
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

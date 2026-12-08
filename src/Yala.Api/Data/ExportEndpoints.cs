using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Text.Json;

using FluentValidation;
using FluentValidation.Results;

using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Options;

using Yala.Api.Auth;
using Yala.Application.Auth;
using Yala.Application.Data;
using Yala.Domain.Common;

namespace Yala.Api.Data;

public static class ExportEndpoints
{
    public static RouteGroupBuilder MapExportEndpoints(this RouteGroupBuilder api)
    {
        api.MapGet("/export", Export)
            .WithTags("Data")
            .WithName("ExportData")
            .WithSummary("Download all of your tracks, log types, and entries")
            .WithDescription(
                "Version 1 JSON file. Tracks and log types are in position order. "
                + "Entries refer to them by index. The file has no database ids and no account data. "
                + "Entries logged as one range share an optional range index. Standalone entries omit it. "
                + "The download name is yala-export-YYYY-MM-DD.json.")
            .Produces<ExportDocument>(StatusCodes.Status200OK, "application/json")
            .Produces(StatusCodes.Status401Unauthorized);

        api.MapPost("/import", Import)
            .WithTags("Data")
            .WithName("ImportData")
            .WithSummary("Replace all of your tracks, log types, and entries")
            .WithDescription(
                "Validates the whole document first. Nothing changes when it is invalid. "
                + "A valid import deletes and inserts that user's tracks, log types, and entries in one transaction. "
                + "The body must be "
                + (ExportLimits.MaxImportBytes / (1024 * 1024))
                + " MiB or smaller.")
            .Accepts<ExportDocument>("application/json")
            .Produces(StatusCodes.Status204NoContent)
            .Produces<HttpValidationProblemDetails>(StatusCodes.Status400BadRequest)
            .Produces(StatusCodes.Status401Unauthorized)
            .Produces<ApiErrorResponse>(StatusCodes.Status413PayloadTooLarge)
            .Produces<ApiErrorResponse>(StatusCodes.Status422UnprocessableEntity)
            .WithMetadata(new RequestSizeLimitAttribute(ExportLimits.MaxImportBytes));

        return api;
    }

    private static async Task<IResult> Export(
        HttpContext http,
        ClaimsPrincipal principal,
        IExportService exports,
        CancellationToken cancellationToken)
    {
        Guid? userId = ReadUserId(principal);
        if (userId is null)
        {
            return Unauthorized();
        }

        ExportDocument document = await exports.ExportAsync(userId.Value, cancellationToken);
        JsonSerializerOptions serializer = http.RequestServices
            .GetRequiredService<IOptions<Microsoft.AspNetCore.Http.Json.JsonOptions>>()
            .Value
            .SerializerOptions;
        JsonSerializerOptions indented = new(serializer)
        {
            WriteIndented = true,
        };
        byte[] body = JsonSerializer.SerializeToUtf8Bytes(document, indented);
        return Results.File(body, "application/json", ExportDocuments.FileName(document.ExportedAt));
    }

    private static async Task<IResult> Import(
        ExportDocument? document,
        ClaimsPrincipal principal,
        IValidator<ExportDocument> validator,
        IExportService exports,
        CancellationToken cancellationToken)
    {
        Guid? userId = ReadUserId(principal);
        if (userId is null)
        {
            return Unauthorized();
        }

        if (document is null)
        {
            return Results.ValidationProblem(new Dictionary<string, string[]>
            {
                ["body"] = ["A request body is required."],
            });
        }

        ValidationResult validation = await validator.ValidateAsync(document, cancellationToken);
        if (!validation.IsValid)
        {
            return Invalid(validation.Errors[0]);
        }

        Result result = await exports.ImportAsync(userId.Value, document, cancellationToken);
        return result.IsFailure ? AuthResults.Problem(result.Error) : Results.NoContent();
    }

    private static IResult Invalid(ValidationFailure failure)
    {
        string code = string.IsNullOrEmpty(failure.ErrorCode)
            ? ExportErrors.BodyRequired.Code
            : failure.ErrorCode;
        return Results.Json(
            new ApiErrorResponse(code, failure.ErrorMessage),
            statusCode: StatusCodes.Status422UnprocessableEntity);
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

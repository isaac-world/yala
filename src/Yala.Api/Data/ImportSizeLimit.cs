using Microsoft.AspNetCore.Http.Features;

using Yala.Api.Auth;
using Yala.Application.Data;

namespace Yala.Api.Data;

public static class ImportSizeLimit
{
    public static void UseImportSizeLimit(this WebApplication app)
    {
        app.Use(async (context, next) =>
        {
            await InvokeAsync(context, next);
        });
    }

    public static async Task InvokeAsync(HttpContext context, RequestDelegate next)
    {
        ArgumentNullException.ThrowIfNull(context);
        ArgumentNullException.ThrowIfNull(next);
        if (!IsImport(context))
        {
            await next(context);
            return;
        }

        // Runs before the body is read, so the per-endpoint limit can be higher than the server default.
        IHttpMaxRequestBodySizeFeature? feature = context.Features.Get<IHttpMaxRequestBodySizeFeature>();
        if (feature is { IsReadOnly: false })
        {
            feature.MaxRequestBodySize = ExportLimits.MaxImportBytes;
        }

        if (context.Request.ContentLength is long length && length > ExportLimits.MaxImportBytes)
        {
            context.Response.StatusCode = StatusCodes.Status413PayloadTooLarge;
            await context.Response.WriteAsJsonAsync(
                new ApiErrorResponse("import_too_large", ExportLimits.TooLargeMessage),
                context.RequestAborted);
            return;
        }

        await next(context);
    }

    private static bool IsImport(HttpContext context)
    {
        return HttpMethods.IsPost(context.Request.Method)
            && context.Request.Path.Equals("/api/v1/import", StringComparison.OrdinalIgnoreCase);
    }
}

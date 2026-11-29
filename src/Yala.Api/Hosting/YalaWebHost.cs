using System.Text.RegularExpressions;

using Microsoft.AspNetCore.StaticFiles;
using Microsoft.Net.Http.Headers;

using Yala.Api.Auth;

namespace Yala.Api.Hosting;

public static partial class YalaWebHost
{
    private const string HashedAssetCacheControl = "public, max-age=31536000, immutable";

    private const string IndexCacheControl = "no-cache";

    public static void UseYalaStaticFiles(this WebApplication app)
    {
        app.UseStaticFiles(new StaticFileOptions
        {
            OnPrepareResponse = PrepareCache,
        });

        // Static files skip a request that already matched an endpoint, so the
        // SPA fallback stays on paths with no file extension. A missing asset
        // matches nothing. End it here, before the auth fallback would answer 401.
        app.Use(async (context, next) =>
        {
            if (context.GetEndpoint() is null && HasFileExtension(context.Request.Path))
            {
                context.Response.StatusCode = StatusCodes.Status404NotFound;
                return;
            }

            await next(context);
        });
    }

    public static void MapYalaSpaFallback(this WebApplication app)
    {
        app.MapFallback(ServeFallbackAsync).AllowAnonymous();
    }

    private static void PrepareCache(StaticFileResponseContext context)
    {
        string name = context.File.Name;
        if (name.Equals("index.html", StringComparison.OrdinalIgnoreCase))
        {
            context.Context.Response.Headers[HeaderNames.CacheControl] = IndexCacheControl;
            return;
        }

        if (IsHashedAsset(name))
        {
            context.Context.Response.Headers[HeaderNames.CacheControl] = HashedAssetCacheControl;
        }
    }

    private static bool IsHashedAsset(string fileName)
    {
        return HashedAssetName().IsMatch(fileName);
    }

    [GeneratedRegex("-[A-Za-z0-9_-]{8,}\\.[A-Za-z0-9]+$", RegexOptions.CultureInvariant | RegexOptions.ExplicitCapture)]
    private static partial Regex HashedAssetName();

    private static async Task ServeFallbackAsync(HttpContext context)
    {
        if (IsApiOrHealth(context.Request.Path))
        {
            await Results.Json(
                new ApiErrorResponse("not_found", "Not found."),
                statusCode: StatusCodes.Status404NotFound).ExecuteAsync(context);
            return;
        }

        if (!HttpMethods.IsGet(context.Request.Method) && !HttpMethods.IsHead(context.Request.Method))
        {
            context.Response.StatusCode = StatusCodes.Status404NotFound;
            return;
        }

        if (HasFileExtension(context.Request.Path))
        {
            context.Response.StatusCode = StatusCodes.Status404NotFound;
            return;
        }

        string? indexPath = IndexFile(context);
        if (indexPath is null)
        {
            context.Response.StatusCode = StatusCodes.Status404NotFound;
            return;
        }

        context.Response.ContentType = "text/html; charset=utf-8";
        context.Response.Headers[HeaderNames.CacheControl] = IndexCacheControl;
        await context.Response.SendFileAsync(indexPath);
    }

    private static bool IsApiOrHealth(PathString path)
    {
        return path.StartsWithSegments("/api") || path.StartsWithSegments("/health");
    }

    private static bool HasFileExtension(PathString path)
    {
        string value = path.Value ?? string.Empty;
        int slash = value.LastIndexOf('/');
        string segment = slash >= 0 ? value[(slash + 1)..] : value;
        return segment.Contains('.', StringComparison.Ordinal);
    }

    private static string? IndexFile(HttpContext context)
    {
        string? webRoot = context.RequestServices.GetRequiredService<IWebHostEnvironment>().WebRootPath;
        if (string.IsNullOrEmpty(webRoot))
        {
            return null;
        }

        string indexPath = Path.Combine(webRoot, "index.html");
        return File.Exists(indexPath) ? indexPath : null;
    }
}

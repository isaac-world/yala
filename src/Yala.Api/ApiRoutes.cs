using Yala.Api.Auth;
using Yala.Api.Data;
using Yala.Api.Entries;
using Yala.Api.Statistics;
using Yala.Api.Tracks;

namespace Yala.Api;

public static class ApiRoutes
{
    public static RouteGroupBuilder MapApi(this WebApplication app)
    {
        RouteGroupBuilder api = app.MapGroup("/api/v1");
        api.MapAuthEndpoints();
        api.MapTrackEndpoints();
        api.MapEntryEndpoints();
        api.MapStatsEndpoints();
        api.MapExportEndpoints();
        return api;
    }
}

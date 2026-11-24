using Yala.Api.Auth;
using Yala.Api.Tracks;

namespace Yala.Api;

public static class ApiRoutes
{
    public static RouteGroupBuilder MapApi(this WebApplication app)
    {
        RouteGroupBuilder api = app.MapGroup("/api/v1");
        api.MapAuthEndpoints();
        api.MapTrackEndpoints();
        return api;
    }
}

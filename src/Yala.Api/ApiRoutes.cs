using Yala.Api.Auth;

namespace Yala.Api;

public static class ApiRoutes
{
    public static RouteGroupBuilder MapApi(this WebApplication app)
    {
        RouteGroupBuilder api = app.MapGroup("/api/v1");
        api.MapAuthEndpoints();
        return api;
    }
}

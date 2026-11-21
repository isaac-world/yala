namespace Yala.Api;

public static class ApiRoutes
{
    public static RouteGroupBuilder MapApi(this WebApplication app)
    {
        return app.MapGroup("/api/v1");
    }
}

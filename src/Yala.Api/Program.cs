using Yala.Api;
using Yala.Infrastructure.DependencyInjection;
using Yala.Infrastructure.Persistence;

WebApplicationBuilder builder = WebApplication.CreateBuilder(args);

builder.Services.AddYalaInfrastructure(builder.Configuration);

WebApplication app = builder.Build();

await YalaDatabaseMigrator.ApplyAsync(app.Services);

app.MapGet("/health", () => Results.Ok(new { status = "ok" }));
app.MapApi();

app.Run();

/// <summary>
/// Entry point marker so integration tests can host the API.
/// </summary>
public partial class Program
{
}

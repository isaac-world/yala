using Yala.Api;
using Yala.Api.Auth;
using Yala.Api.Data;
using Yala.Api.Hosting;
using Yala.Application.DependencyInjection;
using Yala.Infrastructure.Auth;
using Yala.Infrastructure.DependencyInjection;
using Yala.Infrastructure.Persistence;

WebApplicationBuilder builder = WebApplication.CreateBuilder(args);

builder.Services.AddYalaApplication();
builder.Services.AddYalaInfrastructure(builder.Configuration, builder.Environment.IsDevelopment());
builder.Services.AddYalaApi();

WebApplication app = builder.Build();

await YalaDatabaseMigrator.ApplyAsync(app.Services);

app.UseForwardedHeaders();
app.UseYalaStaticFiles();
app.UseImportSizeLimit();
app.UseAuthentication();
app.UseAuthorization();
app.UseRateLimiter();

app.MapGet("/health", () => Results.Ok(new { status = "ok" })).AllowAnonymous();
app.MapOpenApi();
app.MapApi();
app.MapYalaSpaFallback();

JwtOptions jwt = app.Services.GetRequiredService<JwtOptions>();
if (jwt.UsingDevelopmentSigningKey)
{
    app.Logger.LogWarning("YALA_JWT_SIGNING_KEY is not set. Using the built-in Development signing key.");
}

app.Run();

/// <summary>
/// Entry point marker so integration tests can host the API.
/// </summary>
public partial class Program
{
}

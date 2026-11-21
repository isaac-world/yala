using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using Microsoft.Extensions.Hosting;

using Yala.Infrastructure.DependencyInjection;
using Yala.Infrastructure.Persistence;

namespace Yala.Api.Tests.Support;

public sealed class YalaApiFactory : WebApplicationFactory<Program>
{
    public YalaApiFactory(string databasePath)
    {
        DatabasePath = databasePath;
    }

    public string DatabasePath { get; }

    protected override void ConfigureWebHost(IWebHostBuilder builder)
    {
        builder.UseEnvironment(Environments.Production);
        builder.ConfigureServices(services =>
        {
            services.RemoveAll<DbContextOptions<YalaDbContext>>();
            services.RemoveAll<YalaDbContext>();
            services.AddYalaInfrastructure(DatabasePath);
        });
    }
}

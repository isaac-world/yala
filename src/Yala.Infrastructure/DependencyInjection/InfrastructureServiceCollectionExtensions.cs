using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;

using Yala.Infrastructure.Persistence;

namespace Yala.Infrastructure.DependencyInjection;

public static class InfrastructureServiceCollectionExtensions
{
    public static IServiceCollection AddYalaInfrastructure(this IServiceCollection services, IConfiguration configuration)
    {
        return services.AddYalaInfrastructure(configuration["YALA_DB_PATH"]);
    }

    public static IServiceCollection AddYalaInfrastructure(this IServiceCollection services, string? databasePath)
    {
        string path = YalaDatabase.ResolvePath(databasePath);
        string connectionString = YalaDatabase.BuildConnectionString(path);

        services.AddDbContext<YalaDbContext>(options =>
        {
            options.UseSqlite(connectionString);
            options.AddInterceptors(new SqlitePragmaInterceptor());
        });

        return services;
    }
}

using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

namespace Yala.Infrastructure.Persistence;

public static class YalaDatabaseMigrator
{
    /// <summary>
    /// Applies pending EF Core migrations. Runs in every environment, including Production.
    /// </summary>
    public static async Task ApplyAsync(IServiceProvider services, CancellationToken cancellationToken = default)
    {
        await using AsyncServiceScope scope = services.CreateAsyncScope();
        YalaDbContext database = scope.ServiceProvider.GetRequiredService<YalaDbContext>();
        await database.Database.MigrateAsync(cancellationToken);
    }
}

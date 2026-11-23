using System.Data.Common;

using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

using Yala.Api.Tests.Support;
using Yala.Infrastructure.Persistence;

namespace Yala.Api.Tests;

public sealed class DatabaseStartupTests
{
    [Fact]
    public async Task Start_EmptyDirectory_CreatesDatabaseAndSecondStartAppliesNothing()
    {
        string root = Path.Combine(Path.GetTempPath(), "yala-tests", Guid.NewGuid().ToString("N"));
        string databasePath = Path.Combine(root, "nested", "yala.db");
        try
        {
            IReadOnlyList<string> applied;
            await using (YalaApiFactory first = new(databasePath))
            {
                using HttpClient client = first.CreateClient();
                using HttpResponseMessage response = await client.GetAsync("/health");
                response.EnsureSuccessStatusCode();

                File.Exists(databasePath).Should().BeTrue();
                applied = await ReadAppliedMigrationsAsync(first);
                applied.Should().Contain(name => name.EndsWith("_InitialCreate", StringComparison.Ordinal));
                applied.Should().Contain(name => name.EndsWith("_AddAuthentication", StringComparison.Ordinal));
                (await ReadPendingMigrationsAsync(first)).Should().BeEmpty();
                await AssertPragmasAsync(first);
            }

            await using (YalaApiFactory second = new(databasePath))
            {
                using HttpClient client = second.CreateClient();
                using HttpResponseMessage response = await client.GetAsync("/health");
                response.EnsureSuccessStatusCode();

                IReadOnlyList<string> appliedAgain = await ReadAppliedMigrationsAsync(second);
                appliedAgain.Should().Equal(applied);
                (await ReadPendingMigrationsAsync(second)).Should().BeEmpty();
            }
        }
        finally
        {
            SqliteConnection.ClearAllPools();
            if (Directory.Exists(root))
            {
                Directory.Delete(root, recursive: true);
            }
        }
    }

    private static async Task<IReadOnlyList<string>> ReadAppliedMigrationsAsync(YalaApiFactory factory)
    {
        await using AsyncServiceScope scope = factory.Services.CreateAsyncScope();
        YalaDbContext database = scope.ServiceProvider.GetRequiredService<YalaDbContext>();
        return (await database.Database.GetAppliedMigrationsAsync()).ToList();
    }

    private static async Task<IReadOnlyList<string>> ReadPendingMigrationsAsync(YalaApiFactory factory)
    {
        await using AsyncServiceScope scope = factory.Services.CreateAsyncScope();
        YalaDbContext database = scope.ServiceProvider.GetRequiredService<YalaDbContext>();
        return (await database.Database.GetPendingMigrationsAsync()).ToList();
    }

    private static async Task AssertPragmasAsync(YalaApiFactory factory)
    {
        await using AsyncServiceScope scope = factory.Services.CreateAsyncScope();
        YalaDbContext database = scope.ServiceProvider.GetRequiredService<YalaDbContext>();
        DbConnection connection = database.Database.GetDbConnection();
        await connection.OpenAsync();
        await using DbCommand command = connection.CreateCommand();
        command.CommandText = "PRAGMA journal_mode;";
        object? mode = await command.ExecuteScalarAsync();
        mode.Should().Be("wal");

        command.CommandText = "PRAGMA foreign_keys;";
        object? foreignKeys = await command.ExecuteScalarAsync();
        Convert.ToInt64(foreignKeys, System.Globalization.CultureInfo.InvariantCulture).Should().Be(1L);
    }
}

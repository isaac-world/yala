using System.Data.Common;

using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

using Yala.Api.Tests.Support;
using Yala.Domain.Entries;
using Yala.Domain.Tracks;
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

    [Fact]
    public async Task Migrate_LogTypeCreatedBeforeTrackStreaks_DefaultsToTrue()
    {
        string root = Path.Combine(Path.GetTempPath(), "yala-tests", Guid.NewGuid().ToString("N"));
        string databasePath = Path.Combine(root, "yala.db");
        Directory.CreateDirectory(root);
        try
        {
            DbContextOptions<YalaDbContext> options = new DbContextOptionsBuilder<YalaDbContext>()
                .UseSqlite(YalaDatabase.BuildConnectionString(databasePath))
                .Options;
            Guid userId = Guid.CreateVersion7();
            Guid trackId = Guid.CreateVersion7();
            Guid logTypeId = Guid.CreateVersion7();
            DateTimeOffset createdAt = new(2026, 11, 1, 0, 0, 0, TimeSpan.Zero);

            await using (YalaDbContext database = new(options))
            {
                string previous = database.Database.GetMigrations()
                    .Single(name => name.EndsWith("_AddEntries", StringComparison.Ordinal));
                await database.Database.MigrateAsync(previous);
                await database.Database.ExecuteSqlRawAsync(
                    "INSERT INTO Users (Id, Email, PasswordHash, CreatedAt) VALUES ({0}, {1}, {2}, {3})",
                    userId,
                    "ada@example.com",
                    "hash",
                    createdAt);
                await database.Database.ExecuteSqlRawAsync(
                    "INSERT INTO Tracks (Id, UserId, Name, Position, IsDefault) VALUES ({0}, {1}, {2}, {3}, {4})",
                    trackId,
                    userId,
                    "My Track",
                    0,
                    true);
                await database.Database.ExecuteSqlRawAsync(
                    "INSERT INTO LogTypes (Id, TrackId, Name, Color, IconKind, Position) VALUES ({0}, {1}, {2}, {3}, {4}, {5})",
                    logTypeId,
                    trackId,
                    "Filter",
                    "slate",
                    "none",
                    0);
            }

            await using (YalaDbContext database = new(options))
            {
                await database.Database.MigrateAsync();
                LogType logType = await database.LogTypes.SingleAsync(item => item.Id == logTypeId);
                logType.TrackStreaks.Should().BeTrue();
                logType.Name.Should().Be("Filter");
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

    [Fact]
    public async Task Migrate_EntryCreatedBeforeRangeId_StaysNullAndTheColumnDropsOnTheWayDown()
    {
        string root = Path.Combine(Path.GetTempPath(), "yala-tests", Guid.NewGuid().ToString("N"));
        string databasePath = Path.Combine(root, "yala.db");
        Directory.CreateDirectory(root);
        try
        {
            DbContextOptions<YalaDbContext> options = new DbContextOptionsBuilder<YalaDbContext>()
                .UseSqlite(YalaDatabase.BuildConnectionString(databasePath))
                .Options;
            Guid userId = Guid.CreateVersion7();
            Guid trackId = Guid.CreateVersion7();
            Guid logTypeId = Guid.CreateVersion7();
            Guid entryId = Guid.CreateVersion7();
            DateTimeOffset createdAt = new(2026, 11, 1, 0, 0, 0, TimeSpan.Zero);

            string previous;
            await using (YalaDbContext database = new(options))
            {
                previous = database.Database.GetMigrations()
                    .Single(name => name.EndsWith("_AddLogTypeTrackStreaks", StringComparison.Ordinal));
                await database.Database.MigrateAsync(previous);
                await database.Database.ExecuteSqlRawAsync(
                    "INSERT INTO Users (Id, Email, PasswordHash, CreatedAt) VALUES ({0}, {1}, {2}, {3})",
                    userId,
                    "ada@example.com",
                    "hash",
                    createdAt);
                await database.Database.ExecuteSqlRawAsync(
                    "INSERT INTO Tracks (Id, UserId, Name, Position, IsDefault) VALUES ({0}, {1}, {2}, {3}, {4})",
                    trackId,
                    userId,
                    "My Track",
                    0,
                    true);
                await database.Database.ExecuteSqlRawAsync(
                    "INSERT INTO LogTypes (Id, TrackId, Name, Color, IconKind, Position, TrackStreaks) VALUES ({0}, {1}, {2}, {3}, {4}, {5}, {6})",
                    logTypeId,
                    trackId,
                    "Run",
                    "sage",
                    "none",
                    0,
                    true);
                await database.Database.ExecuteSqlRawAsync(
                    "INSERT INTO Entries (Id, LogTypeId, Date, CreatedAt, UpdatedAt) VALUES ({0}, {1}, {2}, {3}, {4})",
                    entryId,
                    logTypeId,
                    "2026-01-01",
                    createdAt,
                    createdAt);
            }

            await using (YalaDbContext database = new(options))
            {
                await database.Database.MigrateAsync();
                Entry entry = await database.Entries.SingleAsync(item => item.Id == entryId);
                entry.RangeId.Should().BeNull();
                entry.Date.Should().Be(new DateOnly(2026, 1, 1));
                (await ScalarAsync(database, "SELECT COUNT(*) FROM sqlite_master WHERE type = 'index' AND name = 'IX_Entries_RangeId'"))
                    .Should().Be(1L);
            }

            await using (YalaDbContext database = new(options))
            {
                await database.Database.MigrateAsync(previous);
                (await ScalarAsync(database, "SELECT COUNT(*) FROM pragma_table_info('Entries') WHERE name = 'RangeId'"))
                    .Should().Be(0L);
                (await ScalarAsync(database, "SELECT COUNT(*) FROM Entries"))
                    .Should().Be(1L);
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

    private static async Task<long> ScalarAsync(YalaDbContext database, string sql)
    {
        DbConnection connection = database.Database.GetDbConnection();
        await connection.OpenAsync();
        await using DbCommand command = connection.CreateCommand();
        command.CommandText = sql;
        object? value = await command.ExecuteScalarAsync();
        return Convert.ToInt64(value, System.Globalization.CultureInfo.InvariantCulture);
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

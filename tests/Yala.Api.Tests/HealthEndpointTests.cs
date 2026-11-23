using System.Net;

using Microsoft.Data.Sqlite;

using Yala.Api.Tests.Support;

namespace Yala.Api.Tests;

public sealed class HealthEndpointTests
{
    [Fact]
    public async Task Get_RunningApi_ReturnsOkStatus()
    {
        string databasePath = NewDatabasePath();
        try
        {
            await using YalaApiFactory factory = new(databasePath);
            using HttpClient client = factory.CreateClient();

            using HttpResponseMessage response = await client.GetAsync("/health");

            response.StatusCode.Should().Be(HttpStatusCode.OK);
            response.Content.Headers.ContentType?.MediaType.Should().Be("application/json");
            string body = await response.Content.ReadAsStringAsync();
            body.Should().Be("{\"status\":\"ok\"}");
        }
        finally
        {
            SqliteConnection.ClearAllPools();
            DeleteDatabase(databasePath);
        }
    }

    private static string NewDatabasePath()
    {
        return Path.Combine(Path.GetTempPath(), "yala-tests", Guid.NewGuid().ToString("N"), "yala.db");
    }

    private static void DeleteDatabase(string databasePath)
    {
        string? directory = Path.GetDirectoryName(databasePath);
        if (directory is not null && Directory.Exists(directory))
        {
            Directory.Delete(directory, recursive: true);
        }
    }
}

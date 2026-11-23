using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;

using Microsoft.Data.Sqlite;

namespace Yala.Api.Tests.Support;

public sealed class AuthTest : IAsyncDisposable
{
    private static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web);

    public AuthTest(YalaApiFactoryOptions? options = null)
    {
        Root = Path.Combine(Path.GetTempPath(), "yala-tests", Guid.NewGuid().ToString("N"));
        DatabasePath = Path.Combine(Root, "yala.db");
        Factory = new YalaApiFactory(DatabasePath, options ?? new YalaApiFactoryOptions());
        Client = Factory.CreateClient();
    }

    public string Root { get; }

    public string DatabasePath { get; }

    public YalaApiFactory Factory { get; }

    public HttpClient Client { get; }

    public static Task<HttpResponseMessage> PostAsync(HttpClient client, string path, object body)
    {
        return client.PostAsJsonAsync(path, body, Json);
    }

    public static async Task<JsonElement> ReadAsync(HttpResponseMessage response)
    {
        string body = await response.Content.ReadAsStringAsync();
        using JsonDocument document = JsonDocument.Parse(string.IsNullOrWhiteSpace(body) ? "{}" : body);
        return document.RootElement.Clone();
    }

    public static void UseBearer(HttpClient client, string accessToken)
    {
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", accessToken);
    }

    public async ValueTask DisposeAsync()
    {
        Client.Dispose();
        await Factory.DisposeAsync();
        SqliteConnection.ClearAllPools();
        if (Directory.Exists(Root))
        {
            Directory.Delete(Root, recursive: true);
        }
    }
}

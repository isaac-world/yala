using System.Net;
using System.Text.Json;

using Microsoft.Data.Sqlite;

using Yala.Api.Tests.Support;

namespace Yala.Api.Tests;

public sealed class SpaFilesTests
{
    private const string IndexMarker = "yala-spa-index";

    [Fact]
    public async Task Get_ClientRoute_ServesIndexHtmlWithNoCache()
    {
        await using SpaHost host = new();

        using HttpResponseMessage root = await host.Client.GetAsync("/");
        await AssertIndexAsync(root);

        using HttpResponseMessage login = await host.Client.GetAsync("/login");
        await AssertIndexAsync(login);

        using HttpResponseMessage nested = await host.Client.GetAsync("/types/019a0b3c-7def-7abc-8def-0123456789ab");
        await AssertIndexAsync(nested);
    }

    [Fact]
    public async Task Get_IndexHtml_SendsNoCache()
    {
        await using SpaHost host = new();

        using HttpResponseMessage response = await host.Client.GetAsync("/index.html");

        await AssertIndexAsync(response);
    }

    [Fact]
    public async Task Get_HashedAsset_SendsALongCacheHeader()
    {
        await using SpaHost host = new();

        using HttpResponseMessage response = await host.Client.GetAsync("/assets/app-abcdefgh.js");

        response.StatusCode.Should().Be(HttpStatusCode.OK);
        (await response.Content.ReadAsStringAsync()).Should().Be("console.log('yala');");
        CacheControl(response).Should().Be("public, max-age=31536000, immutable");
    }

    [Fact]
    public async Task Get_UnhashedFile_DoesNotSendALongCacheHeader()
    {
        await using SpaHost host = new();

        using HttpResponseMessage response = await host.Client.GetAsync("/favicon.svg");

        response.StatusCode.Should().Be(HttpStatusCode.OK);
        CacheControl(response).Should().NotContain("immutable");
        CacheControl(response).Should().NotContain("max-age=31536000");
    }

    [Fact]
    public async Task Get_MissingFile_DoesNotServeIndexHtml()
    {
        await using SpaHost host = new();

        using HttpResponseMessage response = await host.Client.GetAsync("/assets/missing-abcdefgh.js");

        response.StatusCode.Should().Be(HttpStatusCode.NotFound);
        (await response.Content.ReadAsStringAsync()).Should().NotContain(IndexMarker);
    }

    [Fact]
    public async Task Get_UnknownApiPath_ReturnsJsonNotFound()
    {
        await using SpaHost host = new();

        using HttpResponseMessage response = await host.Client.GetAsync("/api/v1/does-not-exist");

        response.StatusCode.Should().Be(HttpStatusCode.NotFound);
        response.Content.Headers.ContentType?.MediaType.Should().Be("application/json");
        string body = await response.Content.ReadAsStringAsync();
        body.Should().NotContain(IndexMarker);
        using JsonDocument document = JsonDocument.Parse(body);
        document.RootElement.GetProperty("error").GetString().Should().Be("not_found");
    }

    [Fact]
    public async Task Get_Health_IsNotRewritten()
    {
        await using SpaHost host = new();

        using HttpResponseMessage response = await host.Client.GetAsync("/health");

        response.StatusCode.Should().Be(HttpStatusCode.OK);
        response.Content.Headers.ContentType?.MediaType.Should().Be("application/json");
        (await response.Content.ReadAsStringAsync()).Should().Be("{\"status\":\"ok\"}");
    }

    private static async Task AssertIndexAsync(HttpResponseMessage response)
    {
        response.StatusCode.Should().Be(HttpStatusCode.OK);
        response.Content.Headers.ContentType?.MediaType.Should().Be("text/html");
        CacheControl(response).Should().Be("no-cache");
        (await response.Content.ReadAsStringAsync()).Should().Contain(IndexMarker);
    }

    private static string CacheControl(HttpResponseMessage response)
    {
        return response.Headers.TryGetValues("Cache-Control", out IEnumerable<string>? values)
            ? string.Join(", ", values)
            : string.Empty;
    }

    private sealed class SpaHost : IAsyncDisposable
    {
        private readonly string _root;
        private readonly YalaApiFactory _factory;

        public SpaHost()
        {
            _root = Path.Combine(Path.GetTempPath(), "yala-tests", Guid.NewGuid().ToString("N"));
            string webRoot = Path.Combine(_root, "wwwroot");
            Directory.CreateDirectory(Path.Combine(webRoot, "assets"));
            File.WriteAllText(
                Path.Combine(webRoot, "index.html"),
                $"<!doctype html><title>Yala</title><div id=\"{IndexMarker}\"></div>");
            File.WriteAllText(Path.Combine(webRoot, "assets", "app-abcdefgh.js"), "console.log('yala');");
            File.WriteAllText(Path.Combine(webRoot, "favicon.svg"), "<svg xmlns=\"http://www.w3.org/2000/svg\"></svg>");
            _factory = new YalaApiFactory(
                Path.Combine(_root, "yala.db"),
                new YalaApiFactoryOptions { WebRoot = webRoot });
            Client = _factory.CreateClient();
        }

        public HttpClient Client { get; }

        public async ValueTask DisposeAsync()
        {
            Client.Dispose();
            await _factory.DisposeAsync();
            SqliteConnection.ClearAllPools();
            if (Directory.Exists(_root))
            {
                Directory.Delete(_root, recursive: true);
            }
        }
    }
}

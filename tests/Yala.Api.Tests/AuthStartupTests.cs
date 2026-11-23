using System.Net;

using Microsoft.Data.Sqlite;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;

using Yala.Api.Tests.Support;
using Yala.Infrastructure.Auth;

namespace Yala.Api.Tests;

public sealed class AuthStartupTests
{
    [Fact]
    public void CreateClient_ProductionWithoutSigningKey_RefusesToStart()
    {
        string root = NewRoot();
        try
        {
            using YalaApiFactory factory = new(
                Path.Combine(root, "yala.db"),
                new YalaApiFactoryOptions { OmitSigningKey = true });
            Action act = () => factory.CreateClient();

            act.Should().Throw<Exception>().Where(exception => Contains(exception, "YALA_JWT_SIGNING_KEY"));
        }
        finally
        {
            Cleanup(root);
        }
    }

    [Fact]
    public void CreateClient_ShortSigningKey_RefusesToStart()
    {
        string root = NewRoot();
        try
        {
            using YalaApiFactory factory = new(
                Path.Combine(root, "yala.db"),
                new YalaApiFactoryOptions { SigningKey = "too-short", Environment = Environments.Development });
            Action act = () => factory.CreateClient();

            act.Should().Throw<Exception>().Where(exception => Contains(exception, "at least 32 bytes"));
        }
        finally
        {
            Cleanup(root);
        }
    }

    [Fact]
    public async Task CreateClient_DevelopmentWithoutSigningKey_StartsWithTheDevelopmentKey()
    {
        string root = NewRoot();
        try
        {
            await using YalaApiFactory factory = new(
                Path.Combine(root, "yala.db"),
                new YalaApiFactoryOptions
                {
                    OmitSigningKey = true,
                    Environment = Environments.Development,
                });
            using HttpClient client = factory.CreateClient();

            using HttpResponseMessage response = await client.GetAsync("/health");
            response.StatusCode.Should().Be(HttpStatusCode.OK);
            JwtOptions jwt = factory.Services.GetRequiredService<JwtOptions>();
            jwt.UsingDevelopmentSigningKey.Should().BeTrue();
            jwt.SigningKey.Should().Be(YalaAuthConfiguration.DevelopmentSigningKey);
        }
        finally
        {
            Cleanup(root);
        }
    }

    private static string NewRoot()
    {
        return Path.Combine(Path.GetTempPath(), "yala-tests", Guid.NewGuid().ToString("N"));
    }

    private static void Cleanup(string root)
    {
        SqliteConnection.ClearAllPools();
        if (Directory.Exists(root))
        {
            Directory.Delete(root, recursive: true);
        }
    }

    private static bool Contains(Exception exception, string text)
    {
        if (exception is AggregateException aggregate)
        {
            return aggregate.Flatten().InnerExceptions.Any(inner => Contains(inner, text));
        }

        for (Exception? current = exception; current is not null; current = current.InnerException)
        {
            if (current.Message.Contains(text, StringComparison.Ordinal))
            {
                return true;
            }
        }

        return false;
    }
}

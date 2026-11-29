using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using Microsoft.Extensions.Hosting;

using Yala.Api.Auth;
using Yala.Application.Auth;
using Yala.Infrastructure.DependencyInjection;
using Yala.Infrastructure.Persistence;

namespace Yala.Api.Tests.Support;

public sealed class YalaApiFactoryOptions
{
    public string Environment { get; init; } = Environments.Production;

    public bool AllowRegistration { get; init; } = true;

    public string PublicUrl { get; init; } = "http://localhost:5080";

    public string? SigningKey { get; init; }

    public bool OmitSigningKey { get; init; }

    public int RatePermitLimit { get; init; } = 1000;

    public bool UseCapturingEmail { get; init; } = true;

    public string? WebRoot { get; init; }
}

public sealed class YalaApiFactory : WebApplicationFactory<Program>
{
    public const string TestSigningKey = "test-signing-key-0123456789abcdef";

    public YalaApiFactory(string databasePath)
        : this(databasePath, new YalaApiFactoryOptions())
    {
    }

    public YalaApiFactory(string databasePath, YalaApiFactoryOptions options)
    {
        DatabasePath = databasePath;
        Options = options;
        Email = new CapturingEmailSender();
    }

    public string DatabasePath { get; }

    public YalaApiFactoryOptions Options { get; }

    public CapturingEmailSender Email { get; }

    protected override void ConfigureWebHost(IWebHostBuilder builder)
    {
        string signingKey = Options.OmitSigningKey
            ? string.Empty
            : Options.SigningKey ?? TestSigningKey;
        builder.UseEnvironment(Options.Environment);
        if (!string.IsNullOrEmpty(Options.WebRoot))
        {
            builder.UseWebRoot(Options.WebRoot);
        }
        builder.UseSetting("YALA_JWT_SIGNING_KEY", signingKey);
        builder.UseSetting("YALA_ALLOW_REGISTRATION", Options.AllowRegistration ? "true" : "false");
        builder.UseSetting("YALA_PUBLIC_URL", Options.PublicUrl);
        builder.UseSetting("YALA_DB_PATH", DatabasePath);
        builder.ConfigureAppConfiguration((_, config) =>
        {
            config.AddInMemoryCollection(new Dictionary<string, string?>
            {
                ["YALA_JWT_SIGNING_KEY"] = signingKey,
                ["YALA_ALLOW_REGISTRATION"] = Options.AllowRegistration ? "true" : "false",
                ["YALA_PUBLIC_URL"] = Options.PublicUrl,
                ["YALA_DB_PATH"] = DatabasePath,
            });
        });
        builder.ConfigureServices(services =>
        {
            services.RemoveAll<DbContextOptions<YalaDbContext>>();
            services.RemoveAll<YalaDbContext>();
            services.AddYalaInfrastructure(DatabasePath);
            services.RemoveAll<RegistrationOptions>();
            services.AddSingleton(new RegistrationOptions(Options.AllowRegistration, Options.PublicUrl));
            if (Options.UseCapturingEmail)
            {
                services.RemoveAll<IEmailSender>();
                services.AddSingleton<IEmailSender>(Email);
            }
            else
            {
                EmailFallback fallback = Options.Environment == Environments.Development
                    ? EmailFallback.Log
                    : EmailFallback.FailClosed;
                services.RemoveAll<EmailOptions>();
                services.AddSingleton(new EmailOptions(smtpConfigured: false, fallback, smtp: null));
            }

            services.RemoveAll<AuthRateLimitOptions>();
            services.AddSingleton(new AuthRateLimitOptions
            {
                PermitLimit = Options.RatePermitLimit,
                Window = TimeSpan.FromMinutes(1),
            });
        });
    }
}

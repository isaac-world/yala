using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;

using Yala.Application.Auth;
using Yala.Application.Entries;
using Yala.Application.Statistics;
using Yala.Application.Tracks;
using Yala.Infrastructure.Auth;
using Yala.Infrastructure.Persistence;

namespace Yala.Infrastructure.DependencyInjection;

public static class InfrastructureServiceCollectionExtensions
{
    public static IServiceCollection AddYalaInfrastructure(
        this IServiceCollection services,
        IConfiguration configuration,
        bool isDevelopment)
    {
        services.AddYalaInfrastructure(configuration["YALA_DB_PATH"]);
        services.AddSingleton(YalaAuthConfiguration.ReadJwt(configuration, isDevelopment));
        services.AddSingleton(YalaAuthConfiguration.ReadRegistration(configuration));
        services.AddSingleton(YalaAuthConfiguration.ReadEmail(configuration, isDevelopment));
        services.AddSingleton(TimeProvider.System);
        services.AddSingleton<IPasswordHasher, AspNetPasswordHasher>();
        services.AddSingleton<IAccessTokenIssuer, JwtAccessTokenIssuer>();
        services.AddSingleton<IEmailTransport, MailKitEmailTransport>();
        services.AddScoped<IUserRepository, UserRepository>();
        services.AddScoped<ITrackRepository, TrackRepository>();
        services.AddScoped<ILogTypeRepository, LogTypeRepository>();
        services.AddScoped<IEntryRepository, EntryRepository>();
        services.AddScoped<IEntryCounter, EntryCounter>();
        services.AddScoped<ILogTypeDateReader, LogTypeDateReader>();
        services.AddScoped<IRefreshTokenRepository, RefreshTokenRepository>();
        services.AddScoped<IPasswordResetTokenRepository, PasswordResetTokenRepository>();
        services.AddScoped<IUnitOfWork, EfUnitOfWork>();
        return services;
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

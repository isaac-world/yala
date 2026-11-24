using Microsoft.Extensions.DependencyInjection;

using Yala.Application.Auth;
using Yala.Application.Tracks;

namespace Yala.Application.DependencyInjection;

public static class ApplicationServiceCollectionExtensions
{
    public static IServiceCollection AddYalaApplication(this IServiceCollection services)
    {
        services.AddScoped<SessionTokenService>();
        services.AddScoped<IAuthService, AuthService>();
        services.AddScoped<IEmailSender, EmailSender>();
        services.AddScoped<IEntryCounter, ZeroEntryCounter>();
        services.AddScoped<ITrackService, TrackService>();
        services.AddScoped<ILogTypeService, LogTypeService>();
        return services;
    }
}

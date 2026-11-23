using Microsoft.Extensions.DependencyInjection;

using Yala.Application.Auth;

namespace Yala.Application.DependencyInjection;

public static class ApplicationServiceCollectionExtensions
{
    public static IServiceCollection AddYalaApplication(this IServiceCollection services)
    {
        services.AddScoped<SessionTokenService>();
        services.AddScoped<IAuthService, AuthService>();
        services.AddScoped<IEmailSender, EmailSender>();
        return services;
    }
}

using Microsoft.Extensions.DependencyInjection;

using Yala.Application.Auth;
using Yala.Application.Data;
using Yala.Application.Entries;
using Yala.Application.Statistics;
using Yala.Application.Tracks;

namespace Yala.Application.DependencyInjection;

public static class ApplicationServiceCollectionExtensions
{
    public static IServiceCollection AddYalaApplication(this IServiceCollection services)
    {
        services.AddScoped<SessionTokenService>();
        services.AddScoped<IAuthService, AuthService>();
        services.AddScoped<IEmailSender, EmailSender>();
        services.AddScoped<ITrackService, TrackService>();
        services.AddScoped<ILogTypeService, LogTypeService>();
        services.AddScoped<IEntryService, EntryService>();
        services.AddScoped<IStatsService, StatsService>();
        services.AddScoped<IExportService, ExportService>();
        return services;
    }
}

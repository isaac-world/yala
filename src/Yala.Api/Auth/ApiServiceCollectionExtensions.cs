using System.Text;
using System.Threading.RateLimiting;

using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.HttpOverrides;
using Microsoft.IdentityModel.Tokens;

using Yala.Api.Data;
using Yala.Api.Entries;
using Yala.Api.Statistics;
using Yala.Api.Tracks;
using Yala.Application.Data;
using Yala.Infrastructure.Auth;

namespace Yala.Api.Auth;

public sealed class AuthRateLimitOptions
{
    public int PermitLimit { get; init; } = 10;

    public TimeSpan Window { get; init; } = TimeSpan.FromMinutes(1);
}

public static class ApiServiceCollectionExtensions
{
    public static IServiceCollection AddYalaApi(this IServiceCollection services)
    {
        services.AddSingleton(new AuthRateLimitOptions());
        services.Configure<ForwardedHeadersOptions>(options =>
        {
            options.ForwardedHeaders = ForwardedHeaders.XForwardedFor
                | ForwardedHeaders.XForwardedProto
                | ForwardedHeaders.XForwardedHost;
            options.KnownIPNetworks.Clear();
            options.KnownProxies.Clear();
            options.ForwardLimit = 1;
        });

        services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
            .AddJwtBearer();
        services.AddOptions<JwtBearerOptions>(JwtBearerDefaults.AuthenticationScheme)
            .Configure<JwtOptions>(ApplyJwt);
        services.AddAuthorizationBuilder()
            .SetFallbackPolicy(new AuthorizationPolicyBuilder()
                .RequireAuthenticatedUser()
                .Build());

        services.AddRateLimiter(options =>
        {
            options.RejectionStatusCode = StatusCodes.Status429TooManyRequests;
            options.OnRejected = async (context, cancellationToken) =>
            {
                context.HttpContext.Response.StatusCode = StatusCodes.Status429TooManyRequests;
                await context.HttpContext.Response.WriteAsJsonAsync(
                    new ApiErrorResponse("rate_limited", "Too many attempts. Try again later."),
                    cancellationToken);
            };
            options.AddPolicy("auth", httpContext =>
            {
                AuthRateLimitOptions settings = httpContext.RequestServices.GetRequiredService<AuthRateLimitOptions>();
                string key = httpContext.Connection.RemoteIpAddress?.ToString() ?? "unknown";
                return RateLimitPartition.GetFixedWindowLimiter(
                    key,
                    _ => new FixedWindowRateLimiterOptions
                    {
                        PermitLimit = settings.PermitLimit,
                        Window = settings.Window,
                        QueueLimit = 0,
                    });
            });
        });

        services.AddValidators();
        services.AddOpenApi();
        return services;
    }

    private static void ApplyJwt(JwtBearerOptions options, JwtOptions jwt)
    {
        options.MapInboundClaims = false;
        options.TokenValidationParameters = new TokenValidationParameters
        {
            ValidateIssuer = false,
            ValidateAudience = false,
            ValidateLifetime = true,
            ValidateIssuerSigningKey = true,
            IssuerSigningKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(jwt.SigningKey)),
            ClockSkew = TimeSpan.FromSeconds(30),
            NameClaimType = "sub",
            ValidAlgorithms = ["HS256"],
        };
    }

    private static void AddValidators(this IServiceCollection services)
    {
        services.AddScoped<FluentValidation.IValidator<RegisterRequest>, RegisterRequestValidator>();
        services.AddScoped<FluentValidation.IValidator<LoginRequest>, LoginRequestValidator>();
        services.AddScoped<FluentValidation.IValidator<RefreshRequest>, RefreshRequestValidator>();
        services.AddScoped<FluentValidation.IValidator<LogoutRequest>, LogoutRequestValidator>();
        services.AddScoped<FluentValidation.IValidator<ChangePasswordRequest>, ChangePasswordRequestValidator>();
        services.AddScoped<FluentValidation.IValidator<ForgotPasswordRequest>, ForgotPasswordRequestValidator>();
        services.AddScoped<FluentValidation.IValidator<ResetPasswordRequest>, ResetPasswordRequestValidator>();
        services.AddScoped<FluentValidation.IValidator<CreateTrackRequest>, CreateTrackRequestValidator>();
        services.AddScoped<FluentValidation.IValidator<UpdateTrackRequest>, UpdateTrackRequestValidator>();
        services.AddScoped<FluentValidation.IValidator<ReorderTracksRequest>, ReorderTracksRequestValidator>();
        services.AddScoped<FluentValidation.IValidator<CreateLogTypeRequest>, CreateLogTypeRequestValidator>();
        services.AddScoped<FluentValidation.IValidator<UpdateLogTypeRequest>, UpdateLogTypeRequestValidator>();
        services.AddScoped<FluentValidation.IValidator<ReorderLogTypesRequest>, ReorderLogTypesRequestValidator>();
        services.AddScoped<FluentValidation.IValidator<CreateEntryRequest>, CreateEntryRequestValidator>();
        services.AddScoped<FluentValidation.IValidator<CreateEntryRangeRequest>, CreateEntryRangeRequestValidator>();
        services.AddScoped<FluentValidation.IValidator<UpdateEntryRequest>, UpdateEntryRequestValidator>();
        services.AddScoped<FluentValidation.IValidator<ListEntriesRequest>, ListEntriesRequestValidator>();
        services.AddScoped<FluentValidation.IValidator<GetStatsRequest>, GetStatsRequestValidator>();
        services.AddScoped<FluentValidation.IValidator<ExportDocument>, ImportDocumentValidator>();
    }
}

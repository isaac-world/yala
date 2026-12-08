using Yala.Application.Auth;
using Yala.Application.Data;
using Yala.Application.Entries;
using Yala.Application.Statistics;
using Yala.Application.Tracks;
using Yala.Domain.Common;

namespace Yala.Application.Tests.Support;

public sealed class AuthSession
{
    public required string Email { get; init; }

    public required string AccessToken { get; set; }

    public required string RefreshToken { get; set; }

    public string? PreviousRefreshToken { get; set; }
}

public sealed class RecordingEmailSender : IEmailSender
{
    private readonly AuthWorld _world;

    public RecordingEmailSender(AuthWorld world)
    {
        _world = world;
    }

    public Result EnsureCanSend()
    {
        if (_world.EmailAvailable)
        {
            return Result.Success();
        }

        return Result.Failure(AuthErrors.EmailNotConfigured);
    }

    public Task<Result> SendAsync(EmailMessage message, CancellationToken cancellationToken)
    {
        if (!_world.EmailAvailable)
        {
            return Task.FromResult(Result.Failure(AuthErrors.EmailNotConfigured));
        }

        _world.Emails.Add(message);
        return Task.FromResult(Result.Success());
    }
}

public sealed class AuthWorld
{
    public const string PublicUrl = "https://yala.example";

    private AuthService? _auth;

    private TrackService? _tracks;

    private LogTypeService? _logTypes;

    private EntryService? _entries;

    private StatsService? _stats;

    private ExportService? _exports;

    public AuthWorld()
    {
        Store = new InMemoryAuthStore();
        Time = new FixedTimeProvider(new DateTimeOffset(2026, 11, 23, 12, 0, 0, TimeSpan.Zero));
        Email = new RecordingEmailSender(this);
    }

    public InMemoryAuthStore Store { get; }

    public FixedTimeProvider Time { get; }

    public RecordingEmailSender Email { get; }

    public bool AllowRegistration { get; set; } = true;

    public bool EmailAvailable { get; set; } = true;

    public List<EmailMessage> Emails { get; } = [];

    public List<AuthSession> Sessions { get; } = [];

    public List<Error> SignInErrors { get; } = [];

    public List<Result> ResetResults { get; } = [];

    public Result<AuthTokens>? LastRegistration { get; set; }

    public Result? LastReset { get; set; }

    public Result? LastTrackResult { get; set; }

    public Result<LogTypeDetails>? LastLogTypeResult { get; set; }

    public Result<EntryDetails>? LastEntryResult { get; set; }

    public Result<CreatedEntryRange>? LastRangeResult { get; set; }

    public Result? LastCommand { get; set; }

    public Result<IReadOnlyList<EntryDetails>>? LastEntryList { get; set; }

    public Result<TrackStats>? LastStats { get; set; }

    public ExportDocument? LastExport { get; set; }

    public Result? LastImport { get; set; }

    public AuthService Auth
    {
        get
        {
            return _auth ??= new AuthService(
                Store,
                Store,
                Store,
                new FakePasswordHasher(),
                Email,
                Store,
                new RegistrationOptions(AllowRegistration, PublicUrl),
                Time,
                new SessionTokenService(Store, Store, new StaticAccessTokenIssuer(), Time));
        }
    }

    public TrackService Tracks
    {
        get
        {
            return _tracks ??= new TrackService(Store, Store, Store, Store);
        }
    }

    public LogTypeService LogTypes
    {
        get
        {
            return _logTypes ??= new LogTypeService(Store, Store, Store, Store);
        }
    }

    public EntryService Entries
    {
        get
        {
            return _entries ??= new EntryService(Store, Store, Store, Store, Time);
        }
    }

    public StatsService Stats
    {
        get
        {
            return _stats ??= new StatsService(Store, Store, Store);
        }
    }

    public ExportService Exports
    {
        get
        {
            return _exports ??= new ExportService(Store, Store, Store, Store, Time);
        }
    }

    public void RememberSession(string email, AuthTokens tokens)
    {
        Sessions.Add(new AuthSession
        {
            Email = email,
            AccessToken = tokens.AccessToken,
            RefreshToken = tokens.RefreshToken,
        });
    }

    private sealed class StaticAccessTokenIssuer : IAccessTokenIssuer
    {
        public string Issue(Guid userId, string email, DateTimeOffset expiresAtUtc)
        {
            return "access-" + userId.ToString("N");
        }
    }
}

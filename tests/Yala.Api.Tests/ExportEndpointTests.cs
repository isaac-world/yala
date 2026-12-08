using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text;
using System.Text.Json;
using System.Text.Json.Nodes;

using Microsoft.AspNetCore.Http.Metadata;
using Microsoft.AspNetCore.Routing;
using Microsoft.Extensions.DependencyInjection;

using Yala.Api.Tests.Support;
using Yala.Application.Data;

namespace Yala.Api.Tests;

public sealed class ExportEndpointTests
{
    private static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web);

    private static readonly HashSet<string> AllowedNames = new(StringComparer.Ordinal)
    {
        "version",
        "exportedAt",
        "tracks",
        "entries",
        "name",
        "isDefault",
        "logTypes",
        "color",
        "iconKind",
        "iconValue",
        "trackStreaks",
        "track",
        "logType",
        "date",
        "note",
        "range",
    };

    [Fact]
    public async Task Export_RoundTripIntoAnotherAccount_PreservesOrderIconsAndTrackStreaks()
    {
        await using AuthTest api = new();
        string ada = await SignInAsync(api, "ada@example.com");
        Guid myTrack = await DefaultTrackIdAsync(api);
        Guid health = await CreateTrackAsync(api, "Health");
        Guid run = await CreateLogTypeAsync(api, myTrack, "Run", "sage", "emoji", "🏃", null);
        Guid filter = await CreateLogTypeAsync(api, myTrack, "Filter", "slate", "none", null, false);
        Guid swim = await CreateLogTypeAsync(api, health, "Swim", "lake", "text", "Sw", true);
        await CreateEntryAsync(api, run, "2026-11-02", "  easy pace  ");
        await Task.Delay(30);
        await CreateEntryAsync(api, run, "2026-11-02", "evening");
        await CreateEntryAsync(api, filter, "2026-01-15", "   ");
        await CreateEntryAsync(api, swim, "2026-11-04", "laps");
        using HttpResponseMessage reorder = await PutAsync(
            api,
            "/api/v1/tracks/order",
            new { trackIds = new[] { health, myTrack } });
        reorder.StatusCode.Should().Be(HttpStatusCode.OK);

        using HttpResponseMessage exported = await api.Client.GetAsync("/api/v1/export");

        exported.StatusCode.Should().Be(HttpStatusCode.OK);
        exported.Content.Headers.ContentType!.MediaType.Should().Be("application/json");
        ContentDispositionHeaderValue disposition = exported.Content.Headers.ContentDisposition!;
        disposition.DispositionType.Should().Be("attachment");
        string json = await exported.Content.ReadAsStringAsync();
        using JsonDocument parsed = JsonDocument.Parse(json);
        JsonElement body = parsed.RootElement.Clone();
        body.GetProperty("version").GetInt32().Should().Be(1);
        DateTimeOffset exportedAt = body.GetProperty("exportedAt").GetDateTimeOffset();
        string fileName = ExportDocuments.FileName(exportedAt);
        disposition.FileNameStar.Should().Be(fileName);
        json.Should().NotContain("ada@example.com");
        json.Should().NotContain("password");
        json.Should().NotContain(myTrack.ToString());
        json.Should().NotContain(run.ToString());
        AssertAllowedNames(body);

        JsonElement tracks = body.GetProperty("tracks");
        tracks.GetArrayLength().Should().Be(2);
        tracks[0].GetProperty("name").GetString().Should().Be("Health");
        tracks[0].GetProperty("isDefault").GetBoolean().Should().BeFalse();
        tracks[0].GetProperty("logTypes")[0].GetProperty("name").GetString().Should().Be("Swim");
        tracks[0].GetProperty("logTypes")[0].GetProperty("color").GetString().Should().Be("lake");
        tracks[0].GetProperty("logTypes")[0].GetProperty("iconKind").GetString().Should().Be("text");
        tracks[0].GetProperty("logTypes")[0].GetProperty("iconValue").GetString().Should().Be("Sw");
        tracks[0].GetProperty("logTypes")[0].GetProperty("trackStreaks").GetBoolean().Should().BeTrue();
        tracks[1].GetProperty("name").GetString().Should().Be("My Track");
        tracks[1].GetProperty("isDefault").GetBoolean().Should().BeTrue();
        tracks[1].GetProperty("logTypes")[0].GetProperty("name").GetString().Should().Be("Run");
        tracks[1].GetProperty("logTypes")[0].GetProperty("iconKind").GetString().Should().Be("emoji");
        tracks[1].GetProperty("logTypes")[0].GetProperty("iconValue").GetString().Should().Be("🏃");
        tracks[1].GetProperty("logTypes")[1].GetProperty("name").GetString().Should().Be("Filter");
        tracks[1].GetProperty("logTypes")[1].GetProperty("color").GetString().Should().Be("slate");
        tracks[1].GetProperty("logTypes")[1].GetProperty("iconKind").GetString().Should().Be("none");
        tracks[1].GetProperty("logTypes")[1].GetProperty("iconValue").ValueKind.Should().Be(JsonValueKind.Null);
        tracks[1].GetProperty("logTypes")[1].GetProperty("trackStreaks").GetBoolean().Should().BeFalse();

        JsonElement entries = body.GetProperty("entries");
        entries.GetArrayLength().Should().Be(4);
        EntryAt(entries, 0, 0, 0, "2026-11-04", "laps");
        EntryAt(entries, 1, 1, 1, "2026-01-15", null);
        EntryAt(entries, 2, 1, 0, "2026-11-02", "easy pace");
        EntryAt(entries, 3, 1, 0, "2026-11-02", "evening");

        await SignInAsync(api, "bea@example.com");
        using HttpResponseMessage imported = await PostJsonAsync(api, json);
        imported.StatusCode.Should().Be(HttpStatusCode.NoContent);
        (await imported.Content.ReadAsStringAsync()).Should().BeEmpty();

        JsonElement beaTracks = await ReadAsync(api, "/api/v1/tracks");
        beaTracks.GetArrayLength().Should().Be(2);
        beaTracks[0].GetProperty("name").GetString().Should().Be("Health");
        beaTracks[0].GetProperty("isDefault").GetBoolean().Should().BeFalse();
        beaTracks[1].GetProperty("name").GetString().Should().Be("My Track");
        beaTracks[1].GetProperty("isDefault").GetBoolean().Should().BeTrue();
        Guid beaHealth = beaTracks[0].GetProperty("id").GetGuid();
        Guid beaTrack = beaTracks[1].GetProperty("id").GetGuid();
        beaHealth.Should().NotBe(health);
        beaTrack.Should().NotBe(myTrack);
        JsonElement beaSwim = (await ReadAsync(api, $"/api/v1/tracks/{beaHealth}/log-types"))[0];
        beaSwim.GetProperty("name").GetString().Should().Be("Swim");
        beaSwim.GetProperty("iconKind").GetString().Should().Be("text");
        beaSwim.GetProperty("trackStreaks").GetBoolean().Should().BeTrue();
        JsonElement beaTypes = await ReadAsync(api, $"/api/v1/tracks/{beaTrack}/log-types");
        beaTypes[0].GetProperty("color").GetString().Should().Be("sage");
        beaTypes[0].GetProperty("iconValue").GetString().Should().Be("🏃");
        beaTypes[1].GetProperty("name").GetString().Should().Be("Filter");
        beaTypes[1].GetProperty("trackStreaks").GetBoolean().Should().BeFalse();
        JsonElement beaEntries = await ReadAsync(
            api,
            $"/api/v1/entries?trackId={beaTrack}&from=2026-01-01&to=2026-12-31");
        beaEntries.GetArrayLength().Should().Be(3);
        beaEntries[0].GetProperty("date").GetString().Should().Be("2026-01-15");
        beaEntries[0].GetProperty("note").ValueKind.Should().Be(JsonValueKind.Null);
        beaEntries[0].GetProperty("logTypeId").GetGuid().Should().Be(beaTypes[1].GetProperty("id").GetGuid());
        beaEntries[1].GetProperty("note").GetString().Should().Be("easy pace");
        beaEntries[1].GetProperty("logTypeId").GetGuid().Should().Be(beaTypes[0].GetProperty("id").GetGuid());
        beaEntries[2].GetProperty("note").GetString().Should().Be("evening");

        AuthTest.UseBearer(api.Client, ada);
        (await api.Client.GetAsync($"/api/v1/tracks/{myTrack}")).StatusCode.Should().Be(HttpStatusCode.OK);
        JsonElement adaTypes = await ReadAsync(api, $"/api/v1/tracks/{myTrack}/log-types");
        adaTypes[1].GetProperty("id").GetGuid().Should().Be(filter);
        adaTypes[1].GetProperty("trackStreaks").GetBoolean().Should().BeFalse();
    }

    [Fact]
    public async Task Import_ReplacesExistingData()
    {
        await using AuthTest api = new();
        await SignInAsync(api, "ada@example.com");
        Guid myTrack = await DefaultTrackIdAsync(api);
        Guid run = await CreateLogTypeAsync(api, myTrack, "Run", "sage", "none", null, null);
        await CreateEntryAsync(api, run, "2026-11-02", "keep");
        string json = await ExportJsonAsync(api);
        Guid health = await CreateTrackAsync(api, "Health");
        Guid swim = await CreateLogTypeAsync(api, health, "Swim", "lake", "none", null, null);
        await CreateEntryAsync(api, swim, "2026-11-04", "gone");

        using HttpResponseMessage imported = await PostJsonAsync(api, json);

        imported.StatusCode.Should().Be(HttpStatusCode.NoContent);
        JsonElement tracks = await ReadAsync(api, "/api/v1/tracks");
        tracks.GetArrayLength().Should().Be(1);
        tracks[0].GetProperty("name").GetString().Should().Be("My Track");
        tracks[0].GetProperty("id").GetGuid().Should().NotBe(myTrack);
        Guid restored = tracks[0].GetProperty("id").GetGuid();
        JsonElement types = await ReadAsync(api, $"/api/v1/tracks/{restored}/log-types");
        types.GetArrayLength().Should().Be(1);
        types[0].GetProperty("name").GetString().Should().Be("Run");
        JsonElement entries = await ReadAsync(api, $"/api/v1/entries?trackId={restored}&from=2026-11-01&to=2026-11-30");
        entries.GetArrayLength().Should().Be(1);
        entries[0].GetProperty("note").GetString().Should().Be("keep");
        (await api.Client.GetAsync($"/api/v1/tracks/{health}")).StatusCode.Should().Be(HttpStatusCode.NotFound);
        types[0].GetProperty("id").GetGuid().Should().NotBe(swim);
    }

    [Fact]
    public async Task Import_NormalizedDocument_TrimsNamesNotesAndPaletteKeys()
    {
        await using AuthTest api = new();
        await SignInAsync(api, "ada@example.com");
        JsonObject document = ValidDocument();
        document["tracks"]![0]!["name"] = "  Health  ";
        document["tracks"]![0]!["logTypes"]![0]!["name"] = " Run ";
        document["tracks"]![0]!["logTypes"]![0]!["color"] = "Sage";
        document["tracks"]![0]!["logTypes"]![0]!["trackStreaks"] = false;
        document["entries"]![0]!["note"] = "  easy pace  ";

        using HttpResponseMessage imported = await PostJsonAsync(api, document.ToJsonString());

        imported.StatusCode.Should().Be(HttpStatusCode.NoContent);
        JsonElement tracks = await ReadAsync(api, "/api/v1/tracks");
        tracks.GetArrayLength().Should().Be(1);
        tracks[0].GetProperty("name").GetString().Should().Be("Health");
        Guid trackId = tracks[0].GetProperty("id").GetGuid();
        JsonElement logType = (await ReadAsync(api, $"/api/v1/tracks/{trackId}/log-types"))[0];
        logType.GetProperty("name").GetString().Should().Be("Run");
        logType.GetProperty("color").GetString().Should().Be("sage");
        logType.GetProperty("trackStreaks").GetBoolean().Should().BeFalse();
        JsonElement entries = await ReadAsync(api, $"/api/v1/entries?trackId={trackId}&from=2026-11-01&to=2026-11-30");
        entries[0].GetProperty("note").GetString().Should().Be("easy pace");
    }

    [Theory]
    [InlineData("no-default", "default_track_required")]
    [InlineData("two-defaults", "default_track_required")]
    [InlineData("bad-color", "invalid_log_type_color")]
    [InlineData("long-note", "note_too_long")]
    [InlineData("unknown-version", "unknown_version")]
    [InlineData("unknown-reference", "unknown_reference")]
    public async Task Import_InvalidDocument_LeavesDataUnchanged(string problem, string code)
    {
        await using AuthTest api = new();
        await SignInAsync(api, "ada@example.com");
        Guid trackId = await DefaultTrackIdAsync(api);
        Guid run = await CreateLogTypeAsync(api, trackId, "Run", "sage", "none", null, null);
        await CreateEntryAsync(api, run, "2026-11-02", "keep");
        JsonObject document = ValidDocument();
        ApplyProblem(document, problem);

        using HttpResponseMessage response = await PostJsonAsync(api, document.ToJsonString());

        response.StatusCode.Should().Be(HttpStatusCode.UnprocessableEntity);
        JsonElement error = await AuthTest.ReadAsync(response);
        error.GetProperty("error").GetString().Should().Be(code);
        error.GetProperty("message").GetString().Should().NotBeNullOrWhiteSpace();
        JsonElement tracks = await ReadAsync(api, "/api/v1/tracks");
        tracks.GetArrayLength().Should().Be(1);
        tracks[0].GetProperty("id").GetGuid().Should().Be(trackId);
        tracks[0].GetProperty("name").GetString().Should().Be("My Track");
        JsonElement types = await ReadAsync(api, $"/api/v1/tracks/{trackId}/log-types");
        types.GetArrayLength().Should().Be(1);
        types[0].GetProperty("id").GetGuid().Should().Be(run);
        JsonElement entries = await ReadAsync(api, $"/api/v1/entries?trackId={trackId}&from=2026-11-01&to=2026-11-30");
        entries.GetArrayLength().Should().Be(1);
        entries[0].GetProperty("note").GetString().Should().Be("keep");
        entries[0].GetProperty("logTypeId").GetGuid().Should().Be(run);
    }

    [Fact]
    public async Task Import_OtherUser_DoesNotChangeTheirData()
    {
        await using AuthTest api = new();
        string ada = await SignInAsync(api, "ada@example.com");
        Guid adaTrack = await DefaultTrackIdAsync(api);
        Guid adaRun = await CreateLogTypeAsync(api, adaTrack, "Run", "sage", "none", null, null);
        await CreateEntryAsync(api, adaRun, "2026-11-02", "ada");
        string bea = await SignInAsync(api, "bea@example.com");
        Guid beaTrack = await DefaultTrackIdAsync(api);
        Guid beaSwim = await CreateLogTypeAsync(api, beaTrack, "Swim", "lake", "none", null, null);
        await CreateEntryAsync(api, beaSwim, "2026-11-03", "bea");

        AuthTest.UseBearer(api.Client, ada);
        using HttpResponseMessage imported = await PostJsonAsync(api, ValidDocument().ToJsonString());

        imported.StatusCode.Should().Be(HttpStatusCode.NoContent);
        JsonElement adaTracks = await ReadAsync(api, "/api/v1/tracks");
        adaTracks.GetArrayLength().Should().Be(1);
        adaTracks[0].GetProperty("name").GetString().Should().Be("Health");
        adaTracks[0].GetProperty("id").GetGuid().Should().NotBe(adaTrack);
        (await api.Client.GetAsync($"/api/v1/tracks/{adaTrack}")).StatusCode.Should().Be(HttpStatusCode.NotFound);

        AuthTest.UseBearer(api.Client, bea);
        JsonElement beaTracks = await ReadAsync(api, "/api/v1/tracks");
        beaTracks.GetArrayLength().Should().Be(1);
        beaTracks[0].GetProperty("id").GetGuid().Should().Be(beaTrack);
        beaTracks[0].GetProperty("name").GetString().Should().Be("My Track");
        JsonElement types = await ReadAsync(api, $"/api/v1/tracks/{beaTrack}/log-types");
        types[0].GetProperty("id").GetGuid().Should().Be(beaSwim);
        types[0].GetProperty("name").GetString().Should().Be("Swim");
        JsonElement entries = await ReadAsync(api, $"/api/v1/entries?trackId={beaTrack}&from=2026-11-01&to=2026-11-30");
        entries[0].GetProperty("note").GetString().Should().Be("bea");
    }

    [Fact]
    public async Task ExportAndImport_Anonymous_Return401()
    {
        await using AuthTest api = new();

        (await api.Client.GetAsync("/api/v1/export")).StatusCode.Should().Be(HttpStatusCode.Unauthorized);
        using HttpResponseMessage imported = await PostJsonAsync(api, ValidDocument().ToJsonString());
        imported.StatusCode.Should().Be(HttpStatusCode.Unauthorized);
    }

    [Fact]
    public async Task Import_BodyLargerThanLimit_Returns413()
    {
        await using AuthTest api = new();
        await SignInAsync(api, "ada@example.com");
        using HttpRequestMessage request = new(HttpMethod.Post, "/api/v1/import")
        {
            Content = new ReportedLengthContent(ExportLimits.MaxImportBytes + 1),
        };

        using HttpResponseMessage response = await api.Client.SendAsync(request);

        response.StatusCode.Should().Be(HttpStatusCode.RequestEntityTooLarge);
        (await AuthTest.ReadAsync(response)).GetProperty("error").GetString().Should().Be("import_too_large");
    }

    [Fact]
    public async Task Export_RangeRoundTrip_KeepsTheGroupWithoutDatabaseIds()
    {
        await using AuthTest api = new();
        string ada = await SignInAsync(api, "ada@example.com");
        Guid trackId = await DefaultTrackIdAsync(api);
        Guid run = await CreateLogTypeAsync(api, trackId, "Run", "sage", "none", null, true);
        using HttpResponseMessage created = await AuthTest.PostAsync(
            api.Client,
            "/api/v1/entries/range",
            new { logTypeId = run, date = "2026-01-01", endDate = "2026-01-03", note = "trip" });
        created.StatusCode.Should().Be(HttpStatusCode.Created);
        Guid rangeId = (await AuthTest.ReadAsync(created)).GetProperty("rangeId").GetGuid();
        await CreateEntryAsync(api, run, "2026-01-10", "solo");

        string json = await ExportJsonAsync(api);

        json.Should().NotContain(rangeId.ToString());
        json.Should().NotContain(run.ToString());
        using JsonDocument parsed = JsonDocument.Parse(json);
        parsed.RootElement.GetProperty("version").GetInt32().Should().Be(1);
        JsonElement entries = parsed.RootElement.GetProperty("entries");
        entries.GetArrayLength().Should().Be(4);
        entries[0].GetProperty("date").GetString().Should().Be("2026-01-01");
        entries[0].GetProperty("range").GetInt32().Should().Be(0);
        entries[1].GetProperty("range").GetInt32().Should().Be(0);
        entries[2].GetProperty("range").GetInt32().Should().Be(0);
        entries[2].GetProperty("date").GetString().Should().Be("2026-01-03");
        entries[3].TryGetProperty("range", out _).Should().BeFalse();
        AssertAllowedNames(parsed.RootElement);

        await SignInAsync(api, "bea@example.com");
        using HttpResponseMessage imported = await PostJsonAsync(api, json);
        imported.StatusCode.Should().Be(HttpStatusCode.NoContent);
        JsonElement bea = await ReadAsync(api, "/api/v1/entries?from=2026-01-01&to=2026-01-31");
        bea.GetArrayLength().Should().Be(4);
        Guid beaRange = bea[0].GetProperty("rangeId").GetGuid();
        beaRange.Should().NotBe(rangeId);
        bea[1].GetProperty("rangeId").GetGuid().Should().Be(beaRange);
        bea[2].GetProperty("rangeId").GetGuid().Should().Be(beaRange);
        bea[3].GetProperty("date").GetString().Should().Be("2026-01-10");
        bea[3].GetProperty("rangeId").ValueKind.Should().Be(JsonValueKind.Null);

        AuthTest.UseBearer(api.Client, ada);
        JsonElement adaEntries = await ReadAsync(api, "/api/v1/entries?from=2026-01-01&to=2026-01-31");
        adaEntries[0].GetProperty("rangeId").GetGuid().Should().Be(rangeId);
    }

    [Fact]
    public async Task Import_WithoutRange_StoresNoRangeId()
    {
        await using AuthTest api = new();
        await SignInAsync(api, "ada@example.com");
        JsonObject document = ValidDocument();
        JsonArray entries = document["entries"]!.AsArray();
        entries.Add(new JsonObject
        {
            ["track"] = 0,
            ["logType"] = 0,
            ["date"] = "2026-01-02",
            ["note"] = "next",
            ["legacy"] = true,
        });

        using HttpResponseMessage imported = await PostJsonAsync(api, document.ToJsonString());

        imported.StatusCode.Should().Be(HttpStatusCode.NoContent);
        JsonElement stored = await ReadAsync(api, "/api/v1/entries?from=2026-01-01&to=2026-12-31");
        stored.GetArrayLength().Should().Be(2);
        stored[0].GetProperty("date").GetString().Should().Be("2026-01-02");
        stored[0].GetProperty("note").GetString().Should().Be("next");
        stored[0].GetProperty("rangeId").ValueKind.Should().Be(JsonValueKind.Null);
        stored[1].GetProperty("date").GetString().Should().Be("2026-11-02");
        stored[1].GetProperty("note").GetString().Should().Be("keep");
        stored[1].GetProperty("rangeId").ValueKind.Should().Be(JsonValueKind.Null);
    }

    [Fact]
    public async Task OpenApi_ListsExportAndImport()
    {
        await using AuthTest api = new();
        await SignInAsync(api, "ada@example.com");

        using HttpResponseMessage response = await api.Client.GetAsync("/openapi/v1.json");

        response.StatusCode.Should().Be(HttpStatusCode.OK);
        string document = await response.Content.ReadAsStringAsync();
        document.Should().Contain("/api/v1/export");
        document.Should().Contain("/api/v1/import");
        document.Should().Contain("exportedAt");
        document.Should().Contain("trackStreaks");
        document.Should().Contain("iconKind");
        document.Should().Contain("64 MiB");
        EndpointDataSource endpoints = api.Factory.Services.GetRequiredService<EndpointDataSource>();
        RouteEndpoint import = endpoints.Endpoints.OfType<RouteEndpoint>().Single(endpoint =>
            endpoint.RoutePattern.RawText == "/api/v1/import");
        import.Metadata.GetMetadata<IRequestSizeLimitMetadata>()!.MaxRequestBodySize
            .Should().Be(ExportLimits.MaxImportBytes);
    }

    private static void ApplyProblem(JsonObject document, string problem)
    {
        switch (problem)
        {
            case "no-default":
                document["tracks"]![0]!["isDefault"] = false;
                break;
            case "two-defaults":
                JsonObject second = (JsonObject)document["tracks"]![0]!.DeepClone();
                second["name"] = "Other";
                document["tracks"]!.AsArray().Add(second);
                break;
            case "bad-color":
                document["tracks"]![0]!["logTypes"]![0]!["color"] = "#4A8560";
                break;
            case "long-note":
                document["entries"]![0]!["note"] = new string('a', 281);
                break;
            case "unknown-version":
                document["version"] = 2;
                break;
            case "unknown-reference":
                document["entries"]![0]!["logType"] = 4;
                break;
            default:
                throw new ArgumentOutOfRangeException(nameof(problem), problem, "Unknown export problem.");
        }
    }

    private static JsonObject ValidDocument()
    {
        return new JsonObject
        {
            ["version"] = 1,
            ["exportedAt"] = "2026-11-24T00:00:00Z",
            ["tracks"] = new JsonArray
            {
                new JsonObject
                {
                    ["name"] = "Health",
                    ["isDefault"] = true,
                    ["logTypes"] = new JsonArray
                    {
                        new JsonObject
                        {
                            ["name"] = "Run",
                            ["color"] = "sage",
                            ["iconKind"] = "none",
                            ["iconValue"] = null,
                            ["trackStreaks"] = true,
                        },
                    },
                },
            },
            ["entries"] = new JsonArray
            {
                new JsonObject
                {
                    ["track"] = 0,
                    ["logType"] = 0,
                    ["date"] = "2026-11-02",
                    ["note"] = "keep",
                },
            },
        };
    }

    private static void EntryAt(JsonElement entries, int index, int track, int logType, string date, string? note)
    {
        JsonElement entry = entries[index];
        entry.GetProperty("track").GetInt32().Should().Be(track);
        entry.GetProperty("logType").GetInt32().Should().Be(logType);
        entry.GetProperty("date").GetString().Should().Be(date);
        if (note is null)
        {
            entry.GetProperty("note").ValueKind.Should().Be(JsonValueKind.Null);
            return;
        }

        entry.GetProperty("note").GetString().Should().Be(note);
    }

    private static void AssertAllowedNames(JsonElement element)
    {
        if (element.ValueKind == JsonValueKind.Object)
        {
            foreach (JsonProperty property in element.EnumerateObject())
            {
                AllowedNames.Should().Contain(property.Name);
                AssertAllowedNames(property.Value);
            }
        }
        else if (element.ValueKind == JsonValueKind.Array)
        {
            foreach (JsonElement item in element.EnumerateArray())
            {
                AssertAllowedNames(item);
            }
        }
    }

    private static async Task<string> SignInAsync(AuthTest api, string email)
    {
        using HttpResponseMessage response = await AuthTest.PostAsync(
            api.Client,
            "/api/v1/auth/register",
            new { email, password = "correct-horse" });
        response.StatusCode.Should().Be(HttpStatusCode.Created);
        string access = (await AuthTest.ReadAsync(response)).GetProperty("accessToken").GetString()!;
        AuthTest.UseBearer(api.Client, access);
        return access;
    }

    private static async Task<Guid> DefaultTrackIdAsync(AuthTest api)
    {
        JsonElement list = await ReadAsync(api, "/api/v1/tracks");
        return list.EnumerateArray().Single(track => track.GetProperty("isDefault").GetBoolean()).GetProperty("id").GetGuid();
    }

    private static async Task<Guid> CreateTrackAsync(AuthTest api, string name)
    {
        using HttpResponseMessage response = await AuthTest.PostAsync(api.Client, "/api/v1/tracks", new { name });
        response.StatusCode.Should().Be(HttpStatusCode.Created);
        return (await AuthTest.ReadAsync(response)).GetProperty("id").GetGuid();
    }

    private static async Task<Guid> CreateLogTypeAsync(
        AuthTest api,
        Guid trackId,
        string name,
        string color,
        string iconKind,
        string? iconValue,
        bool? trackStreaks)
    {
        using HttpResponseMessage response = await AuthTest.PostAsync(
            api.Client,
            $"/api/v1/tracks/{trackId}/log-types",
            new { name, color, iconKind, iconValue, trackStreaks });
        response.StatusCode.Should().Be(HttpStatusCode.Created);
        Guid id = (await AuthTest.ReadAsync(response)).GetProperty("id").GetGuid();
        if (trackStreaks == false)
        {
            using HttpResponseMessage patched = await api.Client.PatchAsJsonAsync(
                $"/api/v1/log-types/{id}",
                new { trackStreaks = false },
                Json);
            patched.StatusCode.Should().Be(HttpStatusCode.OK);
        }

        return id;
    }

    private static async Task CreateEntryAsync(AuthTest api, Guid logTypeId, string date, string? note)
    {
        using HttpResponseMessage response = await AuthTest.PostAsync(
            api.Client,
            "/api/v1/entries",
            new { logTypeId, date, note });
        response.StatusCode.Should().Be(HttpStatusCode.Created);
    }

    private static async Task<string> ExportJsonAsync(AuthTest api)
    {
        using HttpResponseMessage response = await api.Client.GetAsync("/api/v1/export");
        response.StatusCode.Should().Be(HttpStatusCode.OK);
        return await response.Content.ReadAsStringAsync();
    }

    private static Task<HttpResponseMessage> PostJsonAsync(AuthTest api, string json)
    {
        return api.Client.PostAsync("/api/v1/import", new StringContent(json, Encoding.UTF8, "application/json"));
    }

    private static Task<HttpResponseMessage> PutAsync(AuthTest api, string path, object body)
    {
        return api.Client.PutAsJsonAsync(path, body, Json);
    }

    private static async Task<JsonElement> ReadAsync(AuthTest api, string path)
    {
        using HttpResponseMessage response = await api.Client.GetAsync(path);
        response.StatusCode.Should().Be(HttpStatusCode.OK);
        return await AuthTest.ReadAsync(response);
    }

    private sealed class ReportedLengthContent : HttpContent
    {
        private readonly long _length;

        public ReportedLengthContent(long length)
        {
            _length = length;
        }

        protected override bool TryComputeLength(out long length)
        {
            length = _length;
            return true;
        }

        protected override Task SerializeToStreamAsync(Stream stream, TransportContext? context)
        {
            return Task.CompletedTask;
        }
    }
}

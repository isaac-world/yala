using System.Net;
using System.Net.Http.Json;
using System.Text.Json;

using Yala.Api.Tests.Support;

namespace Yala.Api.Tests;

public sealed class StatsEndpointTests
{
    private static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web);

    [Fact]
    public async Task GetStats_Periods_ReturnCountsLastDateAndStreaks()
    {
        await using AuthTest api = new();
        await SignInAsync(api, "ada@example.com");
        Guid trackId = await DefaultTrackIdAsync(api);
        Guid filter = await CreateLogTypeAsync(api, trackId, "Filter", "slate", "text", "F", false);
        Guid run = await CreateLogTypeAsync(api, trackId, "Run", "sage", "emoji", "🏃", null);
        Guid rest = await CreateLogTypeAsync(api, trackId, "Rest", "lilac", "none", null, null);
        await ReorderAsync(api, trackId, filter, run, rest);

        await CreateEntryAsync(api, run, "2025-12-31");
        await CreateEntryAsync(api, run, "2026-10-31");
        await CreateEntryAsync(api, run, "2026-11-22");
        await CreateEntryAsync(api, run, "2026-11-23");
        await CreateEntryAsync(api, run, "2026-11-24");
        await CreateEntryAsync(api, run, "2026-11-24");
        await CreateEntryAsync(api, run, "2026-11-30");
        await CreateEntryAsync(api, filter, "2026-11-22");
        await CreateEntryAsync(api, filter, "2026-11-23");
        await CreateEntryAsync(api, filter, "2026-11-24");

        JsonElement month = await ReadStatsAsync(api, $"/api/v1/stats?trackId={trackId}&today=2026-11-24");
        month.GetProperty("trackId").GetGuid().Should().Be(trackId);
        month.GetProperty("period").GetString().Should().Be("month");
        month.GetProperty("start").GetString().Should().Be("2026-11-01");
        month.GetProperty("end").GetString().Should().Be("2026-11-30");
        Names(month).Should().Equal("Filter", "Run", "Rest");

        JsonElement filterItem = Item(month, "Filter");
        filterItem.GetProperty("id").GetGuid().Should().Be(filter);
        filterItem.GetProperty("color").GetString().Should().Be("slate");
        filterItem.GetProperty("iconKind").GetString().Should().Be("text");
        filterItem.GetProperty("iconValue").GetString().Should().Be("F");
        filterItem.GetProperty("trackStreaks").GetBoolean().Should().BeFalse();
        filterItem.GetProperty("count").GetInt32().Should().Be(3);
        filterItem.GetProperty("lastDate").GetString().Should().Be("2026-11-24");
        filterItem.GetProperty("daysSinceLast").GetInt32().Should().Be(0);
        filterItem.GetProperty("currentStreak").ValueKind.Should().Be(JsonValueKind.Null);
        filterItem.GetProperty("longestStreak").ValueKind.Should().Be(JsonValueKind.Null);

        JsonElement runItem = Item(month, "Run");
        runItem.GetProperty("trackId").GetGuid().Should().Be(trackId);
        runItem.GetProperty("trackName").GetString().Should().Be("My Track");
        runItem.GetProperty("color").GetString().Should().Be("sage");
        runItem.GetProperty("iconKind").GetString().Should().Be("emoji");
        runItem.GetProperty("iconValue").GetString().Should().Be("🏃");
        runItem.GetProperty("trackStreaks").GetBoolean().Should().BeTrue();
        runItem.GetProperty("count").GetInt32().Should().Be(5);
        runItem.GetProperty("lastDate").GetString().Should().Be("2026-11-24");
        runItem.GetProperty("daysSinceLast").GetInt32().Should().Be(0);
        runItem.GetProperty("currentStreak").GetInt32().Should().Be(3);
        runItem.GetProperty("longestStreak").GetInt32().Should().Be(3);

        JsonElement restItem = Item(month, "Rest");
        restItem.GetProperty("iconKind").GetString().Should().Be("none");
        restItem.GetProperty("iconValue").ValueKind.Should().Be(JsonValueKind.Null);
        restItem.GetProperty("count").GetInt32().Should().Be(0);
        restItem.GetProperty("lastDate").ValueKind.Should().Be(JsonValueKind.Null);
        restItem.GetProperty("daysSinceLast").ValueKind.Should().Be(JsonValueKind.Null);
        restItem.GetProperty("currentStreak").GetInt32().Should().Be(0);
        restItem.GetProperty("longestStreak").GetInt32().Should().Be(0);

        JsonElement october = await ReadStatsAsync(
            api,
            $"/api/v1/stats?trackId={trackId}&period=month&ref=2026-10-15&today=2026-11-24");
        october.GetProperty("start").GetString().Should().Be("2026-10-01");
        october.GetProperty("end").GetString().Should().Be("2026-10-31");
        Item(october, "Run").GetProperty("count").GetInt32().Should().Be(1);
        Item(october, "Run").GetProperty("lastDate").GetString().Should().Be("2026-11-24");
        Item(october, "Run").GetProperty("currentStreak").GetInt32().Should().Be(3);

        JsonElement year = await ReadStatsAsync(
            api,
            $"/api/v1/stats?trackId={trackId}&period=YEAR&ref=2026-06-01&today=2026-11-24");
        year.GetProperty("period").GetString().Should().Be("year");
        year.GetProperty("start").GetString().Should().Be("2026-01-01");
        year.GetProperty("end").GetString().Should().Be("2026-12-31");
        Item(year, "Run").GetProperty("count").GetInt32().Should().Be(6);

        JsonElement all = await ReadStatsAsync(api, $"/api/v1/stats?trackId={trackId}&period=all&today=2026-11-24");
        all.GetProperty("period").GetString().Should().Be("all");
        all.GetProperty("start").ValueKind.Should().Be(JsonValueKind.Null);
        all.GetProperty("end").ValueKind.Should().Be(JsonValueKind.Null);
        Item(all, "Run").GetProperty("count").GetInt32().Should().Be(7);
        Item(all, "Run").GetProperty("longestStreak").GetInt32().Should().Be(3);
    }

    [Fact]
    public async Task LogType_TrackStreaks_DefaultsToTrueAndCanBeTurnedOff()
    {
        await using AuthTest api = new();
        await SignInAsync(api, "ada@example.com");
        Guid trackId = await DefaultTrackIdAsync(api);

        using HttpResponseMessage created = await PostAsync(
            api,
            $"/api/v1/tracks/{trackId}/log-types",
            new { name = "Filter", color = "slate" });
        created.StatusCode.Should().Be(HttpStatusCode.Created);
        JsonElement body = await AuthTest.ReadAsync(created);
        body.GetProperty("trackStreaks").GetBoolean().Should().BeTrue();
        Guid id = body.GetProperty("id").GetGuid();

        using HttpResponseMessage turnedOff = await PatchAsync(api, $"/api/v1/log-types/{id}", new { trackStreaks = false });
        turnedOff.StatusCode.Should().Be(HttpStatusCode.OK);
        (await AuthTest.ReadAsync(turnedOff)).GetProperty("trackStreaks").GetBoolean().Should().BeFalse();

        using HttpResponseMessage renamed = await PatchAsync(api, $"/api/v1/log-types/{id}", new { name = "Faucet filter" });
        renamed.StatusCode.Should().Be(HttpStatusCode.OK);
        JsonElement renamedBody = await AuthTest.ReadAsync(renamed);
        renamedBody.GetProperty("name").GetString().Should().Be("Faucet filter");
        renamedBody.GetProperty("trackStreaks").GetBoolean().Should().BeFalse();

        using HttpResponseMessage turnedOn = await PatchAsync(api, $"/api/v1/log-types/{id}", new { trackStreaks = true });
        turnedOn.StatusCode.Should().Be(HttpStatusCode.OK);
        (await AuthTest.ReadAsync(turnedOn)).GetProperty("trackStreaks").GetBoolean().Should().BeTrue();

        JsonElement listed = await ReadAsync(api, $"/api/v1/tracks/{trackId}/log-types");
        listed[0].GetProperty("trackStreaks").GetBoolean().Should().BeTrue();
    }

    [Fact]
    public async Task GetStats_InvalidPeriod_Returns422()
    {
        await using AuthTest api = new();
        await SignInAsync(api, "ada@example.com");
        Guid trackId = await DefaultTrackIdAsync(api);

        using HttpResponseMessage response = await api.Client.GetAsync(
            $"/api/v1/stats?trackId={trackId}&period=week&today=2026-11-24");

        response.StatusCode.Should().Be(HttpStatusCode.UnprocessableEntity);
        (await AuthTest.ReadAsync(response)).GetProperty("error").GetString().Should().Be("invalid_period");
    }

    [Theory]
    [InlineData("today=yesterday")]
    [InlineData("today=2026-11-24&ref=2026-13-01")]
    [InlineData("period=month")]
    public async Task GetStats_InvalidOrMissingDate_Returns422(string query)
    {
        await using AuthTest api = new();
        await SignInAsync(api, "ada@example.com");
        Guid trackId = await DefaultTrackIdAsync(api);

        using HttpResponseMessage response = await api.Client.GetAsync($"/api/v1/stats?trackId={trackId}&{query}");

        response.StatusCode.Should().Be(HttpStatusCode.UnprocessableEntity);
        (await AuthTest.ReadAsync(response)).GetProperty("error").GetString().Should().Be("invalid_date");
    }

    [Fact]
    public async Task GetStats_WithoutTrack_ReturnsEveryLogTypeInPositionOrder()
    {
        await using AuthTest api = new();
        await SignInAsync(api, "ada@example.com");
        Guid mine = await DefaultTrackIdAsync(api);
        Guid health = await CreateTrackAsync(api, "Health");
        Guid empty = await CreateTrackAsync(api, "Empty");
        using HttpResponseMessage order = await api.Client.PutAsJsonAsync(
            "/api/v1/tracks/order",
            new { trackIds = new[] { health, mine, empty } },
            Json);
        order.StatusCode.Should().Be(HttpStatusCode.OK);

        Guid walk = await CreateLogTypeAsync(api, health, "Walk", "amber", "none", null, null);
        Guid swim = await CreateLogTypeAsync(api, health, "Swim", "lake", "none", null, null);
        await ReorderAsync(api, health, swim, walk);
        Guid rest = await CreateLogTypeAsync(api, mine, "Rest", "lilac", "none", null, null);
        Guid run = await CreateLogTypeAsync(api, mine, "Run", "sage", "emoji", "🏃", null);
        await CreateEntryAsync(api, swim, "2026-11-02");
        await CreateEntryAsync(api, run, "2026-11-03");
        await CreateEntryAsync(api, run, "2026-10-01");

        JsonElement all = await ReadStatsAsync(api, "/api/v1/stats?period=month&today=2026-11-24");
        all.GetProperty("trackId").ValueKind.Should().Be(JsonValueKind.Null);
        all.GetProperty("period").GetString().Should().Be("month");
        all.GetProperty("start").GetString().Should().Be("2026-11-01");
        all.GetProperty("end").GetString().Should().Be("2026-11-30");
        all.EnumerateObject().Select(property => property.Name).Should().Equal("trackId", "period", "start", "end", "logTypes");
        Names(all).Should().Equal("Swim", "Walk", "Rest", "Run");

        JsonElement swimItem = Item(all, "Swim");
        swimItem.GetProperty("id").GetGuid().Should().Be(swim);
        swimItem.GetProperty("trackId").GetGuid().Should().Be(health);
        swimItem.GetProperty("trackName").GetString().Should().Be("Health");
        swimItem.GetProperty("count").GetInt32().Should().Be(1);

        JsonElement walkItem = Item(all, "Walk");
        walkItem.GetProperty("id").GetGuid().Should().Be(walk);
        walkItem.GetProperty("trackId").GetGuid().Should().Be(health);
        walkItem.GetProperty("count").GetInt32().Should().Be(0);

        JsonElement restItem = Item(all, "Rest");
        restItem.GetProperty("id").GetGuid().Should().Be(rest);
        restItem.GetProperty("trackId").GetGuid().Should().Be(mine);
        restItem.GetProperty("trackName").GetString().Should().Be("My Track");
        restItem.GetProperty("count").GetInt32().Should().Be(0);

        JsonElement runItem = Item(all, "Run");
        runItem.GetProperty("trackId").GetGuid().Should().Be(mine);
        runItem.GetProperty("trackName").GetString().Should().Be("My Track");
        runItem.GetProperty("count").GetInt32().Should().Be(1);
        runItem.GetProperty("lastDate").GetString().Should().Be("2026-11-03");

        JsonElement one = await ReadStatsAsync(api, $"/api/v1/stats?trackId={health}&today=2026-11-24");
        one.GetProperty("trackId").GetGuid().Should().Be(health);
        Names(one).Should().Equal("Swim", "Walk");
        Item(one, "Swim").GetProperty("trackName").GetString().Should().Be("Health");
        Item(one, "Walk").GetProperty("count").GetInt32().Should().Be(0);

        JsonElement repeated = await ReadStatsAsync(api, $"/api/v1/stats?trackId={health}&trackId={health}&today=2026-11-24");
        repeated.GetProperty("trackId").GetGuid().Should().Be(health);
        Names(repeated).Should().Equal("Swim", "Walk");
    }

    [Fact]
    public async Task GetStats_CheckedTracks_ReturnsOnlyThoseLogTypes()
    {
        await using AuthTest api = new();
        await SignInAsync(api, "ada@example.com");
        Guid mine = await DefaultTrackIdAsync(api);
        Guid health = await CreateTrackAsync(api, "Health");
        Guid home = await CreateTrackAsync(api, "Home");
        Guid empty = await CreateTrackAsync(api, "Empty");
        using HttpResponseMessage order = await api.Client.PutAsJsonAsync(
            "/api/v1/tracks/order",
            new { trackIds = new[] { home, health, mine, empty } },
            Json);
        order.StatusCode.Should().Be(HttpStatusCode.OK);

        await CreateLogTypeAsync(api, home, "Cook", "clay", "none", null, null);
        Guid walk = await CreateLogTypeAsync(api, health, "Walk", "amber", "none", null, null);
        Guid swim = await CreateLogTypeAsync(api, health, "Swim", "lake", "none", null, null);
        Guid rest = await CreateLogTypeAsync(api, mine, "Rest", "lilac", "none", null, null);
        await CreateEntryAsync(api, swim, "2026-11-02");

        JsonElement body = await ReadStatsAsync(api, $"/api/v1/stats?trackId={mine}&trackId={health}&today=2026-11-24");

        body.GetProperty("trackId").ValueKind.Should().Be(JsonValueKind.Null);
        Names(body).Should().Equal("Walk", "Swim", "Rest");
        Item(body, "Walk").GetProperty("id").GetGuid().Should().Be(walk);
        Item(body, "Walk").GetProperty("trackId").GetGuid().Should().Be(health);
        Item(body, "Walk").GetProperty("count").GetInt32().Should().Be(0);
        Item(body, "Swim").GetProperty("count").GetInt32().Should().Be(1);
        Item(body, "Rest").GetProperty("id").GetGuid().Should().Be(rest);
        Item(body, "Rest").GetProperty("trackName").GetString().Should().Be("My Track");
    }

    [Fact]
    public async Task GetStats_WithoutTrack_AndNoLogTypes_ReturnsAnEmptyList()
    {
        await using AuthTest api = new();
        await SignInAsync(api, "ada@example.com");

        JsonElement body = await ReadStatsAsync(api, "/api/v1/stats?today=2026-11-24");

        body.GetProperty("trackId").ValueKind.Should().Be(JsonValueKind.Null);
        body.GetProperty("period").GetString().Should().Be("month");
        body.GetProperty("logTypes").GetArrayLength().Should().Be(0);
    }

    [Fact]
    public async Task GetStats_OtherUsersTrack_Returns404()
    {
        await using AuthTest api = new();
        await SignInAsync(api, "ada@example.com");
        Guid adaTrack = await DefaultTrackIdAsync(api);
        Guid adaRun = await CreateLogTypeAsync(api, adaTrack, "Run", "sage", "none", null, null);
        await CreateEntryAsync(api, adaRun, "2026-11-24");

        string bea = await SignInAsync(api, "bea@example.com");
        AuthTest.UseBearer(api.Client, bea);
        Guid beaTrack = await DefaultTrackIdAsync(api);
        Guid beaRest = await CreateLogTypeAsync(api, beaTrack, "Rest", "lilac", "none", null, null);

        using HttpResponseMessage hidden = await api.Client.GetAsync(
            $"/api/v1/stats?trackId={adaTrack}&today=2026-11-24");
        hidden.StatusCode.Should().Be(HttpStatusCode.NotFound);
        (await AuthTest.ReadAsync(hidden)).GetProperty("error").GetString().Should().Be("track_not_found");

        using HttpResponseMessage mixed = await api.Client.GetAsync(
            $"/api/v1/stats?trackId={beaTrack}&trackId={adaTrack}&today=2026-11-24");
        mixed.StatusCode.Should().Be(HttpStatusCode.NotFound);
        (await AuthTest.ReadAsync(mixed)).GetProperty("error").GetString().Should().Be("track_not_found");

        JsonElement own = await ReadStatsAsync(api, $"/api/v1/stats?trackId={beaTrack}&today=2026-11-24");
        own.GetProperty("trackId").GetGuid().Should().Be(beaTrack);
        own.GetProperty("logTypes").GetArrayLength().Should().Be(1);
        own.GetProperty("logTypes")[0].GetProperty("id").GetGuid().Should().Be(beaRest);
        own.GetProperty("logTypes")[0].GetProperty("trackId").GetGuid().Should().Be(beaTrack);
        own.GetProperty("logTypes")[0].GetProperty("count").GetInt32().Should().Be(0);

        JsonElement all = await ReadStatsAsync(api, "/api/v1/stats?today=2026-11-24");
        all.GetProperty("trackId").ValueKind.Should().Be(JsonValueKind.Null);
        all.GetProperty("logTypes").GetArrayLength().Should().Be(1);
        all.GetProperty("logTypes")[0].GetProperty("id").GetGuid().Should().Be(beaRest);
        all.GetProperty("logTypes")[0].GetProperty("trackName").GetString().Should().Be("My Track");
    }

    [Fact]
    public async Task GetStats_Anonymous_Returns401()
    {
        await using AuthTest api = new();

        using HttpResponseMessage response = await api.Client.GetAsync(
            $"/api/v1/stats?trackId={Guid.CreateVersion7()}&today=2026-11-24");

        response.StatusCode.Should().Be(HttpStatusCode.Unauthorized);
    }

    [Fact]
    public async Task OpenApi_ListsTheStatsPath()
    {
        await using AuthTest api = new();
        await SignInAsync(api, "ada@example.com");

        using HttpResponseMessage response = await api.Client.GetAsync("/openapi/v1.json");

        response.StatusCode.Should().Be(HttpStatusCode.OK);
        string document = await response.Content.ReadAsStringAsync();
        document.Should().Contain("/api/v1/stats");
        document.Should().Contain("trackStreaks");
        document.Should().Contain("currentStreak");
        document.Should().Contain("longestStreak");
        document.Should().Contain("daysSinceLast");
        document.Should().Contain("today");
        document.Should().Contain("\"ref\"");
        document.Should().Contain("trackName");
        document.Should().Contain("Omit it to include every log type the signed-in user owns.");
        document.Should().Contain("Repeat it to combine those tracks.");

        using JsonDocument parsed = JsonDocument.Parse(document);
        JsonElement stats = parsed.RootElement.GetProperty("paths").GetProperty("/api/v1/stats").GetProperty("get");
        JsonElement trackId = stats.GetProperty("parameters").EnumerateArray()
            .Single(parameter => string.Equals(parameter.GetProperty("name").GetString(), "trackId", StringComparison.OrdinalIgnoreCase));
        bool required = trackId.TryGetProperty("required", out JsonElement flag) && flag.ValueKind == JsonValueKind.True;
        required.Should().BeFalse();
        trackId.GetProperty("schema").GetProperty("type").GetString().Should().Be("array");

        JsonElement responseSchema = StatsResponseSchema(parsed.RootElement);
        JsonElement responseTrackId = responseSchema.GetProperty("properties").GetProperty("trackId");
        IsNullable(responseTrackId).Should().BeTrue();
        responseSchema.GetProperty("properties").GetProperty("logTypes").ValueKind.Should().NotBe(JsonValueKind.Undefined);
        JsonElement itemSchema = LogTypeItemSchema(parsed.RootElement);
        itemSchema.GetProperty("properties").GetProperty("trackId").ValueKind.Should().NotBe(JsonValueKind.Undefined);
        itemSchema.GetProperty("properties").GetProperty("trackName").ValueKind.Should().NotBe(JsonValueKind.Undefined);
    }

    private static JsonElement StatsResponseSchema(JsonElement document)
    {
        JsonElement schemas = document.GetProperty("components").GetProperty("schemas");
        foreach (JsonProperty schema in schemas.EnumerateObject())
        {
            if (schema.Name.Contains("StatsResponse", StringComparison.Ordinal)
                && schema.Value.TryGetProperty("properties", out JsonElement properties)
                && properties.TryGetProperty("logTypes", out _))
            {
                return schema.Value;
            }
        }

        throw new InvalidOperationException("Stats response schema was not found.");
    }

    private static JsonElement LogTypeItemSchema(JsonElement document)
    {
        JsonElement schemas = document.GetProperty("components").GetProperty("schemas");
        foreach (JsonProperty schema in schemas.EnumerateObject())
        {
            if (schema.Value.TryGetProperty("properties", out JsonElement properties)
                && properties.TryGetProperty("trackName", out _)
                && properties.TryGetProperty("currentStreak", out _))
            {
                return schema.Value;
            }
        }

        throw new InvalidOperationException("Stats log type schema was not found.");
    }

    private static bool IsNullable(JsonElement schema)
    {
        if (schema.TryGetProperty("nullable", out JsonElement nullable) && nullable.ValueKind == JsonValueKind.True)
        {
            return true;
        }

        if (schema.TryGetProperty("type", out JsonElement type) && type.ValueKind == JsonValueKind.Array)
        {
            return type.EnumerateArray().Any(item => item.GetString() == "null");
        }

        return schema.TryGetProperty("anyOf", out JsonElement anyOf)
            && anyOf.EnumerateArray().Any(item =>
                item.TryGetProperty("type", out JsonElement itemType) && itemType.GetString() == "null");
    }

    private static List<string?> Names(JsonElement stats)
    {
        return stats.GetProperty("logTypes").EnumerateArray().Select(item => item.GetProperty("name").GetString()).ToList();
    }

    private static JsonElement Item(JsonElement stats, string name)
    {
        return stats.GetProperty("logTypes").EnumerateArray().Single(item => item.GetProperty("name").GetString() == name);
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

    private static async Task<Guid> CreateTrackAsync(AuthTest api, string name)
    {
        using HttpResponseMessage response = await PostAsync(api, "/api/v1/tracks", new { name });
        response.StatusCode.Should().Be(HttpStatusCode.Created);
        return (await AuthTest.ReadAsync(response)).GetProperty("id").GetGuid();
    }

    private static async Task<Guid> DefaultTrackIdAsync(AuthTest api)
    {
        JsonElement list = await ReadAsync(api, "/api/v1/tracks");
        return list.EnumerateArray().Single(track => track.GetProperty("isDefault").GetBoolean()).GetProperty("id").GetGuid();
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
        using HttpResponseMessage response = await PostAsync(
            api,
            $"/api/v1/tracks/{trackId}/log-types",
            new { name, color, iconKind, iconValue, trackStreaks });
        response.StatusCode.Should().Be(HttpStatusCode.Created);
        return (await AuthTest.ReadAsync(response)).GetProperty("id").GetGuid();
    }

    private static async Task ReorderAsync(AuthTest api, Guid trackId, params Guid[] ids)
    {
        using HttpResponseMessage response = await api.Client.PutAsJsonAsync(
            $"/api/v1/tracks/{trackId}/log-types/order",
            new { logTypeIds = ids },
            Json);
        response.StatusCode.Should().Be(HttpStatusCode.OK);
    }

    private static async Task CreateEntryAsync(AuthTest api, Guid logTypeId, string date)
    {
        using HttpResponseMessage response = await PostAsync(api, "/api/v1/entries", new { logTypeId, date });
        response.StatusCode.Should().Be(HttpStatusCode.Created);
    }

    private static Task<HttpResponseMessage> PostAsync(AuthTest api, string path, object body)
    {
        return AuthTest.PostAsync(api.Client, path, body);
    }

    private static Task<HttpResponseMessage> PatchAsync(AuthTest api, string path, object body)
    {
        return api.Client.PatchAsJsonAsync(path, body, Json);
    }

    private static async Task<JsonElement> ReadAsync(AuthTest api, string path)
    {
        using HttpResponseMessage response = await api.Client.GetAsync(path);
        response.StatusCode.Should().Be(HttpStatusCode.OK);
        return await AuthTest.ReadAsync(response);
    }

    private static async Task<JsonElement> ReadStatsAsync(AuthTest api, string path)
    {
        using HttpResponseMessage response = await api.Client.GetAsync(path);
        string body = await response.Content.ReadAsStringAsync();
        response.StatusCode.Should().Be(HttpStatusCode.OK, body);
        using JsonDocument document = JsonDocument.Parse(body);
        return document.RootElement.Clone();
    }
}

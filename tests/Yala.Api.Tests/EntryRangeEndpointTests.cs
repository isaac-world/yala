using System.Net;
using System.Net.Http.Json;
using System.Text.Json;

using Yala.Api.Tests.Support;

namespace Yala.Api.Tests;

public sealed class EntryRangeEndpointTests
{
    private static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web);

    [Fact]
    public async Task CreateRange_InclusiveDays_SharesOneRangeIdAndKeepsWeekends()
    {
        await using AuthTest api = new();
        await SignInAsync(api, "ada@example.com");
        Guid trackId = await DefaultTrackIdAsync(api);
        Guid run = await CreateLogTypeAsync(api, trackId, "Run");

        using HttpResponseMessage response = await PostRangeAsync(api, run, "2026-01-01", "2026-01-05", "  vacation  ");

        response.StatusCode.Should().Be(HttpStatusCode.Created);
        JsonElement body = await AuthTest.ReadAsync(response);
        body.GetProperty("createdCount").GetInt32().Should().Be(5);
        body.GetProperty("skippedCount").GetInt32().Should().Be(0);
        Guid rangeId = body.GetProperty("rangeId").GetGuid();
        rangeId.Version.Should().Be(7);
        JsonElement created = body.GetProperty("created");
        created.GetArrayLength().Should().Be(5);
        created[0].GetProperty("date").GetString().Should().Be("2026-01-01");
        created[2].GetProperty("date").GetString().Should().Be("2026-01-03");
        created[3].GetProperty("date").GetString().Should().Be("2026-01-04");
        created[4].GetProperty("date").GetString().Should().Be("2026-01-05");
        foreach (JsonElement entry in created.EnumerateArray())
        {
            entry.GetProperty("rangeId").GetGuid().Should().Be(rangeId);
            entry.GetProperty("note").GetString().Should().Be("vacation");
            entry.GetProperty("logTypeId").GetGuid().Should().Be(run);
            entry.GetProperty("trackId").GetGuid().Should().Be(trackId);
        }

        JsonElement listed = await ReadAsync(api, $"/api/v1/entries?from=2026-01-01&to=2026-01-05");
        listed.GetArrayLength().Should().Be(5);
        listed[2].GetProperty("rangeId").GetGuid().Should().Be(rangeId);
    }

    [Fact]
    public async Task CreateRange_OneDay_HasNoRangeId()
    {
        await using AuthTest api = new();
        await SignInAsync(api, "ada@example.com");
        Guid trackId = await DefaultTrackIdAsync(api);
        Guid run = await CreateLogTypeAsync(api, trackId, "Run");

        using HttpResponseMessage response = await PostRangeAsync(api, run, "2026-01-01", "2026-01-01", "just today");

        response.StatusCode.Should().Be(HttpStatusCode.Created);
        JsonElement body = await AuthTest.ReadAsync(response);
        body.GetProperty("createdCount").GetInt32().Should().Be(1);
        body.GetProperty("skippedCount").GetInt32().Should().Be(0);
        body.GetProperty("rangeId").ValueKind.Should().Be(JsonValueKind.Null);
        body.GetProperty("created")[0].GetProperty("rangeId").ValueKind.Should().Be(JsonValueKind.Null);

        using HttpResponseMessage single = await PostAsync(api, "/api/v1/entries", new { logTypeId = run, date = "2026-01-02", note = "solo" });
        single.StatusCode.Should().Be(HttpStatusCode.Created);
        (await AuthTest.ReadAsync(single)).GetProperty("rangeId").ValueKind.Should().Be(JsonValueKind.Null);
    }

    [Fact]
    public async Task CreateRange_SkipsDaysThatAlreadyHaveThatLogType()
    {
        await using AuthTest api = new();
        await SignInAsync(api, "ada@example.com");
        Guid trackId = await DefaultTrackIdAsync(api);
        Guid run = await CreateLogTypeAsync(api, trackId, "Run");
        Guid walk = await CreateLogTypeAsync(api, trackId, "Walk");
        await CreateEntryAsync(api, walk, "2026-01-02", "stroll");
        using HttpResponseMessage morning = await PostAsync(api, "/api/v1/entries", new { logTypeId = run, date = "2026-01-03", note = "morning" });
        morning.StatusCode.Should().Be(HttpStatusCode.Created);
        using HttpResponseMessage evening = await PostAsync(api, "/api/v1/entries", new { logTypeId = run, date = "2026-01-03", note = "evening" });
        evening.StatusCode.Should().Be(HttpStatusCode.Created);

        using HttpResponseMessage response = await PostRangeAsync(api, run, "2026-01-01", "2026-01-04", "trip");

        response.StatusCode.Should().Be(HttpStatusCode.Created);
        JsonElement body = await AuthTest.ReadAsync(response);
        body.GetProperty("createdCount").GetInt32().Should().Be(3);
        body.GetProperty("skippedCount").GetInt32().Should().Be(1);
        Dates(body.GetProperty("created")).Should().Equal("2026-01-01", "2026-01-02", "2026-01-04");

        JsonElement listed = await ReadAsync(api, "/api/v1/entries?from=2026-01-01&to=2026-01-04");
        Notes(listed).Should().Equal("trip", "stroll", "trip", "morning", "evening", "trip");
    }

    [Fact]
    public async Task CreateRange_EveryDayTaken_Returns200()
    {
        await using AuthTest api = new();
        await SignInAsync(api, "ada@example.com");
        Guid trackId = await DefaultTrackIdAsync(api);
        Guid run = await CreateLogTypeAsync(api, trackId, "Run");
        await CreateEntryAsync(api, run, "2026-01-01", "a");
        await CreateEntryAsync(api, run, "2026-01-02", "b");

        using HttpResponseMessage response = await PostRangeAsync(api, run, "2026-01-01", "2026-01-02", "trip");

        response.StatusCode.Should().Be(HttpStatusCode.OK);
        JsonElement body = await AuthTest.ReadAsync(response);
        body.GetProperty("createdCount").GetInt32().Should().Be(0);
        body.GetProperty("skippedCount").GetInt32().Should().Be(2);
        body.GetProperty("rangeId").ValueKind.Should().Be(JsonValueKind.Null);
        body.GetProperty("created").GetArrayLength().Should().Be(0);
        Notes(await ReadAsync(api, "/api/v1/entries?from=2026-01-01&to=2026-01-02")).Should().Equal("a", "b");
    }

    [Fact]
    public async Task CreateRange_EndBeforeStart_Returns422()
    {
        await using AuthTest api = new();
        await SignInAsync(api, "ada@example.com");
        Guid trackId = await DefaultTrackIdAsync(api);
        Guid run = await CreateLogTypeAsync(api, trackId, "Run");

        using HttpResponseMessage response = await PostRangeAsync(api, run, "2026-01-20", "2026-01-01", "nope");

        response.StatusCode.Should().Be(HttpStatusCode.UnprocessableEntity);
        (await AuthTest.ReadAsync(response)).GetProperty("error").GetString().Should().Be("invalid_date_range");
        (await ReadAsync(api, "/api/v1/entries?from=2026-01-01&to=2026-01-31")).GetArrayLength().Should().Be(0);
    }

    [Fact]
    public async Task CreateRange_LongerThan366Days_Returns422()
    {
        await using AuthTest api = new();
        await SignInAsync(api, "ada@example.com");
        Guid trackId = await DefaultTrackIdAsync(api);
        Guid run = await CreateLogTypeAsync(api, trackId, "Run");

        using HttpResponseMessage response = await PostRangeAsync(api, run, "2024-01-01", "2025-01-01", null);

        response.StatusCode.Should().Be(HttpStatusCode.UnprocessableEntity);
        (await AuthTest.ReadAsync(response)).GetProperty("error").GetString().Should().Be("date_range_too_long");
    }

    [Fact]
    public async Task CreateRange_NoteTooLongOrMissingFields_Returns400()
    {
        await using AuthTest api = new();
        await SignInAsync(api, "ada@example.com");
        Guid trackId = await DefaultTrackIdAsync(api);
        Guid run = await CreateLogTypeAsync(api, trackId, "Run");

        using HttpResponseMessage longNote = await PostRangeAsync(api, run, "2026-01-01", "2026-01-02", new string('a', 281));
        longNote.StatusCode.Should().Be(HttpStatusCode.BadRequest);
        (await PostAsync(api, "/api/v1/entries/range", new { logTypeId = run, date = "2026-01-01" })).StatusCode
            .Should().Be(HttpStatusCode.BadRequest);
        (await PostAsync(api, "/api/v1/entries/range", new { date = "2026-01-01", endDate = "2026-01-02" })).StatusCode
            .Should().Be(HttpStatusCode.BadRequest);
        (await ReadAsync(api, "/api/v1/entries?from=2026-01-01&to=2026-01-31")).GetArrayLength().Should().Be(0);
    }

    [Fact]
    public async Task CreateRange_OtherUsersLogType_Returns404()
    {
        await using AuthTest api = new();
        await SignInAsync(api, "ada@example.com");
        Guid adaTrack = await DefaultTrackIdAsync(api);
        Guid adaRun = await CreateLogTypeAsync(api, adaTrack, "Run");
        string bea = await SignInAsync(api, "bea@example.com");
        AuthTest.UseBearer(api.Client, bea);

        using HttpResponseMessage response = await PostRangeAsync(api, adaRun, "2026-01-01", "2026-01-02", "stolen");

        response.StatusCode.Should().Be(HttpStatusCode.NotFound);
        (await AuthTest.ReadAsync(response)).GetProperty("error").GetString().Should().Be("log_type_not_found");
    }

    [Fact]
    public async Task DeleteEntry_LastOfARange_ClearsTheRemainingRangeId()
    {
        await using AuthTest api = new();
        await SignInAsync(api, "ada@example.com");
        Guid trackId = await DefaultTrackIdAsync(api);
        Guid run = await CreateLogTypeAsync(api, trackId, "Run");
        JsonElement created = await CreatedAsync(api, run, "2026-01-01", "2026-01-03");
        Guid middle = created[1].GetProperty("id").GetGuid();
        Guid rangeId = created[0].GetProperty("rangeId").GetGuid();

        using HttpResponseMessage deleted = await api.Client.DeleteAsync($"/api/v1/entries/{middle}");

        deleted.StatusCode.Should().Be(HttpStatusCode.NoContent);
        JsonElement left = await ReadAsync(api, "/api/v1/entries?from=2026-01-01&to=2026-01-03");
        Dates(left).Should().Equal("2026-01-01", "2026-01-03");
        left[0].GetProperty("rangeId").GetGuid().Should().Be(rangeId);
        left[1].GetProperty("rangeId").GetGuid().Should().Be(rangeId);

        using HttpResponseMessage last = await api.Client.DeleteAsync($"/api/v1/entries/{left[1].GetProperty("id").GetGuid()}");
        last.StatusCode.Should().Be(HttpStatusCode.NoContent);
        JsonElement alone = await ReadAsync(api, "/api/v1/entries?from=2026-01-01&to=2026-01-03");
        alone.GetArrayLength().Should().Be(1);
        alone[0].GetProperty("rangeId").ValueKind.Should().Be(JsonValueKind.Null);
    }

    [Fact]
    public async Task DeleteRange_RemovesTheGroupAndLeavesOtherEntries()
    {
        await using AuthTest api = new();
        await SignInAsync(api, "ada@example.com");
        Guid trackId = await DefaultTrackIdAsync(api);
        Guid run = await CreateLogTypeAsync(api, trackId, "Run");
        Guid walk = await CreateLogTypeAsync(api, trackId, "Walk");
        JsonElement created = await CreatedAsync(api, run, "2026-01-01", "2026-01-03");
        await CreateEntryAsync(api, walk, "2026-01-02", "stroll");
        await CreateEntryAsync(api, run, "2026-01-10", "later");
        Guid first = created[0].GetProperty("id").GetGuid();

        using HttpResponseMessage response = await api.Client.DeleteAsync($"/api/v1/entries/{first}/range");

        response.StatusCode.Should().Be(HttpStatusCode.NoContent);
        JsonElement left = await ReadAsync(api, "/api/v1/entries?from=2026-01-01&to=2026-01-31");
        Notes(left).Should().Equal("stroll", "later");
    }

    [Fact]
    public async Task DeleteRange_EntryWithoutRange_Returns422()
    {
        await using AuthTest api = new();
        await SignInAsync(api, "ada@example.com");
        Guid trackId = await DefaultTrackIdAsync(api);
        Guid run = await CreateLogTypeAsync(api, trackId, "Run");
        Guid entryId = await CreateEntryAsync(api, run, "2026-01-01", "solo");

        using HttpResponseMessage response = await api.Client.DeleteAsync($"/api/v1/entries/{entryId}/range");

        response.StatusCode.Should().Be(HttpStatusCode.UnprocessableEntity);
        (await AuthTest.ReadAsync(response)).GetProperty("error").GetString().Should().Be("not_in_range");
        (await ReadAsync(api, $"/api/v1/entries/{entryId}")).GetProperty("note").GetString().Should().Be("solo");
    }

    [Fact]
    public async Task DeleteRange_MissingOrOtherUser_Returns404()
    {
        await using AuthTest api = new();
        string ada = await SignInAsync(api, "ada@example.com");
        Guid adaTrack = await DefaultTrackIdAsync(api);
        Guid adaRun = await CreateLogTypeAsync(api, adaTrack, "Run");
        JsonElement created = await CreatedAsync(api, adaRun, "2026-01-01", "2026-01-02");
        Guid adaEntry = created[0].GetProperty("id").GetGuid();
        string bea = await SignInAsync(api, "bea@example.com");
        AuthTest.UseBearer(api.Client, bea);

        (await api.Client.DeleteAsync($"/api/v1/entries/{adaEntry}/range")).StatusCode.Should().Be(HttpStatusCode.NotFound);
        (await api.Client.DeleteAsync($"/api/v1/entries/{Guid.CreateVersion7()}/range")).StatusCode.Should().Be(HttpStatusCode.NotFound);

        AuthTest.UseBearer(api.Client, ada);
        JsonElement left = await ReadAsync(api, "/api/v1/entries?from=2026-01-01&to=2026-01-02");
        left.GetArrayLength().Should().Be(2);
        left[0].GetProperty("rangeId").GetGuid().Should().Be(created[0].GetProperty("rangeId").GetGuid());
    }

    [Fact]
    public async Task Update_DateOrLogTypeClearsRangeId_NoteKeepsIt()
    {
        await using AuthTest api = new();
        await SignInAsync(api, "ada@example.com");
        Guid trackId = await DefaultTrackIdAsync(api);
        Guid run = await CreateLogTypeAsync(api, trackId, "Run");
        Guid walk = await CreateLogTypeAsync(api, trackId, "Walk");
        JsonElement created = await CreatedAsync(api, run, "2026-01-01", "2026-01-03");
        Guid rangeId = created[0].GetProperty("rangeId").GetGuid();
        Guid first = created[0].GetProperty("id").GetGuid();
        Guid middle = created[1].GetProperty("id").GetGuid();
        Guid last = created[2].GetProperty("id").GetGuid();

        using HttpResponseMessage noted = await PatchAsync(api, $"/api/v1/entries/{middle}", new { note = "edited" });
        noted.StatusCode.Should().Be(HttpStatusCode.OK);
        JsonElement notedBody = await AuthTest.ReadAsync(noted);
        notedBody.GetProperty("rangeId").GetGuid().Should().Be(rangeId);
        notedBody.GetProperty("note").GetString().Should().Be("edited");

        using HttpResponseMessage moved = await PatchAsync(api, $"/api/v1/entries/{middle}", new { date = "2026-01-10" });
        moved.StatusCode.Should().Be(HttpStatusCode.OK);
        JsonElement movedBody = await AuthTest.ReadAsync(moved);
        movedBody.GetProperty("rangeId").ValueKind.Should().Be(JsonValueKind.Null);
        movedBody.GetProperty("date").GetString().Should().Be("2026-01-10");
        (await ReadAsync(api, $"/api/v1/entries/{first}")).GetProperty("rangeId").GetGuid().Should().Be(rangeId);
        (await ReadAsync(api, $"/api/v1/entries/{last}")).GetProperty("rangeId").GetGuid().Should().Be(rangeId);

        using HttpResponseMessage retyped = await PatchAsync(api, $"/api/v1/entries/{last}", new { logTypeId = walk });
        retyped.StatusCode.Should().Be(HttpStatusCode.OK);
        JsonElement retypedBody = await AuthTest.ReadAsync(retyped);
        retypedBody.GetProperty("rangeId").ValueKind.Should().Be(JsonValueKind.Null);
        retypedBody.GetProperty("logTypeId").GetGuid().Should().Be(walk);
        (await ReadAsync(api, $"/api/v1/entries/{first}")).GetProperty("rangeId").ValueKind.Should().Be(JsonValueKind.Null);
        (await ReadAsync(api, $"/api/v1/entries/{middle}")).GetProperty("note").GetString().Should().Be("edited");
    }

    [Fact]
    public async Task OpenApi_ListsRangePathsAndRangeId()
    {
        await using AuthTest api = new();
        await SignInAsync(api, "ada@example.com");

        using HttpResponseMessage response = await api.Client.GetAsync("/openapi/v1.json");

        response.StatusCode.Should().Be(HttpStatusCode.OK);
        string document = await response.Content.ReadAsStringAsync();
        using JsonDocument parsed = JsonDocument.Parse(document);
        JsonElement paths = parsed.RootElement.GetProperty("paths");
        paths.TryGetProperty("/api/v1/entries/range", out JsonElement create).Should().BeTrue();
        create.TryGetProperty("post", out _).Should().BeTrue();
        paths.TryGetProperty("/api/v1/entries/{id}/range", out JsonElement delete).Should().BeTrue();
        delete.TryGetProperty("delete", out _).Should().BeTrue();
        document.Should().Contain("rangeId");
        document.Should().Contain("not_in_range");
        document.Should().Contain("invalid_date_range");
        document.Should().Contain("date_range_too_long");
    }

    private static async Task<JsonElement> CreatedAsync(AuthTest api, Guid logTypeId, string start, string end)
    {
        using HttpResponseMessage response = await PostRangeAsync(api, logTypeId, start, end, "trip");
        string body = await response.Content.ReadAsStringAsync();
        response.StatusCode.Should().Be(HttpStatusCode.Created, body);
        using JsonDocument document = JsonDocument.Parse(body);
        return document.RootElement.GetProperty("created").Clone();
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

    private static async Task<Guid> CreateLogTypeAsync(AuthTest api, Guid trackId, string name)
    {
        using HttpResponseMessage response = await PostAsync(
            api,
            $"/api/v1/tracks/{trackId}/log-types",
            new { name, color = "sage" });
        response.StatusCode.Should().Be(HttpStatusCode.Created);
        return (await AuthTest.ReadAsync(response)).GetProperty("id").GetGuid();
    }

    private static async Task<Guid> CreateEntryAsync(AuthTest api, Guid logTypeId, string date, string? note)
    {
        using HttpResponseMessage response = await PostAsync(api, "/api/v1/entries", new { logTypeId, date, note });
        string body = await response.Content.ReadAsStringAsync();
        response.StatusCode.Should().Be(HttpStatusCode.Created, body);
        using JsonDocument document = JsonDocument.Parse(body);
        return document.RootElement.GetProperty("id").GetGuid();
    }

    private static Task<HttpResponseMessage> PostRangeAsync(
        AuthTest api,
        Guid logTypeId,
        string date,
        string endDate,
        string? note)
    {
        return PostAsync(api, "/api/v1/entries/range", new { logTypeId, date, endDate, note });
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
        string body = await response.Content.ReadAsStringAsync();
        response.StatusCode.Should().Be(HttpStatusCode.OK, body);
        using JsonDocument document = JsonDocument.Parse(body);
        return document.RootElement.Clone();
    }

    private static List<string?> Notes(JsonElement entries)
    {
        return entries.EnumerateArray().Select(entry => entry.GetProperty("note").GetString()).ToList();
    }

    private static List<string?> Dates(JsonElement entries)
    {
        return entries.EnumerateArray().Select(entry => entry.GetProperty("date").GetString()).ToList();
    }
}

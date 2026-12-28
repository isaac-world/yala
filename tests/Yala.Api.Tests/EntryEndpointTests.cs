using System.Net;
using System.Net.Http.Json;
using System.Text.Json;

using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

using Yala.Api.Tests.Support;
using Yala.Infrastructure.Persistence;

namespace Yala.Api.Tests;

public sealed class EntryEndpointTests
{
    private static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web);

    [Fact]
    public async Task ListEntries_Month_ReturnsInclusiveRangeSortedByDateThenCreation()
    {
        await using AuthTest api = new();
        await SignInAsync(api, "ada@example.com");
        Guid trackId = await DefaultTrackIdAsync(api);
        Guid run = await CreateLogTypeAsync(api, trackId, "Run");
        Guid rest = await CreateLogTypeAsync(api, trackId, "Rest");
        await CreateEntryAsync(api, run, "2026-10-31", "before");
        await CreateEntryAsync(api, rest, "2026-11-01", "first");
        await Task.Delay(30);
        await CreateEntryAsync(api, run, "2026-11-02", "evening");
        await Task.Delay(30);
        await CreateEntryAsync(api, rest, "2026-11-02", "morning");
        await CreateEntryAsync(api, run, "2026-11-30", "last");
        await CreateEntryAsync(api, run, "2026-12-01", "after");

        using HttpResponseMessage response = await api.Client.GetAsync(
            $"/api/v1/entries?trackId={trackId}&from=2026-11-01&to=2026-11-30");

        response.StatusCode.Should().Be(HttpStatusCode.OK);
        JsonElement body = await AuthTest.ReadAsync(response);
        body.GetArrayLength().Should().Be(4);
        Notes(body).Should().Equal("first", "evening", "morning", "last");
        body[1].GetProperty("date").GetString().Should().Be("2026-11-02");
        body[2].GetProperty("date").GetString().Should().Be("2026-11-02");
        body[0].GetProperty("logTypeId").GetGuid().Should().Be(rest);
        body[3].GetProperty("trackId").GetGuid().Should().Be(trackId);

        using HttpResponseMessage filtered = await api.Client.GetAsync(
            $"/api/v1/entries?trackId={trackId}&logTypeId={run}&from=2026-11-01&to=2026-11-30");
        filtered.StatusCode.Should().Be(HttpStatusCode.OK);
        Notes(await AuthTest.ReadAsync(filtered)).Should().Equal("evening", "last");
    }

    [Fact]
    public async Task ListEntries_FromAfterTo_Returns422()
    {
        await using AuthTest api = new();
        await SignInAsync(api, "ada@example.com");
        Guid trackId = await DefaultTrackIdAsync(api);

        using HttpResponseMessage response = await api.Client.GetAsync(
            $"/api/v1/entries?trackId={trackId}&from=2026-11-30&to=2026-11-01");

        response.StatusCode.Should().Be(HttpStatusCode.UnprocessableEntity);
        (await AuthTest.ReadAsync(response)).GetProperty("error").GetString().Should().Be("invalid_date_range");
    }

    [Fact]
    public async Task ListEntries_LongerThan366Days_Returns422()
    {
        await using AuthTest api = new();
        await SignInAsync(api, "ada@example.com");
        Guid trackId = await DefaultTrackIdAsync(api);

        using HttpResponseMessage response = await api.Client.GetAsync(
            $"/api/v1/entries?trackId={trackId}&from=2024-01-01&to=2025-01-01");

        response.StatusCode.Should().Be(HttpStatusCode.UnprocessableEntity);
        (await AuthTest.ReadAsync(response)).GetProperty("error").GetString().Should().Be("date_range_too_long");
    }

    [Fact]
    public async Task ListEntries_MissingDates_Returns400()
    {
        await using AuthTest api = new();
        await SignInAsync(api, "ada@example.com");
        Guid trackId = await DefaultTrackIdAsync(api);

        (await api.Client.GetAsync($"/api/v1/entries?trackId={trackId}&to=2026-11-30")).StatusCode
            .Should().Be(HttpStatusCode.BadRequest);
        (await api.Client.GetAsync($"/api/v1/entries?trackId={trackId}&from=2026-11-01")).StatusCode
            .Should().Be(HttpStatusCode.BadRequest);
        (await api.Client.GetAsync("/api/v1/entries?to=2026-11-30")).StatusCode
            .Should().Be(HttpStatusCode.BadRequest);
        (await api.Client.GetAsync("/api/v1/entries?from=2026-11-01")).StatusCode
            .Should().Be(HttpStatusCode.BadRequest);
        (await api.Client.GetAsync("/api/v1/entries")).StatusCode
            .Should().Be(HttpStatusCode.BadRequest);
        (await api.Client.GetAsync($"/api/v1/entries?trackId={trackId}")).StatusCode
            .Should().Be(HttpStatusCode.BadRequest);
    }

    [Fact]
    public async Task ListEntries_LogTypeWithoutDates_ReturnsFullHistoryBeyond366Days()
    {
        await using AuthTest api = new();
        await SignInAsync(api, "ada@example.com");
        Guid trackId = await DefaultTrackIdAsync(api);
        Guid filter = await CreateLogTypeAsync(api, trackId, "Filter");
        Guid run = await CreateLogTypeAsync(api, trackId, "Run");
        await CreateEntryAsync(api, filter, "2024-01-01", "first");
        await CreateEntryAsync(api, run, "2025-06-01", "other");
        await CreateEntryAsync(api, filter, "2026-11-24", "latest");

        using HttpResponseMessage response = await api.Client.GetAsync($"/api/v1/entries?logTypeId={filter}");

        response.StatusCode.Should().Be(HttpStatusCode.OK);
        JsonElement body = await AuthTest.ReadAsync(response);
        Notes(body).Should().Equal("first", "latest");
        body.GetArrayLength().Should().Be(2);
        body[0].GetProperty("date").GetString().Should().Be("2024-01-01");
        body[1].GetProperty("date").GetString().Should().Be("2026-11-24");
    }

    [Fact]
    public async Task ListEntries_LogTypeWithoutDates_UnknownType_Returns404()
    {
        await using AuthTest api = new();
        await SignInAsync(api, "ada@example.com");
        Guid missing = Guid.CreateVersion7();

        using HttpResponseMessage response = await api.Client.GetAsync($"/api/v1/entries?logTypeId={missing}");

        response.StatusCode.Should().Be(HttpStatusCode.NotFound);
        (await AuthTest.ReadAsync(response)).GetProperty("error").GetString().Should().Be("log_type_not_found");
    }

    [Fact]
    public async Task ListEntries_WithoutTrack_ReturnsEveryTrackInRangeSortedByDateThenCreation()
    {
        await using AuthTest api = new();
        await SignInAsync(api, "ada@example.com");
        Guid mine = await DefaultTrackIdAsync(api);
        Guid health = await CreateTrackAsync(api, "Health");
        Guid run = await CreateLogTypeAsync(api, mine, "Run");
        Guid swim = await CreateLogTypeAsync(api, health, "Swim");
        await CreateEntryAsync(api, run, "2026-10-31", "before");
        await CreateEntryAsync(api, swim, "2026-11-02", "laps");
        await Task.Delay(30);
        await CreateEntryAsync(api, run, "2026-11-02", "later");
        await CreateEntryAsync(api, swim, "2026-12-01", "after");

        using HttpResponseMessage response = await api.Client.GetAsync("/api/v1/entries?from=2026-11-01&to=2026-11-30");

        response.StatusCode.Should().Be(HttpStatusCode.OK);
        JsonElement body = await AuthTest.ReadAsync(response);
        Notes(body).Should().Equal("laps", "later");
        body[0].GetProperty("date").GetString().Should().Be("2026-11-02");
        body[1].GetProperty("date").GetString().Should().Be("2026-11-02");
        body[0].GetProperty("trackId").GetGuid().Should().Be(health);
        body[0].GetProperty("logTypeId").GetGuid().Should().Be(swim);
        body[1].GetProperty("trackId").GetGuid().Should().Be(mine);
        body[1].GetProperty("logTypeId").GetGuid().Should().Be(run);

        using HttpResponseMessage filtered = await api.Client.GetAsync(
            $"/api/v1/entries?logTypeId={swim}&from=2026-11-01&to=2026-11-30");
        filtered.StatusCode.Should().Be(HttpStatusCode.OK);
        Notes(await AuthTest.ReadAsync(filtered)).Should().Equal("laps");

        using HttpResponseMessage oneTrack = await api.Client.GetAsync(
            $"/api/v1/entries?trackId={mine}&from=2026-11-01&to=2026-11-30");
        oneTrack.StatusCode.Should().Be(HttpStatusCode.OK);
        Notes(await AuthTest.ReadAsync(oneTrack)).Should().Equal("later");
    }

    [Fact]
    public async Task ListEntries_CheckedTracks_CombinesThoseTracksAndLeavesTheOthersOut()
    {
        await using AuthTest api = new();
        await SignInAsync(api, "ada@example.com");
        Guid mine = await DefaultTrackIdAsync(api);
        Guid health = await CreateTrackAsync(api, "Health");
        Guid home = await CreateTrackAsync(api, "Home");
        Guid run = await CreateLogTypeAsync(api, mine, "Run");
        Guid swim = await CreateLogTypeAsync(api, health, "Swim");
        Guid cook = await CreateLogTypeAsync(api, home, "Cook");
        await CreateEntryAsync(api, cook, "2026-11-02", "soup");
        await CreateEntryAsync(api, swim, "2026-11-02", "laps");
        await Task.Delay(30);
        await CreateEntryAsync(api, run, "2026-11-03", "later");

        using HttpResponseMessage response = await api.Client.GetAsync(
            $"/api/v1/entries?trackId={health}&trackId={mine}&from=2026-11-01&to=2026-11-30");

        response.StatusCode.Should().Be(HttpStatusCode.OK);
        JsonElement body = await AuthTest.ReadAsync(response);
        Notes(body).Should().Equal("laps", "later");
        body[0].GetProperty("trackId").GetGuid().Should().Be(health);
        body[1].GetProperty("trackId").GetGuid().Should().Be(mine);

        using HttpResponseMessage swimOnly = await api.Client.GetAsync(
            $"/api/v1/entries?trackId={mine}&trackId={health}&logTypeId={swim}&from=2026-11-01&to=2026-11-30");
        swimOnly.StatusCode.Should().Be(HttpStatusCode.OK);
        Notes(await AuthTest.ReadAsync(swimOnly)).Should().Equal("laps");

        using HttpResponseMessage cookOnUnchecked = await api.Client.GetAsync(
            $"/api/v1/entries?trackId={mine}&trackId={health}&logTypeId={cook}&from=2026-11-01&to=2026-11-30");
        cookOnUnchecked.StatusCode.Should().Be(HttpStatusCode.UnprocessableEntity);
        (await AuthTest.ReadAsync(cookOnUnchecked)).GetProperty("error").GetString().Should().Be("different_track");
    }

    [Fact]
    public async Task ListEntries_CheckedTracks_AnotherUsersId_Returns404()
    {
        await using AuthTest api = new();
        string ada = await SignInAsync(api, "ada@example.com");
        Guid adaTrack = await DefaultTrackIdAsync(api);
        Guid adaRun = await CreateLogTypeAsync(api, adaTrack, "Run");
        await CreateEntryAsync(api, adaRun, "2026-11-02", "easy");

        string bea = await SignInAsync(api, "bea@example.com");
        AuthTest.UseBearer(api.Client, bea);
        Guid beaTrack = await DefaultTrackIdAsync(api);

        using HttpResponseMessage mixed = await api.Client.GetAsync(
            $"/api/v1/entries?trackId={beaTrack}&trackId={adaTrack}&from=2026-11-01&to=2026-11-30");
        mixed.StatusCode.Should().Be(HttpStatusCode.NotFound);
        (await AuthTest.ReadAsync(mixed)).GetProperty("error").GetString().Should().Be("track_not_found");

        AuthTest.UseBearer(api.Client, ada);
        Notes(await ReadAsync(api, "/api/v1/entries?from=2026-11-01&to=2026-11-30")).Should().Equal("easy");
    }

    [Fact]
    public async Task ListEntries_EmptyTrackId_Returns400()
    {
        await using AuthTest api = new();
        await SignInAsync(api, "ada@example.com");

        using HttpResponseMessage response = await api.Client.GetAsync(
            "/api/v1/entries?trackId=00000000-0000-0000-0000-000000000000&from=2026-11-01&to=2026-11-30");

        response.StatusCode.Should().Be(HttpStatusCode.BadRequest);
    }

    [Fact]
    public async Task ListEntries_WithoutTrack_FromAfterTo_Returns422()
    {
        await using AuthTest api = new();
        await SignInAsync(api, "ada@example.com");

        using HttpResponseMessage response = await api.Client.GetAsync("/api/v1/entries?from=2026-11-30&to=2026-11-01");

        response.StatusCode.Should().Be(HttpStatusCode.UnprocessableEntity);
        (await AuthTest.ReadAsync(response)).GetProperty("error").GetString().Should().Be("invalid_date_range");
    }

    [Fact]
    public async Task ListEntries_WithoutTrack_LongerThan366Days_Returns422()
    {
        await using AuthTest api = new();
        await SignInAsync(api, "ada@example.com");

        using HttpResponseMessage response = await api.Client.GetAsync("/api/v1/entries?from=2024-01-01&to=2025-01-01");

        response.StatusCode.Should().Be(HttpStatusCode.UnprocessableEntity);
        (await AuthTest.ReadAsync(response)).GetProperty("error").GetString().Should().Be("date_range_too_long");
    }

    [Fact]
    public async Task ListEntries_WithoutTrack_UnknownLogType_Returns404()
    {
        await using AuthTest api = new();
        await SignInAsync(api, "ada@example.com");

        using HttpResponseMessage response = await api.Client.GetAsync(
            $"/api/v1/entries?logTypeId={Guid.CreateVersion7()}&from=2026-11-01&to=2026-11-30");

        response.StatusCode.Should().Be(HttpStatusCode.NotFound);
        (await AuthTest.ReadAsync(response)).GetProperty("error").GetString().Should().Be("log_type_not_found");
    }

    [Fact]
    public async Task ListEntries_UnknownTrack_Returns404()
    {
        await using AuthTest api = new();
        await SignInAsync(api, "ada@example.com");

        using HttpResponseMessage response = await api.Client.GetAsync(
            $"/api/v1/entries?trackId={Guid.CreateVersion7()}&from=2026-11-01&to=2026-11-30");

        response.StatusCode.Should().Be(HttpStatusCode.NotFound);
        (await AuthTest.ReadAsync(response)).GetProperty("error").GetString().Should().Be("track_not_found");
    }

    [Fact]
    public async Task ListEntries_LogTypeOnAnotherTrack_Returns422()
    {
        await using AuthTest api = new();
        await SignInAsync(api, "ada@example.com");
        Guid mine = await DefaultTrackIdAsync(api);
        Guid health = await CreateTrackAsync(api, "Health");
        Guid swim = await CreateLogTypeAsync(api, health, "Swim");

        using HttpResponseMessage response = await api.Client.GetAsync(
            $"/api/v1/entries?trackId={mine}&logTypeId={swim}&from=2026-11-01&to=2026-11-30");

        response.StatusCode.Should().Be(HttpStatusCode.UnprocessableEntity);
        (await AuthTest.ReadAsync(response)).GetProperty("error").GetString().Should().Be("different_track");
    }

    [Fact]
    public async Task ListEntries_Anonymous_Returns401()
    {
        await using AuthTest api = new();

        using HttpResponseMessage response = await api.Client.GetAsync(
            $"/api/v1/entries?trackId={Guid.CreateVersion7()}&from=2026-11-01&to=2026-11-30");

        response.StatusCode.Should().Be(HttpStatusCode.Unauthorized);
    }

    [Fact]
    public async Task CreateEntry_NoteAndDates_TrimsBlankAndAllowsPastAndFuture()
    {
        await using AuthTest api = new();
        await SignInAsync(api, "ada@example.com");
        Guid trackId = await DefaultTrackIdAsync(api);
        Guid run = await CreateLogTypeAsync(api, trackId, "Run");

        using HttpResponseMessage noted = await PostAsync(api, "/api/v1/entries", new { logTypeId = run, date = "2026-11-02", note = "  easy pace  " });
        using HttpResponseMessage blank = await PostAsync(api, "/api/v1/entries", new { logTypeId = run, date = "2020-01-01", note = "   " });
        using HttpResponseMessage future = await PostAsync(api, "/api/v1/entries", new { logTypeId = run, date = "2030-12-31" });

        noted.StatusCode.Should().Be(HttpStatusCode.Created);
        noted.Headers.Location.Should().NotBeNull();
        JsonElement body = await AuthTest.ReadAsync(noted);
        body.GetProperty("note").GetString().Should().Be("easy pace");
        body.GetProperty("date").GetString().Should().Be("2026-11-02");
        body.GetProperty("logTypeId").GetGuid().Should().Be(run);
        body.GetProperty("trackId").GetGuid().Should().Be(trackId);
        body.GetProperty("id").GetGuid().Version.Should().Be(7);
        blank.StatusCode.Should().Be(HttpStatusCode.Created);
        (await AuthTest.ReadAsync(blank)).GetProperty("note").ValueKind.Should().Be(JsonValueKind.Null);
        future.StatusCode.Should().Be(HttpStatusCode.Created);
        (await AuthTest.ReadAsync(future)).GetProperty("date").GetString().Should().Be("2030-12-31");

        JsonElement track = await ReadAsync(api, $"/api/v1/tracks/{trackId}");
        track.GetProperty("entryCount").GetInt32().Should().Be(3);
        JsonElement logTypes = await ReadAsync(api, $"/api/v1/tracks/{trackId}/log-types");
        logTypes[0].GetProperty("entryCount").GetInt32().Should().Be(3);
    }

    [Fact]
    public async Task CreateEntry_NoteTooLong_Returns400()
    {
        await using AuthTest api = new();
        await SignInAsync(api, "ada@example.com");
        Guid trackId = await DefaultTrackIdAsync(api);
        Guid run = await CreateLogTypeAsync(api, trackId, "Run");

        using HttpResponseMessage response = await PostAsync(
            api,
            "/api/v1/entries",
            new { logTypeId = run, date = "2026-11-02", note = new string('a', 281) });

        response.StatusCode.Should().Be(HttpStatusCode.BadRequest);
    }

    [Fact]
    public async Task CreateEntry_UnknownLogType_Returns404()
    {
        await using AuthTest api = new();
        await SignInAsync(api, "ada@example.com");

        using HttpResponseMessage response = await PostAsync(
            api,
            "/api/v1/entries",
            new { logTypeId = Guid.CreateVersion7(), date = "2026-11-02" });

        response.StatusCode.Should().Be(HttpStatusCode.NotFound);
        (await AuthTest.ReadAsync(response)).GetProperty("error").GetString().Should().Be("log_type_not_found");
    }

    [Fact]
    public async Task CreateEntry_MissingDate_Returns400()
    {
        await using AuthTest api = new();
        await SignInAsync(api, "ada@example.com");
        Guid trackId = await DefaultTrackIdAsync(api);
        Guid run = await CreateLogTypeAsync(api, trackId, "Run");

        using HttpResponseMessage response = await PostAsync(api, "/api/v1/entries", new { logTypeId = run });

        response.StatusCode.Should().Be(HttpStatusCode.BadRequest);
    }

    [Fact]
    public async Task CreateEntry_Anonymous_Returns401()
    {
        await using AuthTest api = new();

        using HttpResponseMessage response = await PostAsync(
            api,
            "/api/v1/entries",
            new { logTypeId = Guid.CreateVersion7(), date = "2026-11-02" });

        response.StatusCode.Should().Be(HttpStatusCode.Unauthorized);
    }

    [Fact]
    public async Task GetEntry_Own_ReturnsIt()
    {
        await using AuthTest api = new();
        await SignInAsync(api, "ada@example.com");
        Guid trackId = await DefaultTrackIdAsync(api);
        Guid run = await CreateLogTypeAsync(api, trackId, "Run");
        Guid entryId = await CreateEntryAsync(api, run, "2026-11-02", "easy");

        using HttpResponseMessage response = await api.Client.GetAsync($"/api/v1/entries/{entryId}");

        response.StatusCode.Should().Be(HttpStatusCode.OK);
        JsonElement body = await AuthTest.ReadAsync(response);
        body.GetProperty("id").GetGuid().Should().Be(entryId);
        body.GetProperty("note").GetString().Should().Be("easy");
        body.GetProperty("createdAt").GetDateTimeOffset().Offset.Should().Be(TimeSpan.Zero);
    }

    [Fact]
    public async Task GetEntry_Missing_Returns404()
    {
        await using AuthTest api = new();
        await SignInAsync(api, "ada@example.com");

        using HttpResponseMessage response = await api.Client.GetAsync($"/api/v1/entries/{Guid.CreateVersion7()}");

        response.StatusCode.Should().Be(HttpStatusCode.NotFound);
        (await AuthTest.ReadAsync(response)).GetProperty("error").GetString().Should().Be("entry_not_found");
    }

    [Fact]
    public async Task UpdateEntry_DateNoteAndLogType_UpdatesAndClearingNoteKeepsTheDate()
    {
        await using AuthTest api = new();
        await SignInAsync(api, "ada@example.com");
        Guid trackId = await DefaultTrackIdAsync(api);
        Guid run = await CreateLogTypeAsync(api, trackId, "Run");
        Guid walk = await CreateLogTypeAsync(api, trackId, "Walk");
        Guid entryId = await CreateEntryAsync(api, run, "2026-11-02", "easy");

        using HttpResponseMessage moved = await PatchAsync(
            api,
            $"/api/v1/entries/{entryId}",
            new { date = "2026-11-05", logTypeId = walk });
        moved.StatusCode.Should().Be(HttpStatusCode.OK);
        JsonElement movedBody = await AuthTest.ReadAsync(moved);
        movedBody.GetProperty("date").GetString().Should().Be("2026-11-05");
        movedBody.GetProperty("logTypeId").GetGuid().Should().Be(walk);
        movedBody.GetProperty("note").GetString().Should().Be("easy");

        using HttpResponseMessage cleared = await PatchAsync(api, $"/api/v1/entries/{entryId}", new { note = "" });
        cleared.StatusCode.Should().Be(HttpStatusCode.OK);
        JsonElement clearedBody = await AuthTest.ReadAsync(cleared);
        clearedBody.GetProperty("note").ValueKind.Should().Be(JsonValueKind.Null);
        clearedBody.GetProperty("date").GetString().Should().Be("2026-11-05");
        clearedBody.GetProperty("logTypeId").GetGuid().Should().Be(walk);

        using HttpResponseMessage again = await PatchAsync(api, $"/api/v1/entries/{entryId}", new { note = "back" });
        again.StatusCode.Should().Be(HttpStatusCode.OK);
        using HttpResponseMessage nulled = await PatchAsync(api, $"/api/v1/entries/{entryId}", new { note = (string?)null });
        nulled.StatusCode.Should().Be(HttpStatusCode.OK);
        JsonElement nulledBody = await AuthTest.ReadAsync(nulled);
        nulledBody.GetProperty("note").ValueKind.Should().Be(JsonValueKind.Null);
        nulledBody.GetProperty("date").GetString().Should().Be("2026-11-05");
    }

    [Fact]
    public async Task UpdateEntry_OtherTrack_Returns422()
    {
        await using AuthTest api = new();
        await SignInAsync(api, "ada@example.com");
        Guid mine = await DefaultTrackIdAsync(api);
        Guid run = await CreateLogTypeAsync(api, mine, "Run");
        Guid health = await CreateTrackAsync(api, "Health");
        Guid swim = await CreateLogTypeAsync(api, health, "Swim");
        Guid entryId = await CreateEntryAsync(api, run, "2026-11-02", "easy");

        using HttpResponseMessage response = await PatchAsync(api, $"/api/v1/entries/{entryId}", new { logTypeId = swim });

        response.StatusCode.Should().Be(HttpStatusCode.UnprocessableEntity);
        (await AuthTest.ReadAsync(response)).GetProperty("error").GetString().Should().Be("different_track");
        JsonElement stored = await ReadAsync(api, $"/api/v1/entries/{entryId}");
        stored.GetProperty("logTypeId").GetGuid().Should().Be(run);
        stored.GetProperty("note").GetString().Should().Be("easy");
    }

    [Fact]
    public async Task UpdateEntry_Missing_Returns404()
    {
        await using AuthTest api = new();
        await SignInAsync(api, "ada@example.com");

        using HttpResponseMessage response = await PatchAsync(
            api,
            $"/api/v1/entries/{Guid.CreateVersion7()}",
            new { note = "nope" });

        response.StatusCode.Should().Be(HttpStatusCode.NotFound);
        (await AuthTest.ReadAsync(response)).GetProperty("error").GetString().Should().Be("entry_not_found");
    }

    [Fact]
    public async Task UpdateEntry_NoteTooLong_Returns400()
    {
        await using AuthTest api = new();
        await SignInAsync(api, "ada@example.com");
        Guid trackId = await DefaultTrackIdAsync(api);
        Guid run = await CreateLogTypeAsync(api, trackId, "Run");
        Guid entryId = await CreateEntryAsync(api, run, "2026-11-02", "easy");

        using HttpResponseMessage response = await PatchAsync(
            api,
            $"/api/v1/entries/{entryId}",
            new { note = new string('a', 281) });

        response.StatusCode.Should().Be(HttpStatusCode.BadRequest);
        (await ReadAsync(api, $"/api/v1/entries/{entryId}")).GetProperty("note").GetString().Should().Be("easy");
    }

    [Fact]
    public async Task DeleteEntry_Own_RemovesItAndLowersTheCount()
    {
        await using AuthTest api = new();
        await SignInAsync(api, "ada@example.com");
        Guid trackId = await DefaultTrackIdAsync(api);
        Guid run = await CreateLogTypeAsync(api, trackId, "Run");
        Guid entryId = await CreateEntryAsync(api, run, "2026-11-02", "easy");

        using HttpResponseMessage response = await api.Client.DeleteAsync($"/api/v1/entries/{entryId}");

        response.StatusCode.Should().Be(HttpStatusCode.NoContent);
        (await api.Client.GetAsync($"/api/v1/entries/{entryId}")).StatusCode.Should().Be(HttpStatusCode.NotFound);
        (await ReadAsync(api, $"/api/v1/tracks/{trackId}")).GetProperty("entryCount").GetInt32().Should().Be(0);
    }

    [Fact]
    public async Task DeleteEntry_Missing_Returns404()
    {
        await using AuthTest api = new();
        await SignInAsync(api, "ada@example.com");

        using HttpResponseMessage response = await api.Client.DeleteAsync($"/api/v1/entries/{Guid.CreateVersion7()}");

        response.StatusCode.Should().Be(HttpStatusCode.NotFound);
        (await AuthTest.ReadAsync(response)).GetProperty("error").GetString().Should().Be("entry_not_found");
    }

    [Fact]
    public async Task DeleteLogType_CascadesEntries()
    {
        await using AuthTest api = new();
        await SignInAsync(api, "ada@example.com");
        Guid trackId = await DefaultTrackIdAsync(api);
        Guid run = await CreateLogTypeAsync(api, trackId, "Run");
        Guid rest = await CreateLogTypeAsync(api, trackId, "Rest");
        await CreateEntryAsync(api, run, "2026-11-02", "easy");
        Guid kept = await CreateEntryAsync(api, rest, "2026-11-03", "sleep");

        using HttpResponseMessage response = await api.Client.DeleteAsync($"/api/v1/log-types/{run}");

        response.StatusCode.Should().Be(HttpStatusCode.NoContent);
        await using AsyncServiceScope scope = api.Factory.Services.CreateAsyncScope();
        YalaDbContext database = scope.ServiceProvider.GetRequiredService<YalaDbContext>();
        (await database.Entries.CountAsync(entry => entry.LogTypeId == run)).Should().Be(0);
        (await database.Entries.CountAsync(entry => entry.Id == kept)).Should().Be(1);
        (await ReadAsync(api, $"/api/v1/tracks/{trackId}")).GetProperty("entryCount").GetInt32().Should().Be(1);
    }

    [Fact]
    public async Task DeleteTrack_CascadesEntries()
    {
        await using AuthTest api = new();
        await SignInAsync(api, "ada@example.com");
        Guid health = await CreateTrackAsync(api, "Health");
        Guid run = await CreateLogTypeAsync(api, health, "Run");
        await CreateEntryAsync(api, run, "2026-11-02", "easy");

        using HttpResponseMessage response = await api.Client.DeleteAsync($"/api/v1/tracks/{health}");

        response.StatusCode.Should().Be(HttpStatusCode.NoContent);
        await using AsyncServiceScope scope = api.Factory.Services.CreateAsyncScope();
        YalaDbContext database = scope.ServiceProvider.GetRequiredService<YalaDbContext>();
        (await database.Entries.CountAsync(entry => entry.LogTypeId == run)).Should().Be(0);
        (await database.LogTypes.CountAsync(logType => logType.Id == run)).Should().Be(0);
    }

    [Fact]
    public async Task Entries_OtherUser_CannotReadOrChangeThem()
    {
        await using AuthTest api = new();
        string ada = await SignInAsync(api, "ada@example.com");
        Guid adaTrack = await DefaultTrackIdAsync(api);
        Guid adaRun = await CreateLogTypeAsync(api, adaTrack, "Run");
        Guid adaEntry = await CreateEntryAsync(api, adaRun, "2026-11-02", "easy");
        string bea = await SignInAsync(api, "bea@example.com");
        AuthTest.UseBearer(api.Client, bea);
        Guid beaTrack = await DefaultTrackIdAsync(api);

        (await api.Client.GetAsync($"/api/v1/entries?trackId={adaTrack}&from=2026-11-01&to=2026-11-30")).StatusCode
            .Should().Be(HttpStatusCode.NotFound);
        (await api.Client.GetAsync($"/api/v1/entries?trackId={beaTrack}&trackId={adaTrack}&from=2026-11-01&to=2026-11-30")).StatusCode
            .Should().Be(HttpStatusCode.NotFound);
        (await api.Client.GetAsync($"/api/v1/entries/{adaEntry}")).StatusCode.Should().Be(HttpStatusCode.NotFound);
        (await PatchAsync(api, $"/api/v1/entries/{adaEntry}", new { note = "stolen" })).StatusCode.Should().Be(HttpStatusCode.NotFound);
        (await api.Client.DeleteAsync($"/api/v1/entries/{adaEntry}")).StatusCode.Should().Be(HttpStatusCode.NotFound);
        (await PostAsync(api, "/api/v1/entries", new { logTypeId = adaRun, date = "2026-11-04", note = "stolen" })).StatusCode
            .Should().Be(HttpStatusCode.NotFound);
        Notes(await ReadAsync(api, $"/api/v1/entries?trackId={beaTrack}&from=2026-11-01&to=2026-11-30")).Should().BeEmpty();
        Notes(await ReadAsync(api, "/api/v1/entries?from=2026-11-01&to=2026-11-30")).Should().BeEmpty();
        (await api.Client.GetAsync($"/api/v1/entries?logTypeId={adaRun}&from=2026-11-01&to=2026-11-30")).StatusCode
            .Should().Be(HttpStatusCode.NotFound);

        AuthTest.UseBearer(api.Client, ada);
        JsonElement stored = await ReadAsync(api, $"/api/v1/entries/{adaEntry}");
        stored.GetProperty("note").GetString().Should().Be("easy");
        Notes(await ReadAsync(api, $"/api/v1/entries?trackId={adaTrack}&from=2026-11-01&to=2026-11-30")).Should().Equal("easy");
        JsonElement allTracks = await ReadAsync(api, "/api/v1/entries?from=2026-11-01&to=2026-11-30");
        Notes(allTracks).Should().Equal("easy");
        allTracks[0].GetProperty("trackId").GetGuid().Should().Be(adaTrack);
    }

    [Fact]
    public async Task OpenApi_ListsEntryPaths()
    {
        await using AuthTest api = new();
        await SignInAsync(api, "ada@example.com");

        using HttpResponseMessage response = await api.Client.GetAsync("/openapi/v1.json");

        response.StatusCode.Should().Be(HttpStatusCode.OK);
        string document = await response.Content.ReadAsStringAsync();
        document.Should().Contain("/api/v1/entries");
        document.Should().Contain("/api/v1/entries/{id}");
        document.Should().Contain("logTypeId");
        document.Should().Contain("\"date\"");
        document.Should().Contain("\"note\"");
        document.Should().Contain("Omit it to list every track of the signed-in user.");
        document.Should().Contain("Repeat it to combine those tracks.");
        document.Should().Contain("Omit from and to with logTypeId");

        using JsonDocument parsed = JsonDocument.Parse(document);
        JsonElement list = parsed.RootElement.GetProperty("paths").GetProperty("/api/v1/entries").GetProperty("get");
        JsonElement trackId = QueryParameter(list, "trackId");
        IsRequired(trackId).Should().BeFalse();
        trackId.GetProperty("schema").GetProperty("type").GetString().Should().Be("array");
        IsRequired(QueryParameter(list, "from")).Should().BeFalse();
        IsRequired(QueryParameter(list, "to")).Should().BeFalse();
        IsRequired(QueryParameter(list, "logTypeId")).Should().BeFalse();
    }

    private static JsonElement QueryParameter(JsonElement operation, string name)
    {
        return operation.GetProperty("parameters").EnumerateArray().Single(parameter =>
            string.Equals(parameter.GetProperty("name").GetString(), name, StringComparison.OrdinalIgnoreCase));
    }

    private static bool IsRequired(JsonElement parameter)
    {
        return parameter.TryGetProperty("required", out JsonElement required) && required.ValueKind == JsonValueKind.True;
    }

    private static List<string?> Notes(JsonElement entries)
    {
        return entries.EnumerateArray().Select(entry => entry.GetProperty("note").GetString()).ToList();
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
        using HttpResponseMessage response = await PostAsync(api, "/api/v1/tracks", new { name });
        response.StatusCode.Should().Be(HttpStatusCode.Created);
        return (await AuthTest.ReadAsync(response)).GetProperty("id").GetGuid();
    }

    private static async Task<Guid> CreateLogTypeAsync(AuthTest api, Guid trackId, string name)
    {
        using HttpResponseMessage response = await PostAsync(api, $"/api/v1/tracks/{trackId}/log-types", new { name, color = "sage" });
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
}

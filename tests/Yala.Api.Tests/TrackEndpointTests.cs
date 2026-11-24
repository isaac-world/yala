using System.Net;
using System.Net.Http.Json;
using System.Text.Json;

using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

using Yala.Api.Tests.Support;
using Yala.Domain.Tracks;
using Yala.Infrastructure.Persistence;

namespace Yala.Api.Tests;

public sealed class TrackEndpointTests
{
    private static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web);

    [Fact]
    public async Task ListTracks_SignedIn_ReturnsTheDefaultTrack()
    {
        await using AuthTest api = new();
        await SignInAsync(api, "ada@example.com");

        using HttpResponseMessage response = await api.Client.GetAsync("/api/v1/tracks");

        response.StatusCode.Should().Be(HttpStatusCode.OK);
        JsonElement body = await AuthTest.ReadAsync(response);
        body.GetArrayLength().Should().Be(1);
        body[0].GetProperty("name").GetString().Should().Be("My Track");
        body[0].GetProperty("isDefault").GetBoolean().Should().BeTrue();
        body[0].GetProperty("position").GetInt32().Should().Be(0);
        body[0].GetProperty("logTypeCount").GetInt32().Should().Be(0);
        body[0].GetProperty("entryCount").GetInt32().Should().Be(0);
    }

    [Fact]
    public async Task ListTracks_Anonymous_Returns401()
    {
        await using AuthTest api = new();

        using HttpResponseMessage response = await api.Client.GetAsync("/api/v1/tracks");

        response.StatusCode.Should().Be(HttpStatusCode.Unauthorized);
    }

    [Fact]
    public async Task CreateTrack_ValidName_AppendsItLast()
    {
        await using AuthTest api = new();
        await SignInAsync(api, "ada@example.com");

        using HttpResponseMessage response = await PostAsync(api, "/api/v1/tracks", new { name = "  Health  " });

        response.StatusCode.Should().Be(HttpStatusCode.Created);
        response.Headers.Location.Should().NotBeNull();
        JsonElement body = await AuthTest.ReadAsync(response);
        body.GetProperty("name").GetString().Should().Be("Health");
        body.GetProperty("position").GetInt32().Should().Be(1);
        body.GetProperty("isDefault").GetBoolean().Should().BeFalse();
        body.GetProperty("entryCount").GetInt32().Should().Be(0);
    }

    [Fact]
    public async Task CreateTrack_BlankName_Returns400()
    {
        await using AuthTest api = new();
        await SignInAsync(api, "ada@example.com");

        using HttpResponseMessage response = await PostAsync(api, "/api/v1/tracks", new { name = " " });

        response.StatusCode.Should().Be(HttpStatusCode.BadRequest);
    }

    [Fact]
    public async Task GetTrack_OwnTrack_ReturnsCounts()
    {
        await using AuthTest api = new();
        await SignInAsync(api, "ada@example.com");
        Guid trackId = await DefaultTrackIdAsync(api);
        await PostAsync(api, $"/api/v1/tracks/{trackId}/log-types", new { name = "Run", color = "sage", iconKind = "emoji", iconValue = "🏃" });

        using HttpResponseMessage response = await api.Client.GetAsync($"/api/v1/tracks/{trackId}");

        response.StatusCode.Should().Be(HttpStatusCode.OK);
        JsonElement body = await AuthTest.ReadAsync(response);
        body.GetProperty("logTypeCount").GetInt32().Should().Be(1);
        body.GetProperty("entryCount").GetInt32().Should().Be(0);
    }

    [Fact]
    public async Task GetTrack_Missing_Returns404()
    {
        await using AuthTest api = new();
        await SignInAsync(api, "ada@example.com");

        using HttpResponseMessage response = await api.Client.GetAsync($"/api/v1/tracks/{Guid.CreateVersion7()}");

        response.StatusCode.Should().Be(HttpStatusCode.NotFound);
        (await AuthTest.ReadAsync(response)).GetProperty("error").GetString().Should().Be("track_not_found");
    }

    [Fact]
    public async Task UpdateTrack_MakeDefault_UnsetsThePreviousInOneResponse()
    {
        await using AuthTest api = new();
        await SignInAsync(api, "ada@example.com");
        Guid healthId = await CreateTrackAsync(api, "Health");

        using HttpResponseMessage response = await PatchAsync(api, $"/api/v1/tracks/{healthId}", new { name = "Body", isDefault = true });

        response.StatusCode.Should().Be(HttpStatusCode.OK);
        JsonElement body = await AuthTest.ReadAsync(response);
        body.GetProperty("name").GetString().Should().Be("Body");
        body.GetProperty("isDefault").GetBoolean().Should().BeTrue();
        JsonElement list = await ReadAsync(api, "/api/v1/tracks");
        list.EnumerateArray().Count(track => track.GetProperty("isDefault").GetBoolean()).Should().Be(1);
    }

    [Fact]
    public async Task UpdateTrack_ClearDefault_Returns422()
    {
        await using AuthTest api = new();
        await SignInAsync(api, "ada@example.com");
        Guid trackId = await DefaultTrackIdAsync(api);

        using HttpResponseMessage response = await PatchAsync(api, $"/api/v1/tracks/{trackId}", new { isDefault = false });

        response.StatusCode.Should().Be(HttpStatusCode.UnprocessableEntity);
        (await AuthTest.ReadAsync(response)).GetProperty("error").GetString().Should().Be("default_required");
    }

    [Fact]
    public async Task DeleteTrack_OnlyTrack_Returns409()
    {
        await using AuthTest api = new();
        await SignInAsync(api, "ada@example.com");
        Guid trackId = await DefaultTrackIdAsync(api);

        using HttpResponseMessage response = await api.Client.DeleteAsync($"/api/v1/tracks/{trackId}");

        response.StatusCode.Should().Be(HttpStatusCode.Conflict);
        (await AuthTest.ReadAsync(response)).GetProperty("error").GetString().Should().Be("only_track");
    }

    [Fact]
    public async Task DeleteTrack_Default_PromotesTheNextAndCascadesLogTypes()
    {
        await using AuthTest api = new();
        await SignInAsync(api, "ada@example.com");
        Guid mine = await DefaultTrackIdAsync(api);
        Guid health = await CreateTrackAsync(api, "Health");
        Guid workout = await CreateTrackAsync(api, "Workout");
        await PostAsync(api, $"/api/v1/tracks/{health}/log-types", new { name = "Run", color = "sage" });
        await PatchAsync(api, $"/api/v1/tracks/{health}", new { isDefault = true });

        using HttpResponseMessage response = await api.Client.DeleteAsync($"/api/v1/tracks/{health}");

        response.StatusCode.Should().Be(HttpStatusCode.NoContent);
        JsonElement list = await ReadAsync(api, "/api/v1/tracks");
        JsonElement promoted = list.EnumerateArray().Single(track => track.GetProperty("id").GetGuid() == workout);
        promoted.GetProperty("isDefault").GetBoolean().Should().BeTrue();
        list.EnumerateArray().Single(track => track.GetProperty("id").GetGuid() == mine).GetProperty("isDefault").GetBoolean().Should().BeFalse();
        await using AsyncServiceScope scope = api.Factory.Services.CreateAsyncScope();
        YalaDbContext database = scope.ServiceProvider.GetRequiredService<YalaDbContext>();
        (await database.LogTypes.CountAsync(logType => logType.TrackId == health)).Should().Be(0);
        (await database.Tracks.CountAsync(track => track.IsDefault)).Should().Be(1);
    }

    [Fact]
    public async Task ReorderTracks_Permutation_SavesTheOrder()
    {
        await using AuthTest api = new();
        await SignInAsync(api, "ada@example.com");
        Guid mine = await DefaultTrackIdAsync(api);
        Guid health = await CreateTrackAsync(api, "Health");

        using HttpResponseMessage response = await PutAsync(api, "/api/v1/tracks/order", new { trackIds = new[] { health, mine } });

        response.StatusCode.Should().Be(HttpStatusCode.OK);
        JsonElement body = await AuthTest.ReadAsync(response);
        body[0].GetProperty("id").GetGuid().Should().Be(health);
        body[0].GetProperty("position").GetInt32().Should().Be(0);
        body[1].GetProperty("id").GetGuid().Should().Be(mine);
        body[1].GetProperty("position").GetInt32().Should().Be(1);
    }

    [Fact]
    public async Task ReorderTracks_MissingTrack_Returns422()
    {
        await using AuthTest api = new();
        await SignInAsync(api, "ada@example.com");
        Guid mine = await DefaultTrackIdAsync(api);
        await CreateTrackAsync(api, "Health");

        using HttpResponseMessage response = await PutAsync(api, "/api/v1/tracks/order", new { trackIds = new[] { mine } });

        response.StatusCode.Should().Be(HttpStatusCode.UnprocessableEntity);
        (await AuthTest.ReadAsync(response)).GetProperty("error").GetString().Should().Be("invalid_track_order");
    }

    [Fact]
    public async Task ListLogTypes_OwnTrack_ReturnsThemInOrderWithEntryCounts()
    {
        await using AuthTest api = new();
        await SignInAsync(api, "ada@example.com");
        Guid trackId = await DefaultTrackIdAsync(api);
        await PostAsync(api, $"/api/v1/tracks/{trackId}/log-types", new { name = "Run", iconKind = "emoji", iconValue = "🏃" });
        await PostAsync(api, $"/api/v1/tracks/{trackId}/log-types", new { name = "Meds", color = "lilac", iconKind = "text", iconValue = "Rx" });

        using HttpResponseMessage response = await api.Client.GetAsync($"/api/v1/tracks/{trackId}/log-types");

        response.StatusCode.Should().Be(HttpStatusCode.OK);
        JsonElement body = await AuthTest.ReadAsync(response);
        body.GetArrayLength().Should().Be(2);
        body[0].GetProperty("name").GetString().Should().Be("Run");
        body[0].GetProperty("color").GetString().Should().Be("sage");
        body[0].GetProperty("iconKind").GetString().Should().Be("emoji");
        body[0].GetProperty("iconValue").GetString().Should().Be("🏃");
        body[0].GetProperty("entryCount").GetInt32().Should().Be(0);
        body[1].GetProperty("name").GetString().Should().Be("Meds");
        body[1].GetProperty("iconKind").GetString().Should().Be("text");
        body[1].GetProperty("entryCount").GetInt32().Should().Be(0);
    }

    [Fact]
    public async Task ListLogTypes_MissingTrack_Returns404()
    {
        await using AuthTest api = new();
        await SignInAsync(api, "ada@example.com");

        using HttpResponseMessage response = await api.Client.GetAsync($"/api/v1/tracks/{Guid.CreateVersion7()}/log-types");

        response.StatusCode.Should().Be(HttpStatusCode.NotFound);
    }

    [Fact]
    public async Task CreateLogType_UnknownColor_Returns422()
    {
        await using AuthTest api = new();
        await SignInAsync(api, "ada@example.com");
        Guid trackId = await DefaultTrackIdAsync(api);

        using HttpResponseMessage response = await PostAsync(
            api,
            $"/api/v1/tracks/{trackId}/log-types",
            new { name = "Run", color = "puce" });

        response.StatusCode.Should().Be(HttpStatusCode.UnprocessableEntity);
        (await AuthTest.ReadAsync(response)).GetProperty("error").GetString().Should().Be("invalid_log_type_color");
    }

    [Fact]
    public async Task ReorderLogTypes_Permutation_SavesTheOrder()
    {
        await using AuthTest api = new();
        await SignInAsync(api, "ada@example.com");
        Guid trackId = await DefaultTrackIdAsync(api);
        Guid run = await CreateLogTypeAsync(api, trackId, "Run", "sage");
        Guid meds = await CreateLogTypeAsync(api, trackId, "Meds", "lilac");

        using HttpResponseMessage response = await PutAsync(
            api,
            $"/api/v1/tracks/{trackId}/log-types/order",
            new { logTypeIds = new[] { meds, run } });

        response.StatusCode.Should().Be(HttpStatusCode.OK);
        JsonElement body = await AuthTest.ReadAsync(response);
        body[0].GetProperty("id").GetGuid().Should().Be(meds);
        body[1].GetProperty("id").GetGuid().Should().Be(run);
    }

    [Fact]
    public async Task ReorderLogTypes_Duplicate_Returns422()
    {
        await using AuthTest api = new();
        await SignInAsync(api, "ada@example.com");
        Guid trackId = await DefaultTrackIdAsync(api);
        Guid run = await CreateLogTypeAsync(api, trackId, "Run", "sage");

        using HttpResponseMessage response = await PutAsync(
            api,
            $"/api/v1/tracks/{trackId}/log-types/order",
            new { logTypeIds = new[] { run, run } });

        response.StatusCode.Should().Be(HttpStatusCode.UnprocessableEntity);
        (await AuthTest.ReadAsync(response)).GetProperty("error").GetString().Should().Be("invalid_log_type_order");
    }

    [Fact]
    public async Task UpdateLogType_ColorAndIcon_Updates()
    {
        await using AuthTest api = new();
        await SignInAsync(api, "ada@example.com");
        Guid trackId = await DefaultTrackIdAsync(api);
        Guid logTypeId = await CreateLogTypeAsync(api, trackId, "Run", "Sage");

        using HttpResponseMessage response = await PatchAsync(
            api,
            $"/api/v1/log-types/{logTypeId}",
            new { name = "Walk", color = "rose", iconKind = "none" });

        response.StatusCode.Should().Be(HttpStatusCode.OK);
        JsonElement body = await AuthTest.ReadAsync(response);
        body.GetProperty("name").GetString().Should().Be("Walk");
        body.GetProperty("color").GetString().Should().Be("rose");
        body.GetProperty("iconKind").GetString().Should().Be("none");
        body.GetProperty("iconValue").ValueKind.Should().Be(JsonValueKind.Null);
        body.GetProperty("entryCount").GetInt32().Should().Be(0);
        await using AsyncServiceScope scope = api.Factory.Services.CreateAsyncScope();
        YalaDbContext database = scope.ServiceProvider.GetRequiredService<YalaDbContext>();
        LogType stored = await database.LogTypes.SingleAsync(logType => logType.Id == logTypeId);
        stored.Color.Key.Should().Be("rose");
        stored.IconKind.Should().Be(IconKind.None);
    }

    [Fact]
    public async Task UpdateLogType_InvalidIcon_Returns422()
    {
        await using AuthTest api = new();
        await SignInAsync(api, "ada@example.com");
        Guid trackId = await DefaultTrackIdAsync(api);
        Guid logTypeId = await CreateLogTypeAsync(api, trackId, "Run", "sage");

        using HttpResponseMessage response = await PatchAsync(
            api,
            $"/api/v1/log-types/{logTypeId}",
            new { iconKind = "text", iconValue = "ABC" });

        response.StatusCode.Should().Be(HttpStatusCode.UnprocessableEntity);
        (await AuthTest.ReadAsync(response)).GetProperty("error").GetString().Should().Be("invalid_log_type_icon");
    }

    [Fact]
    public async Task DeleteLogType_OwnType_RemovesIt()
    {
        await using AuthTest api = new();
        await SignInAsync(api, "ada@example.com");
        Guid trackId = await DefaultTrackIdAsync(api);
        Guid logTypeId = await CreateLogTypeAsync(api, trackId, "Run", "sage");

        using HttpResponseMessage response = await api.Client.DeleteAsync($"/api/v1/log-types/{logTypeId}");

        response.StatusCode.Should().Be(HttpStatusCode.NoContent);
        JsonElement list = await ReadAsync(api, $"/api/v1/tracks/{trackId}/log-types");
        list.GetArrayLength().Should().Be(0);
    }

    [Fact]
    public async Task DeleteLogType_Missing_Returns404()
    {
        await using AuthTest api = new();
        await SignInAsync(api, "ada@example.com");

        using HttpResponseMessage response = await api.Client.DeleteAsync($"/api/v1/log-types/{Guid.CreateVersion7()}");

        response.StatusCode.Should().Be(HttpStatusCode.NotFound);
        (await AuthTest.ReadAsync(response)).GetProperty("error").GetString().Should().Be("log_type_not_found");
    }

    [Fact]
    public async Task Tracks_OtherUser_CannotReadOrChangeThem()
    {
        await using AuthTest api = new();
        string ada = await SignInAsync(api, "ada@example.com");
        Guid adaTrack = await DefaultTrackIdAsync(api);
        Guid adaHealth = await CreateTrackAsync(api, "Health");
        Guid adaLogType = await CreateLogTypeAsync(api, adaTrack, "Run", "sage");
        string bea = await SignInAsync(api, "bea@example.com");
        AuthTest.UseBearer(api.Client, bea);

        (await api.Client.GetAsync($"/api/v1/tracks/{adaTrack}")).StatusCode.Should().Be(HttpStatusCode.NotFound);
        (await PatchAsync(api, $"/api/v1/tracks/{adaHealth}", new { name = "Stolen" })).StatusCode.Should().Be(HttpStatusCode.NotFound);
        (await api.Client.DeleteAsync($"/api/v1/tracks/{adaHealth}")).StatusCode.Should().Be(HttpStatusCode.NotFound);
        (await api.Client.GetAsync($"/api/v1/tracks/{adaTrack}/log-types")).StatusCode.Should().Be(HttpStatusCode.NotFound);
        (await PostAsync(api, $"/api/v1/tracks/{adaTrack}/log-types", new { name = "Stolen" })).StatusCode.Should().Be(HttpStatusCode.NotFound);
        (await PutAsync(api, $"/api/v1/tracks/{adaTrack}/log-types/order", new { logTypeIds = new[] { adaLogType } })).StatusCode.Should().Be(HttpStatusCode.NotFound);
        (await PatchAsync(api, $"/api/v1/log-types/{adaLogType}", new { name = "Stolen" })).StatusCode.Should().Be(HttpStatusCode.NotFound);
        (await api.Client.DeleteAsync($"/api/v1/log-types/{adaLogType}")).StatusCode.Should().Be(HttpStatusCode.NotFound);
        JsonElement beaTracks = await ReadAsync(api, "/api/v1/tracks");
        beaTracks.GetArrayLength().Should().Be(1);
        beaTracks[0].GetProperty("id").GetGuid().Should().NotBe(adaTrack);

        AuthTest.UseBearer(api.Client, ada);
        JsonElement adaTracks = await ReadAsync(api, "/api/v1/tracks");
        adaTracks.EnumerateArray().Select(track => track.GetProperty("name").GetString()).Should().Equal("My Track", "Health");
        JsonElement adaTypes = await ReadAsync(api, $"/api/v1/tracks/{adaTrack}/log-types");
        adaTypes.GetArrayLength().Should().Be(1);
        adaTypes[0].GetProperty("name").GetString().Should().Be("Run");
    }

    [Fact]
    public async Task OpenApi_SignedIn_ListsTrackAndLogTypePaths()
    {
        await using AuthTest api = new();
        await SignInAsync(api, "ada@example.com");

        using HttpResponseMessage response = await api.Client.GetAsync("/openapi/v1.json");

        response.StatusCode.Should().Be(HttpStatusCode.OK);
        string document = await response.Content.ReadAsStringAsync();
        document.Should().Contain("/api/v1/tracks");
        document.Should().Contain("/api/v1/tracks/order");
        document.Should().Contain("/api/v1/tracks/{id}");
        document.Should().Contain("/api/v1/tracks/{id}/log-types");
        document.Should().Contain("/api/v1/tracks/{id}/log-types/order");
        document.Should().Contain("/api/v1/log-types/{id}");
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

    private static async Task<Guid> CreateLogTypeAsync(AuthTest api, Guid trackId, string name, string color)
    {
        using HttpResponseMessage response = await PostAsync(
            api,
            $"/api/v1/tracks/{trackId}/log-types",
            new { name, color });
        response.StatusCode.Should().Be(HttpStatusCode.Created);
        return (await AuthTest.ReadAsync(response)).GetProperty("id").GetGuid();
    }

    private static Task<HttpResponseMessage> PostAsync(AuthTest api, string path, object body)
    {
        return AuthTest.PostAsync(api.Client, path, body);
    }

    private static Task<HttpResponseMessage> PutAsync(AuthTest api, string path, object body)
    {
        return api.Client.PutAsJsonAsync(path, body, Json);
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
}

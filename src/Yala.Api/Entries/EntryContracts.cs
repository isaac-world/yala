using System.ComponentModel;
using System.Text.Json;
using System.Text.Json.Serialization;

using Microsoft.AspNetCore.Mvc;

namespace Yala.Api.Entries;

public sealed record CreateEntryRequest(Guid? LogTypeId, DateOnly? Date, string? Note);

public sealed record CreateEntryRangeRequest(
    [property: Description("Log type to log on each created day.")]
    Guid? LogTypeId,
    [property: Description("Inclusive start date, YYYY-MM-DD.")]
    DateOnly? Date,
    [property: Description("Inclusive end date, YYYY-MM-DD. Both ends are included. At most 366 days.")]
    DateOnly? EndDate,
    [property: Description("Optional note applied to every created day. Blank is no note. At most 280 characters.")]
    string? Note);

public sealed record CreateEntryRangeResponse(
    [property: Description("Shared by the created entries. Null when fewer than two entries were created.")]
    Guid? RangeId,
    [property: Description("The entries that were created, in date order.")]
    IReadOnlyList<EntryResponse> Created,
    int CreatedCount,
    int SkippedCount);

public sealed record ListEntriesRequest(
    [property: FromQuery(Name = "trackId")]
    [property: Description("Tracks to list. Repeat it to combine those tracks. Omit it to list every track of the signed-in user. One value keeps that track.")] Guid[]? TrackIds,
    [property: FromQuery(Name = "logTypeId")]
    [property: Description("Optional log type. It must belong to the signed-in user, and to trackId when that is set. Required when from and to are omitted.")] Guid? LogTypeId,
    [property: FromQuery(Name = "from")]
    [property: Description("Inclusive start date, YYYY-MM-DD. Required with to, unless logTypeId is set and both dates are omitted for that type's full history.")] DateOnly? From,
    [property: FromQuery(Name = "to")]
    [property: Description("Inclusive end date, YYYY-MM-DD. Required with from, unless logTypeId is set and both dates are omitted. When both dates are set, the range is at most 366 days.")] DateOnly? To);

[JsonConverter(typeof(UpdateEntryRequestJsonConverter))]
public sealed record UpdateEntryRequest
{
    public DateOnly? Date { get; init; }

    public string? Note { get; init; }

    public Guid? LogTypeId { get; init; }

    [JsonIgnore]
    public bool HasDate { get; init; }

    [JsonIgnore]
    public bool HasNote { get; init; }

    [JsonIgnore]
    public bool HasLogTypeId { get; init; }
}

public sealed record EntryResponse(
    Guid Id,
    Guid TrackId,
    Guid LogTypeId,
    DateOnly Date,
    string? Note,
    DateTimeOffset CreatedAt,
    DateTimeOffset UpdatedAt,
    [property: Description("Shared by entries logged as one range. Null when the entry stands alone.")]
    Guid? RangeId);

public sealed class UpdateEntryRequestJsonConverter : JsonConverter<UpdateEntryRequest>
{
    public override UpdateEntryRequest Read(ref Utf8JsonReader reader, Type typeToConvert, JsonSerializerOptions options)
    {
        if (reader.TokenType is JsonTokenType.Null)
        {
            throw new JsonException("A request body is required.");
        }

        using JsonDocument document = JsonDocument.ParseValue(ref reader);
        if (document.RootElement.ValueKind != JsonValueKind.Object)
        {
            throw new JsonException("A request body is required.");
        }

        bool hasDate = false;
        DateOnly? date = null;
        bool hasNote = false;
        string? note = null;
        bool hasLogTypeId = false;
        Guid? logTypeId = null;
        foreach (JsonProperty property in document.RootElement.EnumerateObject())
        {
            if (IsName(property.Name, nameof(UpdateEntryRequest.Date)))
            {
                if (property.Value.ValueKind == JsonValueKind.Null)
                {
                    continue;
                }

                if (property.Value.ValueKind != JsonValueKind.String)
                {
                    throw new JsonException("Date must be YYYY-MM-DD.");
                }

                hasDate = true;
                date = property.Value.Deserialize<DateOnly>(options);
            }
            else if (IsName(property.Name, nameof(UpdateEntryRequest.Note)))
            {
                if (property.Value.ValueKind == JsonValueKind.Null)
                {
                    hasNote = true;
                    note = null;
                    continue;
                }

                if (property.Value.ValueKind != JsonValueKind.String)
                {
                    throw new JsonException("Note must be text.");
                }

                hasNote = true;
                note = property.Value.GetString();
            }
            else if (IsName(property.Name, nameof(UpdateEntryRequest.LogTypeId)))
            {
                if (property.Value.ValueKind == JsonValueKind.Null)
                {
                    continue;
                }

                if (property.Value.ValueKind != JsonValueKind.String)
                {
                    throw new JsonException("Log type id must be a UUID.");
                }

                hasLogTypeId = true;
                logTypeId = property.Value.GetGuid();
            }
        }

        return new UpdateEntryRequest
        {
            Date = date,
            HasDate = hasDate,
            Note = note,
            HasNote = hasNote,
            LogTypeId = logTypeId,
            HasLogTypeId = hasLogTypeId,
        };
    }

    public override void Write(Utf8JsonWriter writer, UpdateEntryRequest value, JsonSerializerOptions options)
    {
        writer.WriteStartObject();
        if (value.HasDate && value.Date is DateOnly date)
        {
            writer.WritePropertyName(PropertyName(nameof(UpdateEntryRequest.Date), options));
            JsonSerializer.Serialize(writer, date, options);
        }

        if (value.HasNote)
        {
            writer.WritePropertyName(PropertyName(nameof(UpdateEntryRequest.Note), options));
            if (value.Note is null)
            {
                writer.WriteNullValue();
            }
            else
            {
                writer.WriteStringValue(value.Note);
            }
        }

        if (value.HasLogTypeId && value.LogTypeId is Guid logTypeId)
        {
            writer.WriteString(PropertyName(nameof(UpdateEntryRequest.LogTypeId), options), logTypeId);
        }

        writer.WriteEndObject();
    }

    private static bool IsName(string actual, string clrName)
    {
        return actual.Equals(clrName, StringComparison.OrdinalIgnoreCase);
    }

    private static string PropertyName(string clrName, JsonSerializerOptions options)
    {
        return options.PropertyNamingPolicy?.ConvertName(clrName) ?? clrName;
    }
}

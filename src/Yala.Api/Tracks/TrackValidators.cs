using FluentValidation;

using Yala.Domain.Tracks;

namespace Yala.Api.Tracks;

public sealed class CreateTrackRequestValidator : AbstractValidator<CreateTrackRequest>
{
    public CreateTrackRequestValidator()
    {
        RuleFor(request => request.Name)
            .Must(name => Track.NormalizeName(name).IsSuccess)
            .WithMessage("A track name must be 1 to 100 characters.");
    }
}

public sealed class UpdateTrackRequestValidator : AbstractValidator<UpdateTrackRequest>
{
    public UpdateTrackRequestValidator()
    {
        When(request => request.Name is not null, () =>
        {
            RuleFor(request => request.Name)
                .Must(name => Track.NormalizeName(name).IsSuccess)
                .WithMessage("A track name must be 1 to 100 characters.");
        });
    }
}

public sealed class ReorderTracksRequestValidator : AbstractValidator<ReorderTracksRequest>
{
    public ReorderTracksRequestValidator()
    {
        RuleFor(request => request.TrackIds)
            .Must(ids => ids is { Count: > 0 })
            .WithMessage("List every track exactly once.");
    }
}

public sealed class CreateLogTypeRequestValidator : AbstractValidator<CreateLogTypeRequest>
{
    public CreateLogTypeRequestValidator()
    {
        RuleFor(request => request.Name)
            .Must(name => LogType.NormalizeName(name).IsSuccess)
            .WithMessage("A log type name must be 1 to 100 characters.");
        When(request => !string.IsNullOrWhiteSpace(request.Color), () =>
        {
            RuleFor(request => request.Color)
                .MaximumLength(LogTypeColor.MaxLength)
                .WithMessage("Color must be a palette key.");
        });
        When(request => request.IconValue is not null, () =>
        {
            RuleFor(request => request.IconValue)
                .MaximumLength(LogTypeIcon.MaxValueLength)
                .WithMessage("Use no icon, one emoji, or one or two letters or digits.");
        });
    }
}

public sealed class UpdateLogTypeRequestValidator : AbstractValidator<UpdateLogTypeRequest>
{
    public UpdateLogTypeRequestValidator()
    {
        When(request => request.Name is not null, () =>
        {
            RuleFor(request => request.Name)
                .Must(name => LogType.NormalizeName(name).IsSuccess)
                .WithMessage("A log type name must be 1 to 100 characters.");
        });
        When(request => !string.IsNullOrWhiteSpace(request.Color), () =>
        {
            RuleFor(request => request.Color)
                .MaximumLength(LogTypeColor.MaxLength)
                .WithMessage("Color must be a palette key.");
        });
        When(request => request.IconValue is not null, () =>
        {
            RuleFor(request => request.IconValue)
                .MaximumLength(LogTypeIcon.MaxValueLength)
                .WithMessage("Use no icon, one emoji, or one or two letters or digits.");
        });
    }
}

public sealed class ReorderLogTypesRequestValidator : AbstractValidator<ReorderLogTypesRequest>
{
    public ReorderLogTypesRequestValidator()
    {
        RuleFor(request => request.LogTypeIds)
            .Must(ids => ids is { Count: > 0 })
            .WithMessage("List every log type of this track exactly once.");
    }
}

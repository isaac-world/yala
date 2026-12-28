using FluentValidation;

using Yala.Domain.Entries;

namespace Yala.Api.Entries;

public sealed class CreateEntryRequestValidator : AbstractValidator<CreateEntryRequest>
{
    public CreateEntryRequestValidator()
    {
        RuleFor(request => request.LogTypeId)
            .NotEmpty()
            .WithMessage("A log type is required.");
        RuleFor(request => request.Date)
            .NotNull()
            .WithMessage("A date is required.");
        When(request => !string.IsNullOrWhiteSpace(request.Note), () =>
        {
            RuleFor(request => request.Note)
                .Must(note => EntryNote.Create(note).IsSuccess)
                .WithMessage("A note must be at most 280 characters.");
        });
    }
}

public sealed class CreateEntryRangeRequestValidator : AbstractValidator<CreateEntryRangeRequest>
{
    public CreateEntryRangeRequestValidator()
    {
        RuleFor(request => request.LogTypeId)
            .NotEmpty()
            .WithMessage("A log type is required.");
        RuleFor(request => request.Date)
            .NotNull()
            .WithMessage("A date is required.");
        RuleFor(request => request.EndDate)
            .NotNull()
            .WithMessage("An end date is required.");
        When(request => !string.IsNullOrWhiteSpace(request.Note), () =>
        {
            RuleFor(request => request.Note)
                .Must(note => EntryNote.Create(note).IsSuccess)
                .WithMessage("A note must be at most 280 characters.");
        });
    }
}

public sealed class UpdateEntryRequestValidator : AbstractValidator<UpdateEntryRequest>
{
    public UpdateEntryRequestValidator()
    {
        When(request => request.HasDate, () =>
        {
            RuleFor(request => request.Date)
                .NotNull()
                .WithMessage("A date is required.");
        });
        When(request => request.HasNote && !string.IsNullOrWhiteSpace(request.Note), () =>
        {
            RuleFor(request => request.Note)
                .Must(note => EntryNote.Create(note).IsSuccess)
                .WithMessage("A note must be at most 280 characters.");
        });
        When(request => request.HasLogTypeId, () =>
        {
            RuleFor(request => request.LogTypeId)
                .NotEmpty()
                .WithMessage("A log type is required.");
        });
    }
}

public sealed class ListEntriesRequestValidator : AbstractValidator<ListEntriesRequest>
{
    public ListEntriesRequestValidator()
    {
        RuleForEach(request => request.TrackIds)
            .NotEmpty()
            .WithMessage("A track id must be a UUID.");
        When(request => request.From is null && request.To is null, () =>
        {
            RuleFor(request => request.LogTypeId)
                .NotEmpty()
                .WithMessage("A log type is required when from and to are omitted.");
        });
        When(request => request.From is not null || request.To is not null, () =>
        {
            RuleFor(request => request.From)
                .NotNull()
                .WithMessage("A start date is required.");
            RuleFor(request => request.To)
                .NotNull()
                .WithMessage("An end date is required.");
        });
    }
}

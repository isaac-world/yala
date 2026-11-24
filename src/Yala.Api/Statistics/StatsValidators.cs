using FluentValidation;

namespace Yala.Api.Statistics;

public sealed class GetStatsRequestValidator : AbstractValidator<GetStatsRequest>
{
    public GetStatsRequestValidator()
    {
        RuleFor(request => request.TrackId)
            .NotEmpty()
            .WithMessage("A track is required.");
    }
}

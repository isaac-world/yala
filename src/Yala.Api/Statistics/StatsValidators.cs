using FluentValidation;

namespace Yala.Api.Statistics;

public sealed class GetStatsRequestValidator : AbstractValidator<GetStatsRequest>
{
    public GetStatsRequestValidator()
    {
        // A missing today stays a 422 from the service, not a validation error.
        RuleForEach(request => request.TrackIds)
            .NotEmpty()
            .WithMessage("A track id must be a UUID.");
    }
}

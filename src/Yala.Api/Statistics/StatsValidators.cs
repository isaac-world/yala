using FluentValidation;

namespace Yala.Api.Statistics;

public sealed class GetStatsRequestValidator : AbstractValidator<GetStatsRequest>
{
    public GetStatsRequestValidator()
    {
        // trackId is optional. A missing today stays a 422 from the service, not a validation error.
    }
}

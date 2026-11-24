using FluentValidation;
using FluentValidation.Results;

using Yala.Application.Data;
using Yala.Domain.Common;

namespace Yala.Api.Data;

public sealed class ImportDocumentValidator : AbstractValidator<ExportDocument>
{
    public ImportDocumentValidator()
    {
        // The same rules run in the application service, so a document is accepted or rejected once.
        RuleFor(document => document).Custom((document, context) =>
        {
            Result<NormalizedExport> normalized = ExportDocuments.Normalize(document);
            if (normalized.IsFailure)
            {
                context.AddFailure(new ValidationFailure("body", normalized.Error.Message)
                {
                    ErrorCode = normalized.Error.Code,
                });
            }
        });
    }
}

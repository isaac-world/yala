using Yala.Domain.Common;

namespace Yala.Application.Data;

public interface IExportService
{
    Task<ExportDocument> ExportAsync(Guid userId, CancellationToken cancellationToken);

    Task<Result> ImportAsync(Guid userId, ExportDocument? document, CancellationToken cancellationToken);
}

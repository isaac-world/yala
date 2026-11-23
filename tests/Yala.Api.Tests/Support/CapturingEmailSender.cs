using Yala.Application.Auth;
using Yala.Domain.Common;

namespace Yala.Api.Tests.Support;

public sealed class CapturingEmailSender : IEmailSender
{
    public List<EmailMessage> Messages { get; } = [];

    public Result EnsureCanSend()
    {
        return Result.Success();
    }

    public Task<Result> SendAsync(EmailMessage message, CancellationToken cancellationToken)
    {
        Messages.Add(message);
        return Task.FromResult(Result.Success());
    }
}

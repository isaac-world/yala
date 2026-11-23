using System.Text.Json;

using FluentValidation;
using FluentValidation.Results;

namespace Yala.Api.Auth;

public sealed class ValidationFilter<T> : IEndpointFilter
    where T : class
{
    public async ValueTask<object?> InvokeAsync(EndpointFilterInvocationContext context, EndpointFilterDelegate next)
    {
        T? argument = null;
        foreach (object? candidate in context.Arguments)
        {
            if (candidate is T typed)
            {
                argument = typed;
                break;
            }
        }

        if (argument is null)
        {
            return Results.ValidationProblem(new Dictionary<string, string[]>
            {
                ["body"] = ["A request body is required."],
            });
        }

        IValidator<T> validator = context.HttpContext.RequestServices.GetRequiredService<IValidator<T>>();
        ValidationResult result = await validator.ValidateAsync(argument, context.HttpContext.RequestAborted);
        if (!result.IsValid)
        {
            Dictionary<string, string[]> errors = [];
            foreach (ValidationFailure failure in result.Errors)
            {
                string key = string.IsNullOrEmpty(failure.PropertyName)
                    ? "body"
                    : JsonNamingPolicy.CamelCase.ConvertName(failure.PropertyName);
                if (!errors.TryGetValue(key, out string[]? messages))
                {
                    errors[key] = [failure.ErrorMessage];
                    continue;
                }

                errors[key] = [.. messages, failure.ErrorMessage];
            }

            return Results.ValidationProblem(errors);
        }

        return await next(context);
    }
}

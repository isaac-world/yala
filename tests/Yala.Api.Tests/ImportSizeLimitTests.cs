using System.Text.Json;

using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Http.Features;

using Yala.Application.Data;

namespace Yala.Api.Tests;

public sealed class ImportSizeLimitTests
{
    [Fact]
    public async Task Invoke_ImportOverLimit_Returns413AndDoesNotContinue()
    {
        DefaultHttpContext context = new();
        context.Response.Body = new MemoryStream();
        context.Request.Method = HttpMethods.Post;
        context.Request.Path = "/api/v1/import";
        context.Request.ContentLength = ExportLimits.MaxImportBytes + 1;
        bool continued = false;

        await Yala.Api.Data.ImportSizeLimit.InvokeAsync(context, _ =>
        {
            continued = true;
            return Task.CompletedTask;
        });

        continued.Should().BeFalse();
        context.Response.StatusCode.Should().Be(StatusCodes.Status413PayloadTooLarge);
        context.Response.Body.Position = 0;
        JsonElement body = JsonDocument.Parse(context.Response.Body).RootElement;
        body.GetProperty("error").GetString().Should().Be("import_too_large");
        body.GetProperty("message").GetString().Should().Be(ExportLimits.TooLargeMessage);
    }

    [Fact]
    public async Task Invoke_ImportWithinLimit_RaisesTheBodyLimitAndContinues()
    {
        DefaultHttpContext context = new();
        context.Request.Method = HttpMethods.Post;
        context.Request.Path = "/api/v1/Import";
        context.Request.ContentLength = 128;
        LimitFeature feature = new();
        context.Features.Set<IHttpMaxRequestBodySizeFeature>(feature);
        bool continued = false;

        await Yala.Api.Data.ImportSizeLimit.InvokeAsync(context, _ =>
        {
            continued = true;
            return Task.CompletedTask;
        });

        continued.Should().BeTrue();
        feature.MaxRequestBodySize.Should().Be(ExportLimits.MaxImportBytes);
    }

    [Fact]
    public async Task Invoke_OtherRoute_LeavesTheLimitAlone()
    {
        DefaultHttpContext context = new();
        context.Request.Method = HttpMethods.Post;
        context.Request.Path = "/api/v1/auth/login";
        context.Request.ContentLength = ExportLimits.MaxImportBytes + 1;
        LimitFeature feature = new();
        context.Features.Set<IHttpMaxRequestBodySizeFeature>(feature);
        bool continued = false;

        await Yala.Api.Data.ImportSizeLimit.InvokeAsync(context, _ =>
        {
            continued = true;
            return Task.CompletedTask;
        });

        continued.Should().BeTrue();
        feature.MaxRequestBodySize.Should().Be(30_000_000);
    }

    private sealed class LimitFeature : IHttpMaxRequestBodySizeFeature
    {
        public bool IsReadOnly => false;

        public long? MaxRequestBodySize { get; set; } = 30_000_000;
    }
}

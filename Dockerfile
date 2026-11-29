# One image serves the API and the built web app.
# Alpine is the smallest official aspnet image that can drop privileges:
# a NAS bind mount needs PUID/PGID, which means chown of /data and then
# su-exec. The chiseled image has no shell and no chown, so it cannot do
# that without copying those tools back in. SQLite ships a musl build.
#
# The web bundle and the published app are portable. Build those stages on
# the runner's architecture. Only the runtime stage follows the target
# platform, so linux/arm64 does not emulate Node or the .NET SDK.

FROM --platform=$BUILDPLATFORM node:22-bookworm-slim AS web
WORKDIR /repo
COPY src/yala-web/package.json src/yala-web/package-lock.json src/yala-web/
COPY design/tokens.json design/tokens.json
RUN npm ci --prefix src/yala-web
COPY src/yala-web/ src/yala-web/
RUN npm run build --prefix src/yala-web

FROM --platform=$BUILDPLATFORM mcr.microsoft.com/dotnet/sdk:10.0 AS build
WORKDIR /src
COPY global.json Directory.Build.props Directory.Packages.props ./
COPY src/Yala.Domain/Yala.Domain.csproj src/Yala.Domain/
COPY src/Yala.Application/Yala.Application.csproj src/Yala.Application/
COPY src/Yala.Infrastructure/Yala.Infrastructure.csproj src/Yala.Infrastructure/
COPY src/Yala.Api/Yala.Api.csproj src/Yala.Api/
RUN dotnet restore src/Yala.Api/Yala.Api.csproj
COPY src/Yala.Domain/ src/Yala.Domain/
COPY src/Yala.Application/ src/Yala.Application/
COPY src/Yala.Infrastructure/ src/Yala.Infrastructure/
COPY src/Yala.Api/ src/Yala.Api/
RUN dotnet publish src/Yala.Api/Yala.Api.csproj --configuration Release --output /app/publish --no-restore

FROM mcr.microsoft.com/dotnet/aspnet:10.0-alpine
WORKDIR /app

# su-exec is a few kilobytes. It replaces the root entrypoint with the app user.
RUN apk add --no-cache su-exec \
    && mkdir -p /data \
    && chmod 755 /data

ENV ASPNETCORE_HTTP_PORTS=8080 \
    DOTNET_gcServer=0 \
    DOTNET_GCConserveMemory=9 \
    YALA_DB_PATH=/data/yala.db \
    PUID=1654 \
    PGID=1654

COPY --from=build /app/publish .
COPY --from=web /repo/src/yala-web/dist ./wwwroot
COPY docker/entrypoint.sh /entrypoint.sh
RUN chmod 755 /entrypoint.sh

LABEL org.opencontainers.image.licenses=MIT

VOLUME /data
EXPOSE 8080

# The process that serves requests is PUID, not root. There is no USER line:
# the entrypoint must start as root so it can chown a bind-mounted /data.
# BusyBox wget is already in the Alpine base. Chiseled has neither wget nor a shell.
HEALTHCHECK --interval=15s --timeout=5s --start-period=25s --retries=3 \
    CMD wget -q -O /dev/null http://127.0.0.1:8080/health
ENTRYPOINT ["/entrypoint.sh"]

# C4 containers

Yala runs as one Docker container. The image is [`smrsgv/yala`](https://hub.docker.com/r/smrsgv/yala) ([ADR 0005](adr-0005-docker-hub-image.md)). GitHub Actions builds `linux/amd64` and `linux/arm64` and pushes that image to Docker Hub.

The process is ASP.NET Core on .NET 10. It listens on port 8080 and serves `/api/v1`, `/health`, and the built React app on the same origin. The browser downloads that app and calls the API from it.

SQLite is one file, `/data/yala.db`, on the `/data` volume ([ADR 0001](adr-0001-sqlite.md)). Compose mounts the named volume `yala_data`, or a host folder when `YALA_DATA_DIR` is set.

Android (Kotlin and Jetpack Compose) and iOS (Swift and SwiftUI) are later clients of the same API. They are planned and not built yet.

The drawing below is a flowchart in C4 colours, so GitHub can render it. Dashed boxes and lines are optional. The native apps are dashed too: they are planned and not built yet. People, the proxy, SMTP, and the image registry are in the [context diagram](c4-context.md).

```mermaid
flowchart TB
    person(["Person logging<br/>browser"])
    proxy["Reverse proxy<br/>Caddy or nginx<br/>optional"]

    subgraph yala ["Yala, one Docker container"]
        direction TB
        web["Web app<br/>React SPA<br/>static files served by the API"]
        api["API<br/>ASP.NET Core on .NET 10<br/>/api/v1 and /health"]
        db[("SQLite file<br/>/data/yala.db<br/>volume /data")]
    end

    smtp["SMTP server<br/>optional"]

    subgraph planned ["Planned clients, not built yet"]
        direction LR
        android["Android app<br/>Kotlin and Compose"]
        ios["iOS app<br/>Swift and SwiftUI"]
        android ~~~ ios
    end

    person -->|"HTTPS"| proxy
    proxy -->|"HTTP"| web
    person -.->|"HTTP, no proxy"| web
    web -->|"JSON /api/v1"| api
    api -->|"file I/O"| db
    api -.->|"SMTP"| smtp
    planned -.->|"same API"| api

    classDef personNode fill:#08427B,stroke:#052E56,color:#ffffff
    classDef containerNode fill:#438DD5,stroke:#2E6295,color:#ffffff
    classDef optionalNode fill:#5C5C5C,stroke:#3D3D3D,color:#ffffff,stroke-dasharray:5 5
    classDef plannedNode fill:#ffffff,stroke:#5C5C5C,color:#333333,stroke-dasharray:5 5

    class person personNode
    class web,api,db containerNode
    class proxy,smtp optionalNode
    class android,ios plannedNode

    style yala fill:#E7F1FA,stroke:#1168BD,stroke-width:2px,color:#0B4884
    style planned fill:#ffffff,stroke:#5C5C5C,stroke-width:2px,stroke-dasharray:5 5,color:#333333
```

## Elements

| Element | Kind | Role |
| --- | --- | --- |
| Person logging | Person | Uses a browser |
| Reverse proxy | External system, optional | Caddy or nginx. Terminates HTTPS |
| Web app | Container | React SPA. The API serves the built files. The browser runs them |
| API | Container | ASP.NET Core on .NET 10. Same process as the files. `/api/v1` and `/health` |
| SQLite file | Data store | `/data/yala.db` on the `/data` volume. Named volume `yala_data`, or a bind mount when `YALA_DATA_DIR` is set |
| SMTP server | External system, optional | Password-reset email |
| Android app | Container, planned | Kotlin and Jetpack Compose. Not built yet |
| iOS app | Container, planned | Swift and SwiftUI. Not built yet |

The web app and the API are one Docker container, image `smrsgv/yala`. The SQLite file lives on the mounted `/data` volume.

## Relationships

| From | To | Protocol |
| --- | --- | --- |
| Person logging | Reverse proxy | HTTPS |
| Reverse proxy | Web app | HTTP to container port 8080. The proxy also forwards `/api/v1` and `/health` to the API on that same origin |
| Person logging | Web app | HTTP to the published port, when there is no proxy |
| Web app | API | JSON, `/api/v1`, same origin |
| API | SQLite file | File I/O. EF Core, WAL mode, foreign keys |
| API | SMTP server | SMTP, password-reset email only |
| Android app | API | JSON, `/api/v1`, on the public URL. Planned, not built yet |
| iOS app | API | JSON, `/api/v1`, on the public URL. Planned, not built yet |

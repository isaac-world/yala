# C4 context

A person logs days in a browser. A self-hoster runs the server. Those two roles can be the same person.

Yala is one container. It serves the web app and the API. A reverse proxy, when there is one, terminates HTTPS and forwards HTTP to that container. Password reset can send mail through an SMTP server. The image is [`smrsgv/yala`](https://hub.docker.com/r/smrsgv/yala) on Docker Hub. GitHub Actions builds it for `linux/amd64` and `linux/arm64`.

The drawing below is a flowchart in C4 colours, so GitHub can render it. Dashed boxes and lines are optional. What runs inside the container is in the [container diagram](c4-containers.md). Install and HTTPS steps are in [Self-hosting](../guides/self-hosting.md).

```mermaid
flowchart TB
    person(["Person logging"])
    host(["Self-hoster"])

    proxy["Reverse proxy<br/>Caddy or nginx<br/>optional"]

    subgraph yala ["Yala"]
        app["Web app and API<br/>one container"]
    end

    smtp["SMTP server<br/>optional"]
    hub["Docker Hub<br/>smrsgv/yala"]
    actions["GitHub Actions"]

    person -->|"HTTPS"| proxy
    proxy -->|"HTTP"| app
    person -.->|"HTTP, no proxy"| app
    host -->|"Compose and .env"| app
    host -->|"pull image"| hub
    actions -->|"push image"| hub
    app -.->|"SMTP"| smtp

    classDef personNode fill:#08427B,stroke:#052E56,color:#ffffff
    classDef systemNode fill:#1168BD,stroke:#0B4884,color:#ffffff
    classDef externalNode fill:#5C5C5C,stroke:#3D3D3D,color:#ffffff
    classDef optionalNode fill:#5C5C5C,stroke:#3D3D3D,color:#ffffff,stroke-dasharray:5 5

    class person,host personNode
    class app systemNode
    class hub,actions externalNode
    class proxy,smtp optionalNode

    style yala fill:#E7F1FA,stroke:#1168BD,stroke-width:2px,color:#0B4884
```

## Elements

| Element | Kind | Role |
| --- | --- | --- |
| Person logging | Person | Logs days in a browser |
| Self-hoster | Person | Sets `.env`, starts Compose, and can put a proxy in front |
| Yala | Software system | One container: the web app and the API |
| Reverse proxy | External system, optional | Caddy or nginx. Terminates HTTPS |
| SMTP server | External system, optional | Sends the password-reset email |
| Docker Hub | External system | Hosts the `smrsgv/yala` image |
| GitHub Actions | External system | Builds the image and pushes it to Docker Hub |

## Relationships

| From | To | Protocol |
| --- | --- | --- |
| Person logging | Reverse proxy | HTTPS |
| Reverse proxy | Yala | HTTP to container port 8080, one forwarded hop (`X-Forwarded-Proto`, `X-Forwarded-Host`, `X-Forwarded-For`) |
| Person logging | Yala | HTTP to the published port, when there is no proxy |
| Self-hoster | Yala | Docker Compose, the `.env` file, and the data folder |
| Self-hoster | Docker Hub | HTTPS, `docker compose pull` of `smrsgv/yala` |
| GitHub Actions | Docker Hub | HTTPS image push, `linux/amd64` and `linux/arm64` |
| Yala | SMTP server | SMTP, password-reset email only |

# Yala

Tap a day, pick what happened, and add an optional short note. Yala shows how many times you logged something, how many days since the last time, and your streaks.

It is small on purpose. You host it yourself: one container, one SQLite file, one `.env`.

**Status:** the v1 web app and the self-hosting setup are on `main`. You can register, sign in, log a day or a stretch of days on a month calendar, manage tracks and log types, see stats, and export or import your data. The product name is **Yala** ([#76](https://github.com/isaac-world/yala/issues/76#issuecomment-8046758970)): domain [`yala.day`](https://yala.day), Android package and iOS bundle ID `day.yala.app`, store title `Yala: Days Since & Daily Log`, App Store subtitle and Play short description start with `Pick a day, log what happened`. The license is MIT.

**Site:** [yala.day](https://yala.day) · [Privacy](https://yala.day/privacy/) · [Support](https://yala.day/support/)

## v1

- Email and password accounts, including a forgot-password email, on the API and in the web app ([#2](https://github.com/isaac-world/yala/issues/2))
- Tracks and log types ([#3](https://github.com/isaac-world/yala/issues/3))
- Entries on a month calendar, including a stretch of days ([#4](https://github.com/isaac-world/yala/issues/4))
- Counts, days since last, and streaks ([#5](https://github.com/isaac-world/yala/issues/5))
- JSON export and import ([#6](https://github.com/isaac-world/yala/issues/6))
- A responsive web app ([#7](https://github.com/isaac-world/yala/issues/7))
- Self-hosting with Docker Compose ([#8](https://github.com/isaac-world/yala/issues/8)). The image is `smrsgv/yala` on Docker Hub.

Native Android ([#9](https://github.com/isaac-world/yala/issues/9)) and iOS ([#10](https://github.com/isaac-world/yala/issues/10)) apps come after v1.

## Docs

- [Project instructions](AGENTS.md)
- [Product](docs/product.md)
- [Requirements](docs/requirements.md)
- [Roadmap](docs/roadmap.md)
- [Architecture](docs/architecture/README.md)
- [C4 context](docs/architecture/c4-context.md)
- [C4 containers](docs/architecture/c4-containers.md)
- [Local development](docs/guides/local-development.md)
- [Self-hosting](docs/guides/self-hosting.md)
- [Contributing](docs/guides/contributing.md)

## Self-hosting

The image is `smrsgv/yala` on Docker Hub. Install, HTTPS, updates, and backup are in [Self-hosting](docs/guides/self-hosting.md).

## License

Yala is released under the MIT License. See LICENSE.

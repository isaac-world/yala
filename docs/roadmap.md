# Roadmap

Part of the [project instructions](../AGENTS.md).

Build in this order. v1 is phases 1–8. Phases 9 and 10 are after v1.

| Phase | Epic | v1 | Outcome |
| --- | --- | --- | --- |
| 1 | [#1](https://github.com/isaac-world/yala/issues/1) Project foundation | Yes | Solution, web scaffold, SQLite, CI, these docs. Children [#11](https://github.com/isaac-world/yala/issues/11)–[#16](https://github.com/isaac-world/yala/issues/16). The product name is Yala ([#76](https://github.com/isaac-world/yala/issues/76#issuecomment-8046758970)). The license is the MIT License. |
| 2 | [#2](https://github.com/isaac-world/yala/issues/2) Authentication and accounts | Yes | Register, sign in, reset, sessions. Children [#17](https://github.com/isaac-world/yala/issues/17)–[#28](https://github.com/isaac-world/yala/issues/28) |
| 3 | [#3](https://github.com/isaac-world/yala/issues/3) Tracks and log types | Yes | Children [#29](https://github.com/isaac-world/yala/issues/29)–[#35](https://github.com/isaac-world/yala/issues/35) |
| 4 | [#4](https://github.com/isaac-world/yala/issues/4) Entries and calendar | Yes | Children [#36](https://github.com/isaac-world/yala/issues/36)–[#42](https://github.com/isaac-world/yala/issues/42) |
| 5 | [#5](https://github.com/isaac-world/yala/issues/5) Statistics | Yes | Children [#43](https://github.com/isaac-world/yala/issues/43)–[#48](https://github.com/isaac-world/yala/issues/48) |
| 6 | [#6](https://github.com/isaac-world/yala/issues/6) Export and import | Yes | Children [#49](https://github.com/isaac-world/yala/issues/49)–[#52](https://github.com/isaac-world/yala/issues/52) |
| 7 | [#7](https://github.com/isaac-world/yala/issues/7) Web frontend | Yes | The v1 UI. Children [#53](https://github.com/isaac-world/yala/issues/53)–[#61](https://github.com/isaac-world/yala/issues/61) |
| 8 | [#8](https://github.com/isaac-world/yala/issues/8) Self-hosting and release | Yes | One container. Children [#62](https://github.com/isaac-world/yala/issues/62)–[#68](https://github.com/isaac-world/yala/issues/68). Backup and the install guide are in [Self-hosting](guides/self-hosting.md). The image is `smrsgv/yala` on Docker Hub ([#77](https://github.com/isaac-world/yala/issues/77)) |
| 9 | [#9](https://github.com/isaac-world/yala/issues/9) Android | No | After v1. Children [#69](https://github.com/isaac-world/yala/issues/69)–[#71](https://github.com/isaac-world/yala/issues/71) |
| 10 | [#10](https://github.com/isaac-world/yala/issues/10) iOS | No | After Android. Children [#72](https://github.com/isaac-world/yala/issues/72)–[#74](https://github.com/isaac-world/yala/issues/74) |

What v1 leaves out is in [Product](product.md#out-of-scope).

## Decided

| Issue | Decision |
| --- | --- |
| [#76](https://github.com/isaac-world/yala/issues/76) | Product name is Yala; domain `yala.day`; package/bundle `day.yala.app`; store title `Yala: Days Since & Daily Log`; App Store subtitle `Pick a day, log what happened`; Google Play short description `Pick a day, log what happened. Days since, streaks & notes. Self-hosted privacy.`; license MIT. See the [decision comment](https://github.com/isaac-world/yala/issues/76#issuecomment-8046758970). |

Back up by stopping the container and copying the `YALA_DATA_DIR` folder. The steps are in the [self-hosting guide](guides/self-hosting.md). The image is `smrsgv/yala` on Docker Hub ([ADR 0005](architecture/adr-0005-docker-hub-image.md)).

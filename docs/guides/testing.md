# Testing

Part of the [project instructions](../../AGENTS.md). How to run the suites is in [Local development](local-development.md). What CI runs is in [CI](ci.md).

## BDD and testing

- Write a Reqnroll `.feature` file before each use case. Feature files live in `tests/Yala.Application.Tests/Features/`.
- Given / When / Then. Keep "And" chains short.
- Unit tests: xUnit, NSubstitute, FluentAssertions. Name tests `Method_State_Expected`.
- Domain coverage target is 100% ([#33](https://github.com/isaac-world/yala/issues/33), [#47](https://github.com/isaac-world/yala/issues/47)).
- API integration tests use `WebApplicationFactory<Program>` and a temporary SQLite file ([#28](https://github.com/isaac-world/yala/issues/28)). Every endpoint needs a happy path and an error path.
- Web tests use Vitest and Testing Library.

Planned feature files:

| File | Issue |
| --- | --- |
| `Features/Auth/Registration.feature` | [#22](https://github.com/isaac-world/yala/issues/22) |
| `Features/Auth/PasswordReset.feature` | [#23](https://github.com/isaac-world/yala/issues/23) |
| `Features/Tracks/TracksAndLogTypes.feature` | [#32](https://github.com/isaac-world/yala/issues/32) |
| `Features/Entries/LoggingEntries.feature` | [#39](https://github.com/isaac-world/yala/issues/39) |
| `Features/Entries/LoggingDateRange.feature` | [#139](https://github.com/isaac-world/yala/issues/139) |
| `Features/Entries/AllTracksView.feature` | [#145](https://github.com/isaac-world/yala/issues/145) |
| `Features/Statistics/Statistics.feature` | [#46](https://github.com/isaac-world/yala/issues/46) |
| `Features/Data/ExportImport.feature` | [#51](https://github.com/isaac-world/yala/issues/51) |

# Product

Part of the [project instructions](../AGENTS.md). What Yala is, who it is for, and what v1 does not include.

## Overview

**Yala** is a small logging app. You tap a day, pick what happened, and optionally add a short note. It shows counts, how many days since the last time, and streaks. It is not a to-do app. There are no tasks, reminders, or due dates.

Yala adds:

- A responsive web UI (phones and desktop)
- Email registration and a forgot-password email
- Native Android and iOS apps after v1
- A self-hosting setup: one container, one SQLite file, one `.env`

v1 is the web app plus that self-hosting setup ([#7](https://github.com/isaac-world/yala/issues/7), [#8](https://github.com/isaac-world/yala/issues/8)). Android ([#9](https://github.com/isaac-world/yala/issues/9)) comes after v1. iOS ([#10](https://github.com/isaac-world/yala/issues/10)) comes after Android.

This repository is Yala only. Do not change the Sendify or Lately repositories.

The license is the MIT License. The product name is Yala ([#76](https://github.com/isaac-world/yala/issues/76#issuecomment-8046758970)): domain `yala.day`, Android package and iOS bundle ID `day.yala.app`, store title `Yala: Days Since & Daily Log`, App Store subtitle `Pick a day, log what happened`, Google Play short description `Pick a day, log what happened. Days since, streaks & notes. Self-hosted privacy.`

Behaviour for v1 is in [Requirements](requirements.md). The words used in code are in [Domain language](architecture/domain.md). The build order is in [Roadmap](roadmap.md).

## Roles

Two roles. No admin screens in v1.

| Role | Who | What they do |
| --- | --- | --- |
| **User** | A person with an account | Logs entries, manages tracks and log types, looks at stats, exports and imports their own data |
| **Self-hoster** | The person who runs the server | Sets `.env`, starts Compose, closes registration, puts a reverse proxy in front for HTTPS. No in-app admin UI |

A user only ever sees and changes their own data. Another user's id returns 404.

## Out of scope

Do not add these in v1:

- Reminders and notifications
- Sharing, social features, or multiple people collaborating on one track
- Tasks, to-dos, or habits with a schedule
- Payments or accounts beyond email and password
- A third-party component library
- Languages other than English
- Admin screens
- .NET MAUI, or any shared UI between web, Android, and iOS
- PostgreSQL, or a second container

Android and iOS are real later phases. They are not part of v1.

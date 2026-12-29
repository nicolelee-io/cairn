# Changelog

All notable changes to Cairn are listed here, newest first. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and versions follow
[semantic versioning](https://semver.org/) as described in [docs/releasing.md](docs/releasing.md):
a minor release can include a database migration, a major one needs you to act when you upgrade.

## [Unreleased]

## [1.2.0] - 2026-12-29

This release contains a database migration, which runs by itself on startup after taking a
snapshot. To go back to 1.1 afterwards, restore that snapshot (`/data/backups/pre-migrate-*.db`).

### Added

- A journal can stay out of All Entries: turn off "Show in All Entries" when editing it. Its entries
  leave All Entries (list, calendar, media, map and details) and On this day, and stay in the
  journal itself, Search and Insights.
- A journal can have its own setting for adding location and weather to new entries (on, off, or the
  same as your account).

### Changed

- A photo or file being uploaded says "Processing…" once everything is sent, instead of sitting at
  100% while the server finishes. A photo upload that takes 5 seconds or more leaves a line in the
  server log with its size and how long receiving and processing took.

### Fixed

- The upload and import progress bars use the app's colours instead of the browser's.
- Saving a new entry with Ctrl+S (Cmd+S) for the first time no longer moves the caret to the top of
  the text, and no longer drops what you type while the save is on its way. Undo now reaches back
  past that save too.
- After Ctrl+S, the editor no longer goes on saying "Draft saved" once the entry itself is saved.
- The time wheels no longer stop on a row they were only passing when the device stalls for a moment,
  which could set the wrong time.
- Importing the same Day One export again no longer reports broken photos for the entries it skips.
- A search with an impossible date in its address (such as `2026-13-45`) is refused properly instead
  of causing a server error.
- The Prompts page no longer fails to open when the browser blocks local storage.
- The dialogs for changing your display name, username and password no longer have extra space at the
  bottom.
- The backup container keeps to `BACKUP_TIME` even where the container's clock runs slow (seen under
  WSL2, where nightly backups drifted hours late), and a backup missed because the container was
  stopped or restarted now runs when it starts again.

### Security

- Updated Hono and semver, which had published advisories. No way to exploit either through Cairn is
  known.

## [1.1.0] - 2026-12-06

This release contains a database migration, which runs by itself on startup after taking a
snapshot. To go back to 1.0 afterwards, restore that snapshot (`/data/backups/pre-migrate-*.db`).

### Added

- Weather falls back to the other source: with a Google key saved, when the chosen weather source
  fails or has nothing for an entry's time, Cairn asks the other one. With Google chosen, entries
  older than 24 hours now get weather from Open-Meteo.
- Start of the week (Settings > Appearance): any day, Sunday by default, for every calendar (the Calendar
  view, Insights and the date picker). It is an account setting, so all your devices agree.
  Contains a database migration.
- Manage tags rows have a context menu (right-click, press and hold, or the Menu key) with Rename,
  Merge into and Delete.

### Changed

- The time picker is now a set of wheels: scroll, drag or tap, and whatever sits in the band across
  the middle is the time. With a mouse and keyboard you can also type a time (such as `3:45 pm` or
  `1545`) into the field; in the wheels, Up and Down step and Page Up and Page Down jump five minutes.
- On a phone, the place dialog shows your three most recent places with "Show more" for the rest,
  so the list no longer fills the screen.

### Fixed

- A new entry started from All Entries in a journal picked from the New entry button's menu now
  returns to All Entries after saving, instead of opening that journal.
- The place dialog no longer scrolls a few pixels sideways.
- On a phone, photos in the editor stay one size when the keyboard opens or closes, so text no
  longer jumps under your finger and the keyboard no longer closes by itself. They are smaller
  while editing, Move up and Move down no longer open the keyboard, and the text scrolls to follow
  the caret when the keyboard opens or you slide the caret along the space bar.
- The published images now carry the standard OCI labels (source, revision, version), so the
  packages link back to the repository.

## [1.0.0] - 2026-11-14

The first public release.

### Writing and reading

- Markdown entries in a CodeMirror editor that styles the text as you write, with a formatting
  toolbar (above the keyboard on a phone), a source view, zen mode, slash commands, templates and
  an optional word count. The entry font and text size are set per device.
- Moods (14), pin and star, tags, and a date, time and timezone per entry. Entries are always shown
  in their own timezone.
- Drafts autosaved on the device, so a closed tab or a dropped connection never loses text.
- Photos (JPEG, PNG, WebP, GIF, AVIF, TIFF) from the picker, paste or drop, shown inline and in a
  lightbox; PDF, video and audio attachments.
- Places from your location, a search, a photo's GPS (with a Google API key) or a name of your own,
  and weather fetched in the background (Open-Meteo by default, no key needed; Google Weather
  optional, last 24 hours only).

### Browsing

- Journals with colours and icons, archiving and a default journal.
- A timeline beside the reader on wide screens, plus Calendar, Media and Map views and a Details
  view per journal.
- Full-text search (SQLite FTS5) with filters for journal, tag, mood, a date range, starred and attachments.
- Insights: stats and streaks (the streaks can be hidden in Settings), a mood calendar and On
  this day.
- Writing prompts: daily prompts from your own list, categories, and suggested prompts kept by an admin.
- Keyboard shortcuts and a command palette, context menus, and touch gestures, with a Tips &
  tricks page listing the ones that work on your device.
- A trash for deleted entries and journals, kept for 60 days by default.

### Your data

- Import from Day One (JSON export) or from Cairn's own export, in Settings or from the command
  line, idempotent on Day One's ids.
- Export to a Day One-compatible zip, for everything, one journal or one entry, with or without
  photos and files.
- An optional backup container: nightly, encrypted [restic](https://restic.net) backups to
  Cloudflare R2, B2, S3, SFTP, Google Drive or a folder, with restore and test restore.
- Storage usage per account and journal, a daily cleanup of unused files, and optional photo
  compression.

### Running it

- One Docker image (`linux/amd64`), SQLite and files in one volume; migrations run at startup
  after a snapshot.
- Installable as an app. Recently read entries, and whole journals you choose to keep, work
  offline; saves and most changes made offline are sent when the server answers.
- Several users with User and Admin roles; admins manage accounts and server settings but can't
  see anyone else's journals.
- Argon2id passwords, server-side sessions, CSRF checks, a CSP, and login rate limiting
  (`TRUST_PROXY` for reverse proxies).
- Server alerts through ntfy, and a notice in the app when the server has been updated.

[Unreleased]: https://github.com/nicolelee-io/cairn/compare/v1.2.0...HEAD
[1.2.0]: https://github.com/nicolelee-io/cairn/releases/tag/v1.2.0
[1.1.0]: https://github.com/nicolelee-io/cairn/releases/tag/v1.1.0
[1.0.0]: https://github.com/nicolelee-io/cairn/releases/tag/v1.0.0

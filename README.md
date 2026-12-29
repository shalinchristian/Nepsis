# Nepsis

A free, offline-first Orthodox Christian app for Android and the web, built with Expo, React Native, TypeScript, and a bundled SQLite library. No backend, no accounts, no subscriptions, and no tracking.

## Screenshots

| Today | Bible Reader | St. John Chrysostom |
| :---: | :---: | :---: |
| ![Today screen](docs/screenshots/today.png) | ![Bible reader showing John 1](docs/screenshots/bible.png) | ![Commentary sheet for John 1:1](docs/screenshots/commentary.png) |
| Daily feast, fast, verse, and saints | John 1, with a gold dot on verses that have commentary | Tap a verse to read the homily that begins there |

| Psalms (LXX) | Prayers & Rule | Dark Mode |
| :---: | :---: | :---: |
| ![Psalm 50](docs/screenshots/psalm.png) | ![Prayers and daily rule](docs/screenshots/prayers.png) | ![Psalm 50 in dark mode](docs/screenshots/dark-mode.png) |
| Septuagint numbering with the Hebrew number | Categorized prayers and a daily checklist | Warm obsidian theme for night reading |

## Features

- **Today**: Civil and church dates, Old/New Calendar switch, feast and fasting status, saints of the day, verse of the day, and shortcuts to morning and evening prayers.
- **Bible Reader**: The full Orthodox Bible: 52 Old Testament books from Brenton's Septuagint, including the deuterocanon, and the 27 New Testament books from the World English Bible. EB Garamond text, adjustable font size, LXX Psalm numbering with Hebrew equivalents, read-aloud, bookmarks, highlights, notes, and last-position memory.
- **St. John Chrysostom**: Tap a verse to open his homily on that passage, with bookmark, highlight, and note actions. Commentary covers Matthew, John, Acts, the letters of Paul, and Hebrews. Other books show a short note instead.
- **Offline Search**: Full-text search on Android and iOS (SQLite FTS5). The web build searches by substring, because sql.js does not include FTS5.
- **Prayer Book & Rule**: Morning, evening, meal, general, and communion prayers with read-aloud, plus a daily prayer rule checklist.
- **Orthodox Calendar**: Month view with fasting and feast indicators, Pascha computed in code, and both Revised Julian (New) and Julian (Old) calendars.
- **Settings**: Light, dark, or system theme, font size, Old/New Calendar, local morning and evening reminders on Android and iOS, and offline library counts.

Personal data stays on the device in AsyncStorage, separate from the content database.

## Tech Stack

- Expo SDK 58, React Native, TypeScript, Expo Router
- `expo-sqlite` on Android/iOS and `sql.js` on the web, both reading the same `nepsis.db`
- `expo-notifications`, `expo-speech`, AsyncStorage
- EB Garamond and Inter
- Vitest tests for the calendar

## Running Locally

```bash
npm install
npm test          # calendar unit tests
npm run typecheck
npm run web       # browser
npm start         # Expo Go on Android/iOS
```

The full content database is already included. To replace it with a rebuilt one:

```bash
npm run swap:db -- /path/to/nepsis.db
```

## Content & Licensing

All bundled texts are public domain: Brenton's Septuagint (1851), the World English Bible, St. John Chrysostom from Schaff's Nicene and Post-Nicene Fathers, and prayers from Hapgood's Service Book (1906), the Apostolic Constitutions, and Brenton. Sources, licenses, and rebuild steps are in [docs/CONTENT.md](docs/CONTENT.md).

## Release

Free release options are a direct Android APK, F-Droid, and a web app/PWA. See [docs/RELEASE.md](docs/RELEASE.md), including notes on Firebase in `expo-notifications` and Android developer verification.

## Roadmap

- Adopt content database schema v2 when it is ready
- Signed Android APK on GitHub Releases, and a static web/PWA deployment
- Later: offline parish finder from OpenStreetMap, optional audio recordings

For setup, architecture, calendar math, and database details, see [BUILD_PLAN.md](BUILD_PLAN.md).

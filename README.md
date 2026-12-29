# Nepsis

A free, offline-first Orthodox Christian mobile and web app built with Expo, React Native, TypeScript, and bundled SQLite. No backend, no accounts, no subscriptions, and no tracking.

## Screenshots

| Today | Bible Reader | Church Fathers Commentary |
| :---: | :---: | :---: |
| ![Today screen](docs/screenshots/today.png) | ![Bible reader](docs/screenshots/bible.png) | ![Church Fathers commentary sheet](docs/screenshots/commentary.png) |
| Daily feast, fast, verse, and saints | Serif typography with LXX Psalms | Tap any verse for patristic notes |

| Prayers & Rule | Liturgical Calendar | Dark Mode |
| :---: | :---: | :---: |
| ![Prayers and daily rule](docs/screenshots/prayers.png) | ![Orthodox liturgical calendar](docs/screenshots/calendar.png) | ![Dark mode](docs/screenshots/dark-mode.png) |
| Categorized prayers & daily checklist | Old/New Calendar, Pascha & fasts | Warm obsidian theme for night reading |

## Features

- **Today**: Civil and church dates, Old/New Calendar switcher, feast and fasting status, saints of the day, verse of the day, and quick links to morning/evening prayers.
- **Bible Reader**: Old Testament (Septuagint) and New Testament reader with EB Garamond serif typography, adjustable font size, LXX-to-Hebrew Psalm numbering labels, read-aloud, bookmarks, highlights, personal notes, and last-position memory.
- **Church Fathers Commentary**: Tap any verse to open a bottom sheet with patristic commentary, bookmarking, highlight colors, and private notes.
- **Offline Search**: Full-text scripture search backed by SQLite FTS5 on mobile and local SQLite on web.
- **Prayer Book & Rule**: Morning, Evening, Meals, General, and Pre-Communion prayers with read-aloud, plus a customizable daily prayer rule checklist.
- **Orthodox Calendar**: Month view with fasting and feast indicators. Computes Pascha in code using the Julian computus, supports both Revised Julian (New) and Julian (Old) calendars, and covers Great Lent, Holy Week, Bright Week, Apostles' Fast, Dormition Fast, Nativity Fast, Svyatki, one-day fasts, and Wednesday/Friday fasts.
- **Local Reminders & Settings**: On-device morning and evening prayer notifications (Android/iOS), Light/Dark/System themes, font size controls, and live offline library counts.

## Tech Stack

- **Framework**: Expo SDK 58, React Native, TypeScript (strict), Expo Router
- **Database**: `expo-sqlite` on Android/iOS, `sql.js` (WASM) on Web/PWA — both reading the same bundled `nepsis.db`
- **Device Features**: `expo-notifications`, `expo-speech`, `@react-native-async-storage/async-storage`
- **Typography**: EB Garamond (scripture and prayers) and Inter (UI)
- **Testing**: Vitest unit tests for the Orthodox liturgical calendar engine

## Running Locally

```bash
npm install
npm run build:stub-db   # Generates assets/db/nepsis.db and public/nepsis.db
npm test                # Runs Orthodox calendar unit tests
npm run typecheck       # Runs strict TypeScript checks
npm run web             # Starts Expo Web in the browser
npm start               # Starts Expo for Expo Go on Android/iOS
```

To swap in the full content database once built:

```bash
npm run swap:db -- /path/to/nepsis.db
```

## Content & Licensing

Nepsis ships with a small public-domain stub database (`scripts/build-stub-db.py`) matching the production schema. Full content builds use verified public-domain sources only (Brenton's Septuagint, KJV/WEB, Schaff's Ante-Nicene and Nicene/Post-Nicene Fathers, and public-domain Orthodox prayer translations). See `docs/CONTENT.md` and `docs/RELEASE.md` once added from the content pipeline for source provenance and licensing notes.

## Roadmap

- Swap in full `nepsis.db` (complete Orthodox Bible, expanded Church Fathers commentary, full daily Synaxarion saints list)
- Release signed Android APK via GitHub Releases and F-Droid
- Deploy static Web/PWA build for iPhone and desktop users
- Later (v2): Offline OpenStreetMap Orthodox parish finder, downloadable patristic text packs, optional audio recordings

For complete setup, architecture, calendar math, database instructions, and free release steps, see [BUILD_PLAN.md](BUILD_PLAN.md).
